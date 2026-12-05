"""SariMaadi API. Run from the repo root: python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000"""
import io
import random
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps
from pydantic import BaseModel

from . import ai, db, planner, proof_checks as pc, seed, voice
from .context_data import nearest_flood_point, rain_mm_24h

ROOT = Path(__file__).resolve().parents[2]
UPLOADS = ROOT / "backend" / "uploads"
UPLOADS.mkdir(parents=True, exist_ok=True)
DIST = ROOT / "frontend" / "dist"
BASE_PRICE = {"garbage": 450, "drain": 600, "pothole": 800, "debris": 1200, "other": 400}
MERGE_M, GEOFENCE_M, PAY_CONF = 50, 75, 0.7

app = FastAPI(title="SariMaadi", telemetry={"tracing": False, "metrics": False, "logs": False})
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=UPLOADS), name="uploads")


@app.on_event("startup")
def _startup():
    if not db.all_("incidents"):
        seed.seed()
    ai.warm_up()


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


async def save_photo(upload: UploadFile, kind: str, owner: str) -> dict:
    """Normalise to JPEG (max 1600 px), store, hash, and register for reuse checks."""
    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(await upload.read()))).convert("RGB")
    except Exception:
        raise HTTPException(400, "Not an image")
    img.thumbnail((1600, 1600))
    pid = db.next_id("photos", "p")
    path = UPLOADS / f"{pid}.jpg"
    img.save(path, "JPEG", quality=88)
    known = [(p["id"], p["hash"]) for p in db.all_("photos")]
    doc = {"id": pid, "kind": kind, "owner": owner, "url": f"/uploads/{pid}.jpg", "path": str(path),
           "hash": pc.image_hash(str(path)), "at": now()}
    return {"doc": doc, "known": known}


def register(photo: dict) -> None:
    db.put("photos", photo)


def log(job_id: str, result: str, reason: str) -> None:
    db.put("record", {"id": db.next_id("record", "e"), "job_id": job_id, "result": result, "reason": reason, "at": now()})


def ward_center() -> list[float]:
    return list(seed.VENUE)


def scored_incidents(rain: float) -> list[dict]:
    out = []
    for inc in db.all_("incidents"):
        pr, why = planner.score(inc, rain)
        out.append({**inc, "priority": pr, "why": why, "rain_risk": (inc["type"] == "drain" or inc["flood_spot"]) and rain >= 5})
    return out


# ---------- state ----------
@app.get("/api/state")
def state():
    fc = forecast()
    plan = db.get("meta", "plan") or {}
    jobs = db.all_("jobs")
    return {
        "ward": {"name": "Demo ward around RV University (GBA, West corporation)", "budget": plan.get("budget", seed.BUDGET),
                 "center": ward_center()},
        "forecast": fc,
        "incidents": scored_incidents(fc["rain_mm_24h"]),
        "jobs": jobs,
        "workers": [{"id": "w_ravi", "name": "Ravi", "rating": 4.8,
                     "earnings_today": sum(j["payout"]["amount"] for j in jobs if j.get("payout"))}],
        "plan": {"budget": plan.get("budget", seed.BUDGET), "rain_mm": plan.get("rain_mm"), "optimised": plan.get("optimised"),
                 "simple_sort": plan.get("simple_sort")},
        "review_queue": [j["id"] for j in jobs if j["status"] == "review"],
        "record": list(reversed(db.all_("record"))),
    }


