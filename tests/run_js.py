"""Run one of the project's Node.js scripts without Node.js, in headless Chrome or Edge:
  python tests/run_js.py script.js [--root project_root] [script arguments]
The engine is always loaded from <root>/src/engine (the real source files, not the built page), so
the same script can be run against another release, for example an extracted RC.1. Only what the
scripts use is provided: require of engine_node.js, path and fs.writeFileSync, process.argv,
process.exit and console.log. Exit code: the script's own; 2 if the script threw."""
import json, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chrome import Chrome

ROOT = Path(__file__).resolve().parent.parent


def engine_files(root):
    import re
    text = (Path(root) / "tests" / "engine_node.js").read_text(encoding="utf-8")
    return re.findall(r"'(\w+)'", re.search(r"ENGINE = \[(.*?)\]", text, re.S).group(1))


def load_engine(c, root=ROOT):
    """Load the engine sources of a project root into the browser page as globalThis.AT."""
    c.run("delete globalThis.AT; 0")
    for n in engine_files(root):
        c.run((Path(root) / "src" / "engine" / f"{n}.js").read_text(encoding="utf-8") + "\n;0")


def run_script(c, script, args=(), limit=7200):
    """Run a script in a page that has the engine. Returns {code, log, files}."""
    src = Path(script).read_text(encoding="utf-8")
    c.sock.settimeout(limit)
    return c.run("""(()=>{const log=[],files={};let code=0;
      const con={log:(...a)=>log.push(a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' '))};con.error=con.warn=con.log;
      const proc={argv:%s,exit:x=>{code=x||0;throw {__exit:true}}};
      const path={resolve:(...a)=>a.join('/'),join:(...a)=>a.join('/')};
      const req=m=>/engine_node\\.js$/.test(m)?AT:/path$/.test(m)?path:/fs$/.test(m)?{writeFileSync(f,t){files[f]=String(t)}}:(()=>{throw new Error('module not provided: '+m)})();
      const run=()=>{try{(new Function('require','process','console','__dirname',%s))(req,proc,con)}catch(e){if(!e||!e.__exit){code=2;log.push(String(e&&e.stack||e))}}};
      run();return {code,log,files}})()""" % (json.dumps(["node", str(script), *args]), json.dumps(src)))


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    a = sys.argv[1:]
    root = ROOT
    if "--root" in a:
        i = a.index("--root"); root = Path(a[i + 1]); del a[i:i + 2]
    c = Chrome()
    try:
        load_engine(c, root)
        r = run_script(c, a[0], a[1:])
    finally:
        c.close()
    print("\n".join(r["log"]))
    for f, t in r["files"].items():
        Path(f).write_text(t, encoding="utf-8", newline="\n")
    sys.exit(r["code"])
