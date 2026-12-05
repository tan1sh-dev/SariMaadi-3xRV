# SariMaadi: 3xRV final build plan (5 Dec, 9:15 to about 17:15)

Team ThinkTank: **Tanish** (backend + AI verification) and **Sachit** (frontend + deck + demo).
Both use Claude Code. Tanish also hands self-contained backend files to Codex.

**Judging:** Innovation 50%, Technical implementation 50%. Judges see the project, prototype, presentation, demo and Q&A.
**Rule:** all app code is written today, after 9:15, in this new repo. Pre-built projects aren't allowed. The old offline HTML prototype (`tan1sh-dev/SariMaadi`) is reference only: **don't copy its code**; reuse ideas and colours only. The YOLO model was trained last night **with the organiser's permission** and is disclosed in `model/README.md`.

Full background (evidence, judge evaluation, 15 Q&A answers): https://claude.ai/artifact/52cMdRsT81sYTkrN7qVG99 (tab "Judge's evaluation").

## The pitch in one line
**"A closed ticket should mean a clean street. We catch fake fixes before the money moves."**

Photo proof alone is not new: Swachhata and NammaKasa already ask for an after photo, and a judge may know them. What's new is three things together:
1. **The proof is checked** before it counts: taken live on camera, inside the geofence, the same scene as the before photo, not a reused image, waste visibly gone.
2. **Money moves only on checked proof**, paid to a known worker.
3. **A budgeted daily plan**, including clearing drains **before forecast rain when nobody has complained**.

The resident is the hero: "I reported it, I saw checked proof, I confirmed it."

## The one loop we build (nothing else)
1. **Resident reports**: live camera photo + GPS (+ optional Kannada voice note) → YOLO + Gemini classify it → reports within 50 m of an open incident of the same type merge into it.
2. **Officer's daily plan**: score every incident (reports, severity, school nearby, **real rain forecast**, **real past-flood spot**, age, fairness weight) → **OR-Tools knapsack** within the ward budget, shown **side by side with a simple sort** to prove the optimiser covers more priority for the same money → publish jobs. A pre-rain drain job appears with **zero complaints**.
3. **Worker** accepts → **live before photo** on site → fixes it → **live after photo**.
4. **Proof check** (the core, every layer logged with its reason):

   | Layer | How | Catches |
   |---|---|---|
   | Live capture | Camera only in the app (no gallery), server timestamp | Old photos |
   | Geofence | GPS within 75 m of the job (say "30 m in production"; indoor GPS drifts) | Wrong place |
   | Reused photo | `imagehash` against every photo already uploaded | Reused or recycled photos |
   | Same scene | OpenCV ORB feature matching, before vs after | A clean spot somewhere else |
   | Actually clean | YOLO counts before vs after (`model/best.pt`) | Still dirty |
   | Judgement | Gemini Flash compares the pair → `{verdict, same_place, confidence, reasons}` | Edge cases, writes the reason |

   Code checks run first; if any fail, the AI never runs. **Pass** → mock UPI payout. **Unsure** → human review queue (AI checks first, humans only see flagged fixes). **Fail** → rejected with the reason, no money.
5. **Resident confirms** the fix (stretch: "still dirty" → free 7-day redo).
6. **Public record of fixes**: every check, passed or failed, with reasons.

**On stage:** a real fix (paper litter at the venue, picked up) passes and gets paid. Then three fakes get rejected live, each with its reason: **a reused photo** (hash), **a photo from the wrong spot** (GPS), **"after" still dirty** (YOLO + Gemini).

### Cut, don't build
Worker sign-up/KYC/tiers, rewards/points, DigiLocker, real Razorpay, WhatsApp, police and agency routing screens, route planning, face blurring, dead-animal jobs. Mention the marketplace (Urban Company-style workers, waste-picker collectives) **on slides only** as the business model and roadmap.

### Safety and framing (deck and Q&A)
- Workers never enter manholes. Drain jobs are **surface inlets and roadside drains only**; manholes → barricade and report to BWSSB (2013 Manual Scavengers Act).
- Say **GBA / the city corporations**, not BBMP (GBA replaced BBMP in Sept 2025).
- Workers can't create jobs; every job comes from resident reports and the plan. Repeat jobs at the same spot by the same worker are flagged.
- Don't claim anything we didn't build (e.g. face blurring).

