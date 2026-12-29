"""Drive headless Chrome or Edge with the Python standard library only."""
import base64, json, os, shutil, socket, struct, subprocess, tempfile, time, urllib.request
from pathlib import Path


def find_browser():
    names = ["chrome", "google-chrome", "chromium", "msedge"]
    found = [os.environ.get("BROWSER_PATH")] + [shutil.which(n) for n in names]
    for apps in (Path("/Applications"), Path.home() / "Applications"):
        for name in ("Google Chrome", "Microsoft Edge", "Chromium"):
            found.append(str(apps / (name + ".app") / "Contents" / "MacOS" / name))
    for base in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"):
        root = os.environ.get(base)
        if root:
            found += [rf"{root}\Google\Chrome\Application\chrome.exe", rf"{root}\Microsoft\Edge\Application\msedge.exe"]
    for f in found:
        if f and Path(f).exists():
            return f
    raise SystemExit("Chrome or Edge not found. Set BROWSER_PATH to its full path.")


class BrowserFailure(RuntimeError):
    """The browser, not OpticEZ, failed: it did not start, or its connection was lost. Never a pass."""


def free_memory():
    """Free memory as (physical MB, commit MB), or None where it cannot be read. Chrome and NumPy fail
    in odd ways when the commit charge runs out, so failures report it."""
    try:
        if os.name == "nt":
            import ctypes

            class M(ctypes.Structure):
                _fields_ = [("n", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [(k, ctypes.c_ulonglong) for k in ("tp", "ap", "tc", "ac", "tv", "av", "ax")]
            m = M(); m.n = ctypes.sizeof(M)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
            return m.ap >> 20, m.ac >> 20
        info = dict(l.split(":") for l in open("/proc/meminfo"))
        mb = int(info["MemAvailable"].split()[0]) >> 10
        return mb, mb
    except Exception:
        return None


def memory_text():
    m = free_memory()
    return f"{m[0]} MB memory free, {m[1]} MB still to commit" if m else "free memory unknown"


class Chrome:
    def __init__(self, width=1366, height=650):
        self.dir = tempfile.mkdtemp(prefix="aligntest")
        # Software WebGL (SwiftShader) by default, so every machine draws the same pixels. Set
        # OPTICEZ_GPU=1 to use the graphics card instead (3D frame times are judged only then).
        gpu = os.environ.get("OPTICEZ_GPU") == "1"
        args = [find_browser(), "--headless=new", "--remote-debugging-port=0", f"--user-data-dir={self.dir}",
                "--no-first-run", "--disable-extensions", "--hide-scrollbars", f"--window-size={width},{height}", "about:blank"]
        args[5:5] = ["--enable-gpu", "--ignore-gpu-blocklist"] if gpu else ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
        if not gpu and os.environ.get("GITHUB_ACTIONS") == "true" and os.name == "posix":
            # Keep 2D canvas work off SwiftShader's heavily loaded software 3D queue.
            args[5:5] = ["--disable-accelerated-2d-canvas", "--disable-gpu-compositing"]
        # OPTICEZ_WEBGL=0 runs the browser with WebGL turned off, to check the page without 3D.
        if os.environ.get("OPTICEZ_WEBGL") == "0":
            args[5:5] = ["--disable-webgl", "--disable-3d-apis"]
        if hasattr(os, "geteuid") and os.geteuid() == 0:
            args.insert(1, "--no-sandbox")
        # The browser's own messages, for the report if it does not start or dies.
        self.log = tempfile.NamedTemporaryFile(prefix="aligntest", suffix=".log", delete=False)
        self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=self.log)
        port_file = Path(self.dir) / "DevToolsActivePort"
        port = self._wait_port(port_file)
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        pages = json.load(opener.open(f"http://127.0.0.1:{port}/json"))
        path = next(p for p in pages if p["type"] == "page")["webSocketDebuggerUrl"].split(str(port), 1)[1]
        self.sock = socket.create_connection(("127.0.0.1", port), timeout=120)
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall((f"GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                           f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        self.buf = b""
        while b"\r\n\r\n" not in self.buf:
            self.buf += self.sock.recv(4096)
        self.buf = self.buf.split(b"\r\n\r\n", 1)[1]
        self.id, self.errors, self.requests = 0, [], []
        for d in ("Page", "Runtime", "Log", "Network"):
            self.call(d + ".enable")
        self.size(width, height)

    def _wait_port(self, port_file, limit=30):
        """The debugging port, from the file Chrome writes at the start. While Chrome (or a virus scanner) holds
        the file, Windows refuses to open it, and it can be read half written: both are tried again until the
        limit. The first complete reading is used and the file is not opened again."""
        end, problem = time.monotonic() + limit, "the port file never appeared"
        while True:
            try:
                first, newline, _ = port_file.read_text().partition("\n")
                if newline and first.strip().isdigit() and 0 < int(first) < 65536:
                    return int(first)
                problem = "the port file was incomplete"
            except FileNotFoundError:
                pass
            except (OSError, UnicodeDecodeError) as e:
                problem = f"the port file could not be read: {type(e).__name__}: {e}"
            if self.proc.poll() not in (None, 0):
                self._fail_start(f"ended at once with code {self.proc.returncode}")
            if time.monotonic() >= end:
                self._fail_start(f"opened no debugging port within {limit:g} s; {problem}")
            time.sleep(0.1)

    def _last_words(self):
        try:
            self.log.flush()
            return " Browser log: " + Path(self.log.name).read_text(encoding="utf-8", errors="replace")[-400:].strip()
        except OSError:
            return ""

    def _fail_start(self, why):
        text = f"the browser {why} ({memory_text()}).{self._last_words()}"
        try:
            self.proc.kill(); self.proc.wait(10)
        except Exception:
            pass
        self._clean()
        raise BrowserFailure(text)

    def _clean(self):
        try:
            self.log.close(); os.unlink(self.log.name)
        except OSError:
            pass
        # Windows keeps the profile files locked for a moment after the browser ends.
        for _ in range(10):
            shutil.rmtree(self.dir, ignore_errors=True)
            if not Path(self.dir).exists():
                break
            time.sleep(0.2)

    def _take(self, n):
        while len(self.buf) < n:
            try:
                part = self.sock.recv(1 << 16)
            except (TimeoutError, socket.timeout):
                raise BrowserFailure(f"no answer from the browser within {self.sock.gettimeout():.0f} s ({memory_text()})")
            except OSError as e:
                raise BrowserFailure(f"connection to the browser lost: {e} ({memory_text()})")
            if not part:
                raise BrowserFailure(f"the browser closed the connection, exit code {self.proc.poll()} ({memory_text()}).{self._last_words()}")
            self.buf += part
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def _recv(self):
        data = b""
        while True:
            head = self._take(2)
            n = head[1] & 127
            if n == 126:
                n = struct.unpack(">H", self._take(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._take(8))[0]
            data += self._take(n)
            if head[0] & 128:
                return json.loads(data)

    def call(self, method, **params):
        self.id += 1
        data = json.dumps({"id": self.id, "method": method, "params": params}).encode()
        n, mask = len(data), os.urandom(4)
        head = bytes([129]) + (bytes([128 | n]) if n < 126 else bytes([254]) + struct.pack(">H", n) if n < 65536
                               else bytes([255]) + struct.pack(">Q", n))
        self.sock.sendall(head + mask + bytes(c ^ mask[i & 3] for i, c in enumerate(data)))
        while True:
            m = self._recv()
            if m.get("id") == self.id:
                if "error" in m:
                    raise RuntimeError(m["error"])
                return m["result"]
            if m.get("method") == "Runtime.exceptionThrown":
                self.errors.append(m["params"]["exceptionDetails"]["exception"].get("description", "exception"))
            elif m.get("method") == "Runtime.consoleAPICalled" and m["params"]["type"] in ("error", "warning"):
                self.errors.append(str(m["params"]["args"]))
            elif m.get("method") == "Network.requestWillBeSent":
                url = m["params"]["request"]["url"]
                if not url.startswith(("file:", "data:", "blob:", "about:")):
                    self.requests.append(url)
            elif m.get("method") == "Log.entryAdded" and m["params"]["entry"]["level"] == "error":
                self.errors.append(m["params"]["entry"]["text"])

    def run(self, code):
        r = self.call("Runtime.evaluate", expression=code, returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in r:
            raise RuntimeError(r["exceptionDetails"]["exception"].get("description"))
        return r["result"].get("value")

    def size(self, w, h, mobile=False):
        self.call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=1, mobile=mobile)

    def open(self, path):
        self.call("Page.navigate", url=Path(path).resolve().as_uri())
        for _ in range(100):
            time.sleep(0.1)
            if self.run("document.readyState==='complete' && !!(globalThis.AT && AT.app)"):
                return
        raise RuntimeError("The page did not load: " + "; ".join(self.errors))

    def screenshot(self, path):
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_bytes(base64.b64decode(self.call("Page.captureScreenshot", format="png")["data"]))

    def drag(self, points):
        x, y = points[0]
        self.call("Input.dispatchMouseEvent", type="mousePressed", x=x, y=y, button="left", clickCount=1)
        for x, y in points[1:]:
            self.call("Input.dispatchMouseEvent", type="mouseMoved", x=x, y=y, button="left", buttons=1)
        self.call("Input.dispatchMouseEvent", type="mouseReleased", x=x, y=y, button="left", clickCount=1)

    def key(self, key):
        self.call("Input.dispatchKeyEvent", type="keyDown", key=key)
        self.call("Input.dispatchKeyEvent", type="keyUp", key=key)

    def close(self):
        """Close the browser and make sure its process is gone, whatever state the connection is in."""
        try:
            self.call("Browser.close")
        except Exception:
            pass
        try:
            self.proc.wait(10)
        except subprocess.TimeoutExpired:
            self.proc.kill()
            try:
                self.proc.wait(10)
            except subprocess.TimeoutExpired:
                pass
        try:
            self.sock.close()
        except OSError:
            pass
        self._clean()

    def version(self):
        try:
            v = self.call("Browser.getVersion")
            return v.get("product", "?")
        except Exception:
            return "?"