# ---------- resident ----------
@app.post("/api/reports")
async def report(photo: UploadFile = File(...), lat: float = Form(...), lng: float = Form(...),
                 note: str | None = Form(None), audio: UploadFile | None = File(None),
                 reporter_id: str = Form("res_1")):
    transcript = None
    if audio is not None:
        v = voice.transcribe(await audio.read(), audio.filename or "note.webm")
        transcript = v.get("text_en") or None
        note = " ".join(x for x in (note, transcript) if x)
    saved = await save_photo(photo, "report", reporter_id)
    p = saved["doc"]
    reuse = pc.reuse_check(p["path"], saved["known"])
    register(p)
    rid = db.next_id("reports", "r")
    if not reuse["ok"]:
        db.put("reports", {"id": rid, "photo": p["url"], "lat": lat, "lng": lng, "rejected": reuse["detail"], "at": now()})
        return {"report_id": rid, "incident_id": None, "merged": False, "rejected": reuse["detail"], "ai": None}
    res = ai.classify_report(p["path"], note)
    res["transcript_en"] = transcript
    if not res["is_civic_issue"] and res["confidence"] >= 0.5:
        reason = "This doesn't look like a civic problem: " + res["summary"]
        db.put("reports", {"id": rid, "photo": p["url"], "lat": lat, "lng": lng, "rejected": reason, "at": now()})
        return {"report_id": rid, "incident_id": None, "merged": False, "rejected": reason, "ai": res}
    match = None
    for inc in db.all_("incidents"):
        if inc["type"] == res["type"] and inc["status"] in ("open", "planned") \
                and pc.haversine_m(lat, lng, inc["lat"], inc["lng"]) <= MERGE_M:
            match = inc
            break
    if match:
        match["reports"] += 1
        match["zero_report"] = False
        match["severity"] = max(match["severity"], res["severity"])
        match["photo"] = match["photo"] or p["url"]
        inc = db.put("incidents", match)
    else:
        flood = nearest_flood_point(lat, lng, 300)
        price = int(round(BASE_PRICE[res["type"]] * (0.6 + 0.8 * res["severity"]) / 50) * 50)
        inc = db.put("incidents", {
            "id": db.next_id("incidents", "i"), "type": res["type"], "title": res["summary"][:60],
            "address": f"Reported at {lat:.5f}, {lng:.5f}", "lat": lat, "lng": lng, "status": "open", "reports": 1,
            "age_days": 0, "severity": res["severity"], "price": max(250, price), "near_school": False,
            "flood_spot": bool(flood), "zero_report": False, "fairness_weight": 1.0, "summary": res["summary"],
            "photo": p["url"], "job_id": None, "confirmed": None, "seed": False,
            "flood_point": flood["name"] if flood else None})
    db.put("reports", {"id": rid, "incident_id": inc["id"], "photo": p["url"], "lat": lat, "lng": lng,
                       "note": note, "ai": res, "at": now()})
    return {"report_id": rid, "incident_id": inc["id"], "merged": bool(match), "rejected": None, "ai": res}


class Confirm(BaseModel):
    clean: bool
    resident_id: str = "res_1"


@app.post("/api/incidents/{iid}/confirm")
def confirm(iid: str, body: Confirm):
    inc = db.get("incidents", iid) or _404()
    inc["confirmed"] = body.clean
    if not body.clean:
        inc["status"] = "redo"
        if inc.get("job_id") and (job := db.get("jobs", inc["job_id"])):
            job["status"] = "redo"
            db.put("jobs", job)
            log(job["id"], "redo", "Resident says still dirty: free redo within 7 days")
    else:
        log(inc.get("job_id") or iid, "confirmed", "Resident confirmed the spot is clean")
    return db.put("incidents", inc)


@app.post("/api/voice")
async def voice_note(audio: UploadFile = File(...)):
    return voice.transcribe(await audio.read(), audio.filename or "note.webm")


# ---------- officer ----------
class PlanReq(BaseModel):
    budget: int = seed.BUDGET
    rain_mm: float | None = None  # officer's what-if forecast; None = live Open-Meteo


def forecast() -> dict:
    live = rain_mm_24h(*seed.VENUE)
    what_if = (db.get("meta", "plan") or {}).get("rain_mm")
    if what_if is None:
        return live
    return {"rain_mm_24h": what_if, "source": f"what-if (live forecast {live['rain_mm_24h']} mm)"}


