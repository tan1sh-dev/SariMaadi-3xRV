"""Fine-tune YOLO11s on the merged garbage + pothole dataset (local NVIDIA GPU).

Usage:  python train.py           full run (saves best_v2.pt + metrics_v2.txt)
        python train.py --smoke   1-epoch check that everything works
"""
import shutil
import sys
from pathlib import Path

from ultralytics import YOLO

HERE = Path(__file__).resolve().parent
DATA = HERE / "data" / "merged" / "data.yaml"


def main():
    smoke = "--smoke" in sys.argv
    model = YOLO("yolo11s.pt")
    model.train(
        data=str(DATA),
        epochs=1 if smoke else 80,
        patience=15,
        imgsz=640,
        batch=16,
        device=0,
        workers=4,
        project=str(HERE / "runs"),
        name="smoke" if smoke else "sarimaadi_v2",
        exist_ok=True,
        plots=True,
    )
    if smoke:
        return

    best = HERE / "runs" / "sarimaadi_v2" / "weights" / "best.pt"
    shutil.copy(best, HERE / "best_v2.pt")
    m = YOLO(str(best)).val(data=str(DATA), split="val", device=0)
    report = (
        f"mAP50 (all): {m.box.map50:.3f}\n"
        f"mAP50-95 (all): {m.box.map:.3f}\n"
        f"per-class mAP50-95: garbage={m.box.maps[0]:.3f} pothole={m.box.maps[1]:.3f}\n"
    )
    (HERE / "metrics_v2.txt").write_text(report)
    print(report)
    print("Saved model to", HERE / "best_v2.pt")


if __name__ == "__main__":  # required on Windows for dataloader workers
    main()