## Stack (decided; don't re-debate)
- **Backend**: FastAPI + SQLite in the `.venv` on Tanish's laptop (RTX 4060 runs YOLO). Every package is already installed: fastapi, python-multipart, ultralytics, google-genai, sarvamai, imagehash, opencv, ortools. Serves `/api/*`, photos at `/uploads/*`, and the built frontend at `/`.
- **AI**: `model/best.pt` (YOLO11s: garbage 0.80, pothole 0.56, close-up pothole 0.86 mAP50) + **Gemini Flash, free tier** (no Claude API: we didn't buy credit) + **Sarvam** speech-to-text-translate (`kn-IN`, 100 free credits, clips ≤ 25 s). Gemini also takes audio, so it's the backup if Sarvam fails.
- **Every AI call**: 8 s timeout, a fallback, and saved good responses so a dead Wi-Fi doesn't kill the demo.
- **Data**: Open-Meteo rain (free, no key); stormwater-drain vulnerable points with coordinates (2020 list, https://citizenmatters.in/wp-content/uploads/2020/06/SWD-Vul-lat-long-details-18.5.2020-1.pdf); a few demo incidents placed around the venue so the geofence passes on stage.
- **Frontend**: Vite + React + TypeScript, Leaflet + OSM. Mobile-first for resident and worker; desktop for the officer. Camera via `getUserMedia` / `capture="environment"`; shrink photos to about 1024 px on the phone before upload.
- **Live updates**: poll `GET /api/state` every 3 s.
- **Phones**: camera and GPS need HTTPS → `cloudflared tunnel --url http://localhost:8000`. Keep a phone hotspot ready.

## Who does what (separate folders, so no merge conflicts)

| | Tanish (+ Claude Code, + Codex) | Sachit (+ Claude Code) |
|---|---|---|
| Folder | `backend/`, `model/` | `frontend/`, `deck/` |
| 9:45-10:30 | FastAPI skeleton, SQLite, seed data, `/api/state`; install `cloudflared` and test the tunnel on a phone | Vite app, role switcher (Resident / Officer / Worker / Review), mock API in `frontend/src/mock.ts` following the contract below |
| 10:30-12:30 | `/reports` (YOLO → Gemini → 50 m merge); **proof check pipeline** with every layer | Resident: live camera + GPS report, my reports, confirm fix. Worker: job feed, accept, live before/after capture, check result with reasons, payout |
| **12:30 checkpoint** | report → plan works end to end on the real backend | Frontend switched from mocks to the real API over the tunnel |
| 13:00-15:30 | Plan endpoint wired to Codex's optimiser + flood data + forecast; review queue; public record; voice (P2) | Officer: Leaflet map, priority list, budget slider, **optimised vs simple sort side by side**, publish, review queue. Public record page |
| 13:00-15:30 (parallel) | Run the checker on a test set of real before/after pairs and fakes; note real pass/fail counts for the slide | Rewrite the deck (below), make the QR code |
| **15:30 freeze** | Bug fixes only. Two full rehearsals on phones. Record a backup demo video | Same |
| 16:30-end | Submit code, README with every AI tool disclosed | Submit deck + video |

**Codex jobs** (Tanish starts each with `codex exec`, each in its own file with tests; Claude reviews):
1. `backend/app/planner.py`: priority score + OR-Tools 0/1 knapsack in ₹50 units, plus a greedy "sort by score" baseline for the side-by-side; fall back to a pure-Python DP if Windows blocks OR-Tools.
2. `backend/app/proof_checks.py`: geofence (haversine), `imagehash` reuse check against all stored photos, ORB same-scene score. Pure functions + tests with sample images.
3. `backend/app/context_data.py`: Open-Meteo 24 h rain for Bengaluru (30 min cache, offline fallback) + the 2020 flood-point list as `backend/data/flood_points.json`.
4. `backend/app/voice.py`: Sarvam speech-to-text-translate (`kn-IN` → English) with a Gemini audio fallback.

**Rules**
- Commit and push small and often to `main`. Only touch your own folder. A change to the contract below goes in its own commit to this file, and you tell the other person.
- Never commit `.env`. Keys `GEMINI_API_KEY`, `SARVAM_API_KEY` go in `backend/.env` on Tanish's laptop only.
- If behind at 13:00, cut in this order: voice → public record page → resident confirmation → review queue UI (keep the "unsure" status).

## Deck changes (Sachit)
- Open with "reliable" (the theme word) and two sourced numbers: 5,445 black spots (June 2026), tickets closed with nothing fixed (Sahaaya).
- Innovation slide = **checked proof, then payment**, not "photo proof".
- Competitor slide: Swachhata, Sahaaya / Sahaaya Plus, NammaKasa, The Ugly Indian. Our line on NammaKasa: "They show people will report. We add a paid worker, checked proof, and payment only after the check."
- Show a live number: checks passed and failed with reasons, and optimised plan vs simple sort.
- BBMP → GBA everywhere. Manholes → barricade and report.
- Business model slide: CSR sponsor adopts 3 wards first; ₹450 per job (₹390 worker, ₹60 platform, gig welfare fee under Karnataka's 2025 Act from the ₹60).
- **AI disclosure slide:** Gemini Flash (photo checks), Sarvam (Kannada speech), YOLO11s (Ultralytics, AGPL) fine-tuned the night before with organiser permission on 3 CC BY 4.0 Roboflow datasets; Claude Code and Codex (coding assistants). **Not AI:** GPS geofence, image hashing, ORB matching, OR-Tools planner, Open-Meteo.
- Data pitch: no public Bengaluru dataset exists; every checked fix becomes a labelled local before/after pair.

## API contract (v1)

All JSON. Base `/api`. Money in rupees (integers). Coordinates WGS84. Times ISO 8601.
Incident types: `garbage | drain | pothole | debris | other`.
Incident status: `open → planned → posted → accepted → before_taken → checking → paid`, plus `review` (unsure, waiting for a human), `rejected` (proof failed; worker can retry), `redo` (resident said still dirty).

### `GET /api/state`
```json
{
  "ward": {"name": "Ward (GBA, demo)", "budget": 3000, "center": [12.9237, 77.4987]},
  "forecast": {"rain_mm_24h": 42, "source": "open-meteo"},
  "incidents": [{
    "id": "i_1", "type": "drain", "title": "Blocked drain inlet", "address": "...",
    "lat": 12.92, "lng": 77.50, "status": "open",
    "reports": 3, "age_days": 2, "severity": 0.8,
    "near_school": true, "flood_spot": true, "rain_risk": true, "zero_report": false,
    "fairness_weight": 1.0, "priority": 87, "price": 600,
    "why": ["Past flood spot (2020 list)", "42 mm rain forecast", "School within 200 m"],
    "photo": "/uploads/r_1.jpg", "job_id": null
  }],
  "jobs": [{
    "id": "j_1", "incident_id": "i_1", "price": 600, "status": "posted", "worker_id": null,
    "before_photo": null, "after_photo": null, "check": null, "payout": null
  }],
  "plan": {
    "budget": 3000,
    "optimised": {"selected": ["i_1", "i_3"], "cost": 2900, "priority": 540},
    "simple_sort": {"selected": ["i_2"], "cost": 1800, "priority": 310}
  },
  "review_queue": ["j_4"],
  "record": [{"job_id": "j_2", "result": "rejected", "reason": "Photo reused (hash distance 2)", "at": "..."}]
}
```

### `POST /api/reports` (multipart)
`photo` (file), `lat`, `lng`, optional `note`, `audio`, `reporter_id`.
```json
{
  "report_id": "r_17", "incident_id": "i_3", "merged": true,
  "ai": {
    "type": "garbage", "severity": 0.7, "confidence": 0.87, "source": "yolo+gemini",
    "detections": [{"cls": "garbage", "conf": 0.87, "box": [0.1, 0.2, 0.6, 0.9]}],
    "summary": "Mixed waste pile on footpath, about 1 auto-tipper load",
    "transcript_en": null
  }
}
```
Boxes are normalised `[x1, y1, x2, y2]`.

### `POST /api/plan` `{"budget": 3000}` → the `plan` object; selected incidents become `planned`.
### `POST /api/plan/publish` → `{"jobs": [...]}`
### `POST /api/jobs/{id}/accept` `{"worker_id": "w_ravi"}` → job
### `POST /api/jobs/{id}/before` (multipart `photo`, `lat`, `lng`) → `{"ok": true, "checks": [...]}`
### `POST /api/jobs/{id}/after` (multipart `photo`, `lat`, `lng`)
```json
{
  "result": "paid",
  "checks": [
    {"layer": "geofence", "ok": true, "detail": "18 m from the job"},
    {"layer": "reuse", "ok": true, "detail": "No match among 42 stored photos"},
    {"layer": "same_scene", "ok": true, "detail": "ORB match 0.61"},
    {"layer": "clean", "ok": true, "detail": "Garbage boxes: before 4, after 0"},
    {"layer": "ai_judgement", "ok": true, "detail": "Same place, fixed (0.91)"}
  ],
  "payout": {"amount": 450, "upi_ref": "DEMO-UPI-4821"}
}
```
`result` is `paid | review | rejected`; `payout` is null unless `paid`. Layers that didn't run are listed with `"ok": null, "detail": "Skipped: earlier check failed"`.

### `POST /api/review/{job_id}` `{"approve": true}` → job
### `POST /api/incidents/{id}/confirm` `{"clean": true}` → incident (false → `redo`)
### `POST /api/voice` (multipart `audio`) → `{"text_en": "...", "lang": "kn-IN"}` (P2)
### `POST /api/demo/reset` → restores the seed data

## 3-minute demo
1. **Problem (20 s):** closed tickets, black spots back, drains flood. "Reliable" is the word.
2. **Report (30 s):** a judge scans the QR code and photographs the litter → AI reads it → pin on the officer map.
3. **Plan (30 s):** budget → optimised vs simple sort; a pre-rain drain job with zero complaints.
4. **Fix (40 s):** the worker takes before and after at the venue → all layers green → payout.
5. **Fakes (40 s):** reused photo, wrong place, still dirty → each rejected with its reason, no money moves.
6. **Close (20 s):** resident confirms; public record; CSR pilot in 3 wards; every checked fix is Bengaluru training data.