@app.post("/api/plan")
def make_plan(body: PlanReq):
    meta = db.get("meta", "plan") or {"id": "plan"}
    db.put("meta", {**meta, "rain_mm": body.rain_mm})
    fc = forecast()
    cands = [i for i in scored_incidents(fc["rain_mm_24h"]) if i["status"] in ("open", "planned")]
    items = [{"id": i["id"], "price": i["price"], "priority": i["priority"]} for i in cands]
    opt, simple = planner.plan(items, body.budget), planner.simple_sort(items, body.budget)
    for i in cands:
        raw = db.get("incidents", i["id"])
        raw["status"] = "planned" if i["id"] in opt["selected"] else "open"
        db.put("incidents", raw)
    db.put("meta", {"id": "plan", "budget": body.budget, "rain_mm": body.rain_mm, "optimised": opt,
                    "simple_sort": simple, "at": now()})
    return {"budget": body.budget, "forecast": fc, "optimised": opt, "simple_sort": simple}


@app.post("/api/plan/publish")
def publish():
    made = []
    for inc in db.all_("incidents"):
        if inc["status"] != "planned":
            continue
        job = db.put("jobs", {"id": db.next_id("jobs", "j"), "incident_id": inc["id"], "type": inc["type"],
                              "title": inc["title"], "address": inc["address"], "lat": inc["lat"], "lng": inc["lng"],
                              "price": inc["price"], "load": inc["summary"], "status": "posted", "worker_id": None,
                              "before_photo": None, "after_photo": None, "checks": [], "check": None,
                              "payout": None, "attempts": 0, "posted_at": now()})
        inc["status"], inc["job_id"] = "posted", job["id"]
        db.put("incidents", inc)
        made.append(job)
    return {"jobs": made}


class Review(BaseModel):
    approve: bool


@app.post("/api/review/{jid}")
def review(jid: str, body: Review):
    job = db.get("jobs", jid) or _404()
    if job["status"] != "review":
        raise HTTPException(409, "Job is not waiting for review")
    if body.approve:
        _pay(job, "Approved by the ward reviewer")
    else:
        _set(job, "rejected")
        log(jid, "rejected", "Rejected by the ward reviewer")
    return db.put("jobs", job)


# ---------- worker ----------
class Accept(BaseModel):
    worker_id: str = "w_ravi"


@app.post("/api/jobs/{jid}/accept")
def accept(jid: str, body: Accept):
    job = db.get("jobs", jid) or _404()
    if job["status"] != "posted":
        raise HTTPException(409, f"Job is {job['status']}")
    job["worker_id"] = body.worker_id
    _set(job, "accepted")
    return db.put("jobs", job)


@app.post("/api/jobs/{jid}/before")
async def before(jid: str, photo: UploadFile = File(...), lat: float | None = Form(None), lng: float | None = Form(None)):
    job = db.get("jobs", jid) or _404()
    if job["status"] not in ("accepted", "before_taken", "rejected", "redo"):
        raise HTTPException(409, f"Job is {job['status']}")
    saved = await save_photo(photo, "before", jid)
    p = saved["doc"]
    checks = [pc.geofence(lat, lng, job["lat"], job["lng"], GEOFENCE_M), pc.reuse_check(p["path"], saved["known"])]
    register(p)
    ok = all(c["ok"] for c in checks)
    if ok:
        job["before_photo"], job["before_path"] = p["url"], p["path"]
        job["before_id"], job["before_hash"] = p["id"], p["hash"]
        _set(job, "before_taken")
    else:
        log(jid, "rejected", "Before photo: " + "; ".join(c["detail"] for c in checks if not c["ok"]))
    job["checks"] = checks
    db.put("jobs", job)
    return {"ok": ok, "checks": checks, "job": job}


