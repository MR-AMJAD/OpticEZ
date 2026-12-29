"""The opticez command: open the OpticEZ page that is inside this package in the default web browser.

The page is copied to one fixed folder of the user first, and opened from there. That keeps its address the same from
one version to the next (some browsers keep saved progress per file address), keeps it readable after this command has
ended, and leaves the installed package alone. Only the Python standard library is used. Nothing is sent or fetched,
nothing keeps running, and nothing happens when the package is installed or imported."""
import argparse, hashlib, json, os, re, stat, sys, tempfile, time
from importlib import resources
from pathlib import Path

from . import __version__

FILE = "OpticEZ.html"
RECORD = "OpticEZ.install.json"  # beside the page: the SHA-256 of the pages this command has put there
FORMAT = "opticez-install/1"
NOTHING, UNSAFE = "nothing", "unsafe"  # what digest() says when there is no ordinary file
TRIES = 50  # each a tenth of a second


class Problem(Exception):
    """Something the person can act on. Its text is all that is shown."""


def packaged():
    """The page inside this package (bytes) and what is known about it, checked against its SHA-256."""
    here = resources.files(__package__) / "resources"
    try:
        info = json.loads((here / "build_info.json").read_text(encoding="utf-8"))
        page = (here / FILE).read_bytes()
    except (OSError, ValueError) as e:
        raise Problem(f"The installed OpticEZ package is incomplete ({e}).\nInstall it again: pip install --force-reinstall OpticEZ")
    if hashlib.sha256(page).hexdigest() != info["html_sha256"]:
        raise Problem("The OpticEZ page inside the installed package is damaged (its SHA-256 is not the released one).\n"
                      "Install it again: pip install --force-reinstall OpticEZ")
    return page, info


def folder():
    """The user's own folder for the page: OPTICEZ_HOME if it is set, otherwise the usual place of each system."""
    own = os.environ.get("OPTICEZ_HOME")
    if own:
        return Path(own).expanduser().absolute()
    if sys.platform == "win32":
        base = os.environ.get("LOCALAPPDATA")
        return Path(base) / "OpticEZ" if base else Path.home() / "AppData" / "Local" / "OpticEZ"
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "OpticEZ"
    base = os.environ.get("XDG_DATA_HOME", "")
    return (Path(base) if os.path.isabs(base) else Path.home() / ".local" / "share") / "opticez"


def place(page, where):
    """Put the page into the folder and return its path and a remark (or None).

    A file that is already there is judged by its content, never by its name or a comment in it:
      * the same bytes as the packaged page: it is used as it is;
      * bytes whose SHA-256 stands in the installation record: an unchanged page that this command put there, so a page
        of another version is replaced, in one step;
      * anything else, also an OpticEZ page that somebody edited, a link or a folder: left alone, and Problem is raised.
    The hash is recorded before the page is put there. An interruption at any point therefore leaves either the old page
    or the new one, and both are known. The file is read again just before it is replaced; a change that another program
    makes in the instant between that reading and the replacement cannot be noticed."""
    target, mine = where / FILE, hashlib.sha256(page).hexdigest()
    try:
        where.mkdir(parents=True, exist_ok=True)
        for _ in range(TRIES):
            try:
                now, known = digest(target), recorded(where)
                if now == mine:
                    return real(target), remember(where, known, mine)
                if now != NOTHING and now not in (known or ()):
                    raise Problem(refusal(target, now, known))
                if known is not None:
                    note(where, known, mine)
                put(page, target, now)
            except Busy:  # another program, or another opticez, was at the same file: look at it again
                time.sleep(0.1)
        raise OSError("another program keeps using the files there")
    except OSError as e:
        raise Problem(f"The OpticEZ page could not be written to\n  {where}\n({e}).\n"
                      "Set the environment variable OPTICEZ_HOME to a folder you can write to.")


class Busy(Exception):
    """The file changed or was locked just now."""


def digest(path):
    """The SHA-256 of an ordinary file, NOTHING if there is none, UNSAFE for a link, a folder or anything else."""
    try:
        mode = os.lstat(path).st_mode
    except FileNotFoundError:
        return NOTHING
    if not stat.S_ISREG(mode):
        return UNSAFE
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            for part in iter(lambda: f.read(1 << 20), b""):
                h.update(part)
    except (FileNotFoundError, PermissionError):
        raise Busy
    return h.hexdigest()


def recorded(where):
    """The hashes in the installation record: an empty tuple if there is no record, None if what is there is not one."""
    f = where / RECORD
    kind = digest(f)
    if kind == NOTHING:
        return ()
    try:
        if kind == UNSAFE or f.stat().st_size > 1 << 20:
            return None
        r = json.loads(f.read_text(encoding="utf-8"))
        known = r["sha256"] if r["format"] == FORMAT and r["file"] == FILE else None
    except (FileNotFoundError, PermissionError):
        raise Busy
    except (ValueError, KeyError, TypeError, RecursionError):
        return None
    good = isinstance(known, list) and known and all(isinstance(x, str) and re.fullmatch("[0-9a-f]{64}", x) for x in known)
    return tuple(known) if good else None


