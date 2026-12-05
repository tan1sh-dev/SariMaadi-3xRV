"""Merge the raw datasets into one 2-class YOLO dataset: 0 = garbage, 1 = pothole."""
import random
import shutil
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent
RAW = HERE / "data" / "raw"
OUT = HERE / "data" / "merged"
NAMES = ["garbage", "pothole"]

# dataset folder -> {source class name (lowercase) or "*": target class id}
# keep_empty: share of images left with no boxes after mapping that we keep as negatives
SOURCES = {
    "garbage": {"map": {"*": 0}, "keep_empty": 1.0},
    "roads_india": {"map": {"d40": 1}, "keep_empty": 0.15},  # only potholes; cracks dropped
    "potholes_closeup": {"map": {"*": 1}, "keep_empty": 1.0},
}

random.seed(0)
shutil.rmtree(OUT, ignore_errors=True)
stats = {}
splits_found = set()

for folder, cfg in SOURCES.items():
    src = RAW / folder
    names = yaml.safe_load(open(src / "data.yaml"))["names"]
    if isinstance(names, dict):
        names = [names[k] for k in sorted(names)]
    print(f"{folder}: source classes = {names}")
    mapping = cfg["map"]
    for split in ["train", "valid", "test"]:
        img_dir = src / split / "images"
        if not img_dir.exists():
            continue
        splits_found.add(split)
        (OUT / split / "images").mkdir(parents=True, exist_ok=True)
        (OUT / split / "labels").mkdir(parents=True, exist_ok=True)
        for img in img_dir.iterdir():
            lbl = src / split / "labels" / (img.stem + ".txt")
            lines = []
            if lbl.exists():
                for line in lbl.read_text().splitlines():
                    p = line.split()
                    if not p:
                        continue
                    name = str(names[int(p[0])]).lower()
                    tgt = mapping.get(name, mapping.get("*"))
                    if tgt is not None:
                        lines.append(" ".join([str(tgt)] + p[1:]))
            if not lines and random.random() > cfg["keep_empty"]:
                continue
            new = f"{folder}_{img.name}"
            shutil.copy(img, OUT / split / "images" / new)
            (OUT / split / "labels" / (Path(new).stem + ".txt")).write_text("\n".join(lines))
            key = (folder, split)
            s = stats.setdefault(key, {"images": 0, "boxes": [0, 0]})
            s["images"] += 1
            for l in lines:
                s["boxes"][int(l.split()[0])] += 1

cfg = {"path": str(OUT), "train": "train/images", "val": "valid/images",
       "names": {i: n for i, n in enumerate(NAMES)}}
if "test" in splits_found:
    cfg["test"] = "test/images"
yaml.safe_dump(cfg, open(OUT / "data.yaml", "w"))

for (folder, split), s in sorted(stats.items()):
    print(f"{folder:12s} {split:5s} images={s['images']:5d} garbage_boxes={s['boxes'][0]:5d} pothole_boxes={s['boxes'][1]:5d}")
print("wrote", OUT / "data.yaml")