@app.post("/api/jobs/{jid}/after")
async def after(jid: str, photo: UploadFile = File(...), lat: float | None = Form(None), lng: float | None = Form(None)):
    job = db.get("jobs", jid) or _404()
    if job["status"] not in ("before_taken", "rejected"):
        raise HTTPException(409, "Take the before photo first" if job["status"] == "accepted" else f"Job is {job['status']}")
    if not job.get("before_path"):
        raise HTTPException(409, "Take the before photo first")
    saved = await save_photo(photo, "after", jid)
    p = saved["doc"]
    job["attempts"] += 1
    job["after_photo"] = p["url"]
    # Against other jobs' photos, near-duplicates count as reuse. This job's own photos (before, earlier
    # attempts) show the same scene on purpose, so only a practically identical image counts.
    own = [(ph["id"], ph["path"]) for ph in db.all_("photos") if ph["owner"] == jid]
    own_ids = {i for i, _ in own}
    reuse = pc.reuse_check(p["path"], [k for k in saved["known"] if k[0] not in own_ids])
    if reuse["ok"] and own:
        same = pc.identical_to(p["path"], own)
        if not same["ok"]:
            reuse = same
    checks = [pc.geofence(lat, lng, job["lat"], job["lng"], GEOFENCE_M), reuse]
    register(p)
    skip = lambda layer: {"layer": layer, "ok": None, "detail": "Skipped: earlier check failed", "value": None}
    if all(c["ok"] for c in checks):
        checks.append(pc.same_scene(job["before_path"], p["path"]))
    else:
        checks.append(skip("same_scene"))
    if all(c["ok"] for c in checks):
        j = ai.judge_fix(job["before_path"], p["path"], job["type"])
        clean_ok = None if job["type"] not in ("garbage", "pothole") else (
            j["after_count"] == 0 if j["before_count"] else None)
        checks.append({"layer": "clean", "ok": clean_ok, "value": j["after_count"],
                       "detail": f"Detector: {j['before_count']} {job['type']} region(s) before, {j['after_count']} after"})
        reasons = "; ".join(j["reasons"]) or j["verdict"]
        checks.append({"layer": "ai_judgement", "ok": {"fixed": True, "not_fixed": False}.get(j["verdict"]),
                       "value": j["confidence"], "detail": f"{j['verdict'].replace('_', ' ').capitalize()} "
                       f"({j['confidence']:.2f}, {j['source']}): {reasons}"})
        if j["verdict"] == "not_fixed" or clean_ok is False or j.get("same_place") is False:
            result = "rejected"
        elif j["verdict"] == "fixed" and j["confidence"] >= PAY_CONF and j.get("same_place") is not False:
            result = "paid"
        else:
            result = "review"
    else:
        checks += [skip("clean"), skip("ai_judgement")]
        result = "rejected"
    job["checks"], job["check"] = checks, result
    first_fail = next((c["detail"] for c in checks if c["ok"] is False), None)
    if result == "paid":
        _pay(job, "All checks passed")
    elif result == "review":
        _set(job, "review")
        log(jid, "review", "Sent to a human reviewer: AI not confident enough")
    else:
        _set(job, "rejected")
        log(jid, "rejected", first_fail or "Proof check failed")
    db.put("jobs", job)
    return {"result": result, "checks": checks, "payout": job["payout"], "job": job}


def _set(job: dict, status: str) -> None:
    job["status"] = status
    inc = db.get("incidents", job["incident_id"])
    if inc:
        inc["status"] = status
        db.put("incidents", inc)


def _pay(job: dict, reason: str) -> None:
    job["payout"] = {"amount": job["price"], "upi_ref": f"DEMO-UPI-{random.randint(1000, 9999)}", "at": now()}
    _set(job, "paid")
    log(job["id"], "paid", f"{reason}: ₹{job['price']} released")


def _404():
    raise HTTPException(404, "Not found")


@app.post("/api/demo/reset")
def reset():
    seed.seed()
    for f in UPLOADS.glob("*.jpg"):
        f.unlink(missing_ok=True)
    return {"ok": True}


# ---------- frontend ----------
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    def spa(path: str):
        f = DIST / path
        return FileResponse(f if path and f.is_file() else DIST / "index.html")
