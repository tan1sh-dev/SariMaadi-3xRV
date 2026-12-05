"""AI layer: our fine-tuned YOLO11s detector first, Gemini Flash for judgement. Never raises."""
import json
import os
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / "backend" / ".env")
MODEL_PATH = ROOT / "model" / "best.pt"
TYPES = ("garbage", "drain", "pothole", "debris", "other")
_pool = ThreadPoolExecutor(max_workers=4)
_lock = threading.Lock()
_yolo = None
_client = None


def _model():
    global _yolo
    with _lock:
        if _yolo is None:
            from ultralytics import YOLO
            _yolo = YOLO(str(MODEL_PATH))
    return _yolo


def warm_up() -> None:
    try:
        import numpy as np
        _model().predict(np.zeros((320, 320, 3), dtype="uint8"), verbose=False)
        import tempfile
        from PIL import Image
        p = Path(tempfile.gettempdir()) / "sarimaadi_warm.jpg"
        Image.new("RGB", (64, 64), "grey").save(p)
        _gemini([str(p)], 'Return JSON {"ok": true}', timeout=20)
    except Exception:
        pass


def detect(path: str, conf: float = 0.35) -> list[dict]:
    try:
        r = _model().predict(path, conf=conf, verbose=False)[0]
        names = r.names
        return [{"cls": names[int(c)], "conf": round(float(p), 2), "box": [round(float(v), 3) for v in b]}
                for c, p, b in zip(r.boxes.cls.tolist(), r.boxes.conf.tolist(), r.boxes.xyxyn.tolist())]
    except Exception:
        return []


def _small_jpeg(path: str, side: int = 1024) -> bytes:
    import io
    from PIL import Image, ImageOps
    img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    img.thumbnail((side, side))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=85)
    return buf.getvalue()


def _gemini(parts: list, prompt: str, timeout: float = 12) -> dict | None:
    """Call Gemini with images + prompt, JSON out. None on any failure or when offline."""
    global _client
    if os.getenv("AI_OFFLINE") == "1" or not os.getenv("GEMINI_API_KEY"):
        return None
    try:
        from google import genai
        from google.genai import types
        if _client is None:
            _client = genai.Client(api_key=os.environ["GEMINI_API_KEY"],
                                   http_options=types.HttpOptions(timeout=int(timeout * 1000)))
        contents = [types.Part.from_bytes(data=_small_jpeg(p), mime_type="image/jpeg") for p in parts]
        cfg = types.GenerateContentConfig(response_mime_type="application/json", temperature=0)
        fut = _pool.submit(_client.models.generate_content, model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
                           contents=contents + [prompt], config=cfg)
        out = json.loads(fut.result(timeout=timeout + 1).text)
        if isinstance(out, list):
            out = next((o for o in out if isinstance(o, dict)), None)
        return out if isinstance(out, dict) else None
    except Exception:
        return None


def _yolo_summary(dets: list[dict]) -> tuple[str, float, str]:
    if not dets:
        return "other", 0.0, "Nothing detected"
    top = max(dets, key=lambda d: d["conf"])
    area = sum((d["box"][2] - d["box"][0]) * (d["box"][3] - d["box"][1]) for d in dets if d["cls"] == top["cls"])
    sev = round(min(1.0, 0.3 + area * 1.5 + 0.05 * len(dets)), 2)
    n = sum(d["cls"] == top["cls"] for d in dets)
    return top["cls"], sev, f"{n} {top['cls']} region{'s' if n > 1 else ''} detected"


def classify_report(path: str, note: str | None = None) -> dict:
    dets = detect(path)
    ytype, ysev, ysum = _yolo_summary(dets)
    hint = ", ".join(f"{d['cls']} {d['conf']}" for d in dets) or "none"
    g = _gemini([path], (
        "You check citizen reports of civic problems in Bengaluru. Look at the photo"
        + (f" and the citizen's note: \"{note}\"" if note else "")
        + f". Our detector found: {hint}. Return JSON with keys: type (one of {list(TYPES)}; drain means a blocked "
          "or silted storm drain/inlet; debris means construction debris), severity (0..1), confidence (0..1), "
          "is_civic_issue (bool; false for selfies, indoor scenes, screenshots, clean streets), "
          "summary (max 12 words, e.g. 'Mixed waste pile on footpath, about 1 auto-tipper load')."))
    if g and g.get("type") in TYPES:
        return {"type": g["type"], "severity": float(g.get("severity", ysev)),
                "confidence": float(g.get("confidence", 0.7)), "summary": str(g.get("summary", ysum)),
                "is_civic_issue": bool(g.get("is_civic_issue", True)), "detections": dets,
                "source": "yolo+gemini" if dets else "gemini-only"}
    return {"type": ytype, "severity": ysev, "confidence": max((d["conf"] for d in dets), default=0.0),
            "summary": ysum, "is_civic_issue": bool(dets), "detections": dets, "source": "yolo-only"}


def judge_fix(before_path: str, after_path: str, issue_type: str) -> dict:
    cls = issue_type if issue_type in ("garbage", "pothole") else "garbage"
    b = sum(d["cls"] == cls for d in detect(before_path))
    a = sum(d["cls"] == cls for d in detect(after_path))
    if b > 0 and a == 0:
        cv, cconf = "fixed", 0.6
    elif b > 0 and a >= b:
        cv, cconf = "not_fixed", 0.7
    else:
        cv, cconf = "unsure", 0.4
    out = {"before_count": b, "after_count": a, "counts_verdict": cv}
    g = _gemini([before_path, after_path], (
        f"Image 1 is BEFORE and image 2 is AFTER a worker was paid to fix a '{issue_type}' problem in Bengaluru. "
        "Be strict: workers may cheat. Decide (1) same_place: is it the same location (match buildings, walls, "
        "trees, road edges; ignore the removed waste)? (2) verdict: 'fixed' only if the problem is clearly gone, "
        "'not_fixed' if it is still there, 'unsure' if you cannot tell. Return JSON: "
        "{\"verdict\": str, \"same_place\": bool, \"confidence\": 0..1, \"reasons\": [max 3 short strings]}"))
    if g and g.get("verdict") in ("fixed", "not_fixed", "unsure"):
        verdict, conf = g["verdict"], float(g.get("confidence", 0.5))
        if (verdict == "fixed" and cv == "not_fixed") or (verdict == "not_fixed" and cv == "fixed"):
            verdict, conf = "unsure", min(conf, 0.5)
        return {**out, "verdict": verdict, "same_place": g.get("same_place"), "confidence": round(conf, 2),
                "reasons": [str(r) for r in g.get("reasons", [])][:3], "source": "yolo+gemini"}
    return {**out, "verdict": cv, "same_place": None, "confidence": cconf,
            "reasons": [f"{cls} regions: before {b}, after {a}"], "source": "yolo-only"}
