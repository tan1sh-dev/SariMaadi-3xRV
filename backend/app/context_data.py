"""Real context signals: Open-Meteo rain forecast and the 2020 stormwater-drain flood-point list."""
import json
import os
import time
from datetime import datetime, timedelta
from functools import lru_cache
from pathlib import Path

import httpx

from .proof_checks import haversine_m

FLOOD_FILE = Path(__file__).resolve().parents[1] / "data" / "flood_points.json"
_cache: dict[tuple, tuple[float, dict]] = {}


def rain_mm_24h(lat: float, lng: float) -> dict:
    if os.getenv("DEMO_RAIN_MM"):
        return {"rain_mm_24h": float(os.environ["DEMO_RAIN_MM"]), "source": "demo override"}
    key = (round(lat, 2), round(lng, 2))
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < 1800:
        return {**hit[1], "source": "cache"}
    try:
        r = httpx.get("https://api.open-meteo.com/v1/forecast", timeout=8, params={
            "latitude": lat, "longitude": lng, "hourly": "precipitation",
            "forecast_days": 2, "timezone": "Asia/Kolkata"})
        r.raise_for_status()
        h = r.json()["hourly"]
        now = datetime.now().replace(minute=0, second=0, microsecond=0)
        end = now + timedelta(hours=24)
        total = sum(p or 0 for t, p in zip(h["time"], h["precipitation"])
                    if now <= datetime.fromisoformat(t) < end)
        val = {"rain_mm_24h": round(total, 1), "source": "open-meteo"}
        _cache[key] = (time.time(), val)
        return val
    except Exception:
        return {**hit[1], "source": "cache"} if hit else {"rain_mm_24h": 0.0, "source": "offline"}


@lru_cache(maxsize=1)
def load_flood_points() -> list[dict]:
    try:
        return json.loads(FLOOD_FILE.read_text(encoding="utf-8"))["points"]
    except Exception:
        return []


def nearest_flood_point(lat: float, lng: float, within_m: float = 300) -> dict | None:
    best = None
    for p in load_flood_points():
        d = haversine_m(lat, lng, p["lat"], p["lng"])
        if d <= within_m and (best is None or d < best["distance_m"]):
            best = {**p, "distance_m": round(d)}
    return best
