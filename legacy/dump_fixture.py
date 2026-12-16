import json, os, sys
os.environ["DATA_DIR"] = "/tmp/fx/data"
os.environ["VISION_PROVIDER"] = "baseline"
sys.path.insert(0, os.getcwd())
from fastapi.testclient import TestClient
from app.main import app

c = TestClient(app)
r = c.post("/api/scan/demo")
print("scan", r.status_code)
run = r.json()
claim = c.post("/api/claim").json()
state = c.get("/api/state").json()
ev = c.get("/api/eval").json()
inj = c.post("/api/injection-demo").json()
out = dict(scan=run, claim=claim, state=state, eval=ev, injection=inj)
open("/tmp/fx/fixture.json","w").write(json.dumps(out, indent=1, default=str))
print("keys", list(out.keys()))
print("valuation", state.get("valuation"))
print("pack checks", [(x["name"], x["result"]) for x in claim["pack"]["checks"]])
print("eval", {k: ev.get(k) for k in list(ev)[:8]})
