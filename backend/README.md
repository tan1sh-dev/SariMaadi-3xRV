# SariMaadi backend

FastAPI + SQLite. Our YOLO11s detector (`model/best.pt`) runs first, Gemini Flash judges, and code-only checks (geofence, image hash, ORB scene match) gate every payout.

## Run (from the repo root)
```powershell
copy backend\.env.example backend\.env   # then paste GEMINI_API_KEY and SARVAM_API_KEY
& "C:\IMP FILES\SariMaadi\.venv\Scripts\python.exe" -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
cloudflared tunnel --url http://localhost:8000   # HTTPS link for phones (camera + GPS need HTTPS)
```
Tests: `python -m pytest backend/tests -q` (Gemini off; runs the full loop and the three fakes).

Env options: `AI_OFFLINE=1` skips Gemini; `GEMINI_MODEL` (default `gemini-flash-latest`); `DEMO_RAIN_MM` forces the forecast.

## Proof-of-fix pipeline (`POST /api/jobs/{id}/after`)
| Layer | Code | Rejects |
|---|---|---|
| geofence | `proof_checks.geofence` (75 m) | photo from the wrong place |
| reuse | `proof_checks.reuse_check` (pHash vs every stored photo) + `identical_to` (pixel diff vs this job's own photos) | recycled photos, the before photo resubmitted |
| same_scene | `proof_checks.same_scene` (ORB + RANSAC homography) | a clean spot somewhere else |
| clean | YOLO counts before vs after (`ai.judge_fix`) | still dirty |
| ai_judgement | Gemini Flash compares the pair | edge cases; writes the reason |

Code checks run first; if one fails, the AI never runs. Result: `paid` (mock UPI), `review` (a human decides) or `rejected` (reason logged on the public record).

## Data
- `data/flood_points.json`: 158 stormwater-drain vulnerable points from the city's 2020-21 list, extracted by `data/extract_flood_points.py`.
- Rain: Open-Meteo (live). The officer can set a "what-if" rainfall when planning.
- `app/seed.py`: demo incidents around RV University; two drain jobs sit on real flood points.
