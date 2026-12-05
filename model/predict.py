"""Run the trained detector on a photo or a folder of photos.

Usage:  python predict.py path\\to\\photo_or_folder [--conf 0.35]
Saves annotated copies to model\\runs\\predict and prints what it found per photo.
"""
import sys
from pathlib import Path

from ultralytics import YOLO

HERE = Path(__file__).resolve().parent


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = sys.argv[1]
    conf = float(sys.argv[sys.argv.index("--conf") + 1]) if "--conf" in sys.argv else 0.35
    model = YOLO(str(HERE / "best.pt"))
    results = model.predict(src, conf=conf, save=True, project=str(HERE / "runs"),
                            name="predict", exist_ok=True, verbose=False)
    for r in results:
        found = {}
        for c, p in zip(r.boxes.cls.tolist(), r.boxes.conf.tolist()):
            name = model.names[int(c)]
            found.setdefault(name, []).append(round(p, 2))
        print(f"{Path(r.path).name}: {found or 'nothing found'}")
    print("Annotated images saved to", HERE / "runs" / "predict")


if __name__ == "__main__":
    main()