def note(where, known, mine):
    """Add this page's hash to the record. Earlier ones stay: each belongs to a page that this command put there."""
    if mine not in known:
        r = {"format": FORMAT, "about": "Written by the opticez command: the SHA-256 of every page it has put into this folder. "
             "It replaces only a page whose content is listed here.", "file": FILE, "sha256": [*known, mine]}
        put((json.dumps(r, indent=1) + "\n").encode("utf-8"), where / RECORD, digest(where / RECORD) if known else NOTHING)


def remember(where, known, mine):
    """The page is in place: see that the record knows it. A folder that cannot be written to does not stop the page."""
    if known is None:
        return (f"{where / RECORD}\nis not a valid installation record. It was left alone, but a later version cannot replace the page "
                "while it is there. Delete it if you do not need it.")
    try:
        note(where, known, mine)
    except OSError:
        pass
    return None


def put(data, target, before):
    """Write the data beside the target, then move it there in one step. before is what digest() said of the target: if
    it was NOTHING, a file that has appeared since is not replaced; otherwise the target must still be the same file."""
    handle, name = tempfile.mkstemp(prefix=".opticez-", suffix=".tmp", dir=target.parent)
    try:
        with os.fdopen(handle, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(name, 0o644)
        if digest(target) != before:
            raise Busy
        try:
            if before != NOTHING:
                os.replace(name, target)
            elif os.name == "nt":
                os.rename(name, target)  # on Windows this fails if the target exists
            else:
                create(name, target, data)
        except (FileExistsError, PermissionError):
            raise Busy
    finally:
        try:
            os.unlink(name)
        except OSError:
            pass


def create(name, target, data):
    """macOS and Linux: give the finished file its name only if that name is free. Where the disk has no hard links the
    file is written under its own name; if that is cut off, the incomplete file is refused at the next start."""
    try:
        os.link(name, target)
    except FileExistsError:
        raise
    except OSError:
        with open(target, "xb") as f:
            try:
                f.write(data)
            except BaseException:
                os.unlink(target)
                raise


def refusal(target, now, known):
    what = {UNSAFE: "a link, a folder or another special file, not an ordinary file"}.get(now, "a file that OpticEZ cannot recognise as an unchanged page of its own")
    more = ("It may be a file of yours, or an OpticEZ page that was edited or only partly written." if now != UNSAFE else "OpticEZ does not follow or replace it.")
    if now != UNSAFE and known is None:
        more += f"\nThe installation record {RECORD} beside it is damaged, so it could not help."
    return (f"OpticEZ was not opened. At\n  {target}\nthere is {what}.\n{more}\nNothing was changed. You can do one of these:\n"
            f"  * keep it: move or rename it yourself, then run opticez again;\n"
            f"  * use another folder: set the environment variable OPTICEZ_HOME to it, then run opticez again.")


def real(path):
    """Python from the Microsoft Store is shown a private copy of AppData that browsers do not see under that name;
    the real path is one they can open."""
    return Path(os.path.realpath(path)) if sys.platform == "win32" else path


def open_page(path):
    """Hand the page to the default browser. True when the system accepted it."""
    if sys.platform == "win32" and not os.environ.get("BROWSER"):
        try:
            os.startfile(str(path))  # the path itself: names with spaces or any letters arrive unchanged
            return True
        except OSError:
            return False
    import webbrowser
    try:
        return bool(webbrowser.open(path.as_uri(), new=2))
    except (webbrowser.Error, OSError):
        return False


def parser():
    p = argparse.ArgumentParser(
        prog="opticez", description="OpticEZ: interactive optical alignment laboratory. Opens the application in your default web browser. It works offline.",
        epilog="The page is kept in one folder of your user account, so that its address stays the same after an upgrade. "
               "--no-open shows where. Set OPTICEZ_HOME to use another folder. A file there that is not an unchanged OpticEZ page is "
               "never replaced. Your results are kept by the browser, not by this command.")
    p.add_argument("--version", action="version", version=f"OpticEZ {__version__}")
    p.add_argument("--list", action="store_true", help="show the names of the experiments and stop")
    p.add_argument("--no-open", action="store_true", help="prepare the page and show its path and address, without opening a browser")
    return p


def main(argv=None):
    for s in (sys.stdout, sys.stderr):  # a console that lacks a letter of the path shows its code instead of failing
        if hasattr(s, "reconfigure"):
            s.reconfigure(errors="backslashreplace")
    a = parser().parse_args(argv)
    try:
        page, info = packaged()
        if a.list:
            print("\n".join(info["experiments"]))
            return 0
        path, remark = place(page, folder())
    except Problem as e:
        print(f"opticez: {e}", file=sys.stderr)
        return 1
    if remark:
        print(f"opticez: note: {remark}", file=sys.stderr)
    if a.no_open:
        print(path)
        print(path.as_uri())
        return 0
    if open_page(path):
        print(f"OpticEZ {__version__} is opening in your web browser:\n  {path}")
        return 0
    print(f"opticez: no web browser could be opened. Open this file in Chrome or Edge yourself:\n  {path}\n  {path.as_uri()}", file=sys.stderr)
    return 1
