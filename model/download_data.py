"""Download the public Roboflow Universe datasets used to train the SariMaadi detector.

Needs a free Roboflow account: put ROBOFLOW_API_KEY=... in model/.env first.
"""
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from roboflow import Roboflow

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env")
key = os.getenv("ROBOFLOW_API_KEY")
if not key:
    sys.exit("Missing ROBOFLOW_API_KEY in model/.env")

# name: (workspace, project, version)  -- all CC BY 4.0
DATASETS = {
    # ~1.9k photos of garbage piles on streets, class "garbage"
    "garbage": ("garbage-detection-zgdc2", "garbage-detection-pbcjq", 1),
    # RDD2022 India road-damage images (7.7k), D40 = pothole
    "roads_india": ("rd22-ja-usa-india", "india-rhkfu", 2),
    # 871 close-up, phone-style pothole photos (closer to what citizens send)
    "potholes_closeup": ("varun-kumar-nreqo", "pothole-07adq", 1),
}

rf = Roboflow(api_key=key)
for name, (ws, proj, ver) in DATASETS.items():
    dest = HERE / "data" / "raw" / name
    if (dest / "data.yaml").exists():
        print(f"[skip] {name} already downloaded")
        continue
    print(f"[get] {name}: {ws}/{proj} v{ver}")
    rf.workspace(ws).project(proj).version(ver).download("yolov8", location=str(dest))
print("done")
