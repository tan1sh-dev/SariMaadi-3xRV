"""End-to-end loop with Gemini off: report -> plan -> publish -> accept -> before -> after, plus the three fakes."""
import io
import os
import tempfile

import cv2
import numpy as np
import pytest

os.environ["AI_OFFLINE"] = "1"
os.environ["DEMO_RAIN_MM"] = "42"
os.environ["SARIMAADI_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")

from fastapi.testclient import TestClient  # noqa: E402

from backend.app import planner, proof_checks as pc, seed  # noqa: E402
from backend.app.main import app  # noqa: E402

LAT, LNG = seed.VENUE


def scene(seed_: int, blob: bool = True, shift: int = 0) -> bytes:
    rng = np.random.default_rng(seed_)
    img = np.full((600, 800, 3), 120, np.uint8)
    for _ in range(160):
        x, y = rng.integers(0, 760), rng.integers(0, 560)
        cv2.rectangle(img, (int(x), int(y)), (int(x + rng.integers(8, 60)), int(y + rng.integers(8, 60))),
                      tuple(int(c) for c in rng.integers(0, 255, 3)), -1)
    if not blob:
        cv2.rectangle(img, (300, 250), (500, 420), (120, 120, 120), -1)
    if shift:
        img = cv2.warpAffine(img, np.float32([[1, 0, shift], [0, 1, shift // 2]]), (800, 600),
                             borderMode=cv2.BORDER_REPLICATE)
    return cv2.imencode(".jpg", img)[1].tobytes()


def up(data: bytes):
    return {"photo": ("p.jpg", io.BytesIO(data), "image/jpeg")}


@pytest.fixture(scope="module")
def c():
    with TestClient(app) as client:
        client.post("/api/demo/reset")
        yield client


def test_planner_beats_simple_sort():
    items = [{"id": "big", "price": 1800, "priority": 94}] + [
        {"id": f"s{i}", "price": 500, "priority": 60} for i in range(5)]
    opt, simple = planner.plan(items, 3000), planner.simple_sort(items, 3000)
    assert opt["priority"] > simple["priority"] and opt["cost"] <= 3000
    assert planner._dp([94, 60, 60], [36, 8, 8], 60) == [True, True, True]


def test_zero_report_flood_drain_scores_high():
    pr, why = planner.score({"type": "drain", "reports": 0, "severity": 0.6, "flood_spot": True}, 42)
    assert pr >= 60 and "Past flood spot (2020 list)" in why


def test_proof_checks(tmp_path):
    a, b, d = tmp_path / "a.jpg", tmp_path / "b.jpg", tmp_path / "d.jpg"
    a.write_bytes(scene(1))
    b.write_bytes(scene(1, blob=False, shift=6))
    d.write_bytes(scene(2))
    assert pc.same_scene(str(a), str(b))["ok"]
    assert not pc.same_scene(str(a), str(d))["ok"]
    assert not pc.reuse_check(str(a), [("x", pc.image_hash(str(a)))])["ok"]
    assert pc.geofence(LAT, LNG, LAT + 0.00015, LNG)["ok"]
    assert not pc.geofence(LAT, LNG, LAT + 0.005, LNG)["ok"]


def test_full_loop_and_fakes(c):
    r = c.post("/api/reports", files=up(scene(10)), data={"lat": LAT, "lng": LNG}).json()
    assert r["incident_id"] and not r["rejected"]
    # same photo again is caught as reused
    assert c.post("/api/reports", files=up(scene(10)), data={"lat": LAT, "lng": LNG}).json()["rejected"]
    plan = c.post("/api/plan", json={"budget": 3000}).json()
    assert plan["optimised"]["priority"] >= plan["simple_sort"]["priority"]
    jobs = c.post("/api/plan/publish").json()["jobs"]
    job = next((j for j in jobs if j["incident_id"] == r["incident_id"]), None)
    if job is None:  # make sure our report gets planned for the test
        c.post("/api/plan", json={"budget": 20000})
        job = next(j for j in c.post("/api/plan/publish").json()["jobs"] if j["incident_id"] == r["incident_id"])
    jid = job["id"]
    assert c.post(f"/api/jobs/{jid}/accept", json={"worker_id": "w_ravi"}).json()["status"] == "accepted"
    # fake 1: before photo from the wrong place
    bad = c.post(f"/api/jobs/{jid}/before", files=up(scene(11)), data={"lat": LAT + 0.01, "lng": LNG}).json()
    assert not bad["ok"]
    ok = c.post(f"/api/jobs/{jid}/before", files=up(scene(12)), data={"lat": LAT, "lng": LNG}).json()
    assert ok["ok"]
    # fake 2: reuse the before photo as the after photo
    reuse = c.post(f"/api/jobs/{jid}/after", files=up(scene(12)), data={"lat": LAT, "lng": LNG}).json()
    assert reuse["result"] == "rejected" and any(x["layer"] == "reuse" and x["ok"] is False for x in reuse["checks"])
    # fake 3: a clean photo of a different place
    other = c.post(f"/api/jobs/{jid}/after", files=up(scene(13, blob=False)), data={"lat": LAT, "lng": LNG}).json()
    assert other["result"] == "rejected"
    # real fix: same scene, blob removed -> offline AI is unsure -> human review -> paid
    real = c.post(f"/api/jobs/{jid}/after", files=up(scene(12, blob=False, shift=6)), data={"lat": LAT, "lng": LNG}).json()
    assert real["result"] in ("review", "paid"), real["checks"]
    if real["result"] == "review":
        assert c.post(f"/api/review/{jid}", json={"approve": True}).json()["status"] == "paid"
    s = c.get("/api/state").json()
    assert s["workers"][0]["earnings_today"] > 0 and len(s["record"]) >= 3
    assert c.post(f"/api/incidents/{r['incident_id']}/confirm", json={"clean": True}).status_code == 200
