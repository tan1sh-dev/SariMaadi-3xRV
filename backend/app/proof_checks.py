"""Code-only proof-of-fix checks: geofence, reused photo, same scene. No AI here."""
import math

import cv2
import imagehash
import numpy as np
from PIL import Image, ImageOps


def check(layer: str, ok, detail: str, value=None) -> dict:
    return {"layer": layer, "ok": ok, "detail": detail, "value": value}


def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def geofence(lat, lng, job_lat: float, job_lng: float, radius_m: float = 75) -> dict:
    if lat is None or lng is None:
        return check("geofence", False, "No GPS from the phone")
    d = haversine_m(float(lat), float(lng), job_lat, job_lng)
    if d <= radius_m:
        return check("geofence", True, f"{d:.0f} m from the job", round(d, 1))
    return check("geofence", False, f"{d:.0f} m away (limit {radius_m:.0f} m)", round(d, 1))


def _open(path: str) -> Image.Image:
    return ImageOps.exif_transpose(Image.open(path)).convert("RGB")


def image_hash(path: str) -> str:
    return str(imagehash.phash(_open(path)))


def reuse_check(path: str, known: list[tuple[str, str]], max_distance: int = 6) -> dict:
    h = imagehash.phash(_open(path))
    best_id, best_d = None, 99
    for pid, hx in known:
        d = int(h - imagehash.hex_to_hash(hx))
        if d < best_d:
            best_id, best_d = pid, d
    if best_id is not None and best_d <= max_distance:
        return check("reuse", False, f"Same as photo {best_id} (hash distance {best_d})", best_d)
    return check("reuse", True, f"No match among {len(known)} stored photos", best_d if known else None)


def _gray(path: str, max_side: int = 1024) -> np.ndarray:
    img = np.array(_open(path))[:, :, ::-1]
    h, w = img.shape[:2]
    k = max_side / max(h, w)
    if k < 1:
        img = cv2.resize(img, (int(w * k), int(h * k)), interpolation=cv2.INTER_AREA)
    return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)


def same_scene(before_path: str, after_path: str, min_ratio: float = 0.08, min_inliers: int = 15) -> dict:
    """ORB features + RANSAC homography: do the background landmarks line up?"""
    orb = cv2.ORB_create(nfeatures=2000)
    k1, d1 = orb.detectAndCompute(_gray(before_path), None)
    k2, d2 = orb.detectAndCompute(_gray(after_path), None)
    if d1 is None or d2 is None or len(k1) < 10 or len(k2) < 10:
        return check("same_scene", False, "Too few landmarks to compare", 0.0)
    pairs = cv2.BFMatcher(cv2.NORM_HAMMING).knnMatch(d1, d2, k=2)
    good = [m for m, *n in pairs if n and m.distance < 0.75 * n[0].distance]
    inliers = 0
    if len(good) >= 8:
        src = np.float32([k1[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
        dst = np.float32([k2[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
        _, mask = cv2.findHomography(src, dst, cv2.RANSAC, 5.0)
        inliers = int(mask.sum()) if mask is not None else 0
    ratio = min(1.0, inliers / max(1, min(len(k1), len(k2))))
    ok = ratio >= min_ratio and inliers >= min_inliers
    return check("same_scene", ok, f"Scene match {ratio:.2f} ({inliers} matching points)", round(ratio, 3))


def pixel_diff(a_path: str, b_path: str) -> float:
    """Mean absolute grey-level difference at 64x64 (0 = identical). Catches re-uploads of the same shot."""
    a = cv2.resize(_gray(a_path, 512), (64, 64), interpolation=cv2.INTER_AREA).astype("float32")
    b = cv2.resize(_gray(b_path, 512), (64, 64), interpolation=cv2.INTER_AREA).astype("float32")
    return float(np.abs(a - b).mean())


def identical_to(path: str, own: list[tuple[str, str]], max_diff: float = 3.0) -> dict:
    """own = [(photo_id, path)] from the same job; only a practically identical image fails."""
    for pid, other in own:
        d = pixel_diff(path, other)
        if d <= max_diff:
            return check("reuse", False, f"Identical to this job's photo {pid} (pixel diff {d:.1f})", round(d, 2))
    return check("reuse", True, "Not a copy of this job's earlier photos", None)
