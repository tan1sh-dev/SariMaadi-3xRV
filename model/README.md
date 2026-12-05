# SariMaadi detector (garbage + pothole)

A YOLO11s object detector fine-tuned for two classes: `0 garbage`, `1 pothole`.
The app uses it as a fast first pass on citizen photos. Other issue types (drains, trees, leaks and so on) and the before/after verdict are handled by Gemini.

## Disclosure

- **Trained the night before the hackathon (4 Dec 2026), with the organiser's permission**, on a local RTX 4060 laptop GPU.
- Base model: [Ultralytics YOLO11s](https://github.com/ultralytics/ultralytics) (AGPL-3.0), pretrained on COCO.
- AI coding assistant used to write the training scripts: Claude Code.

## Data (all from Roboflow Universe, CC BY 4.0)

| Folder | Source | Used for |
|---|---|---|
| `garbage` | [garbage-detection-zgdc2 / garbage-detection-pbcjq v1](https://universe.roboflow.com/garbage-detection-zgdc2/garbage-detection-pbcjq): about 1.9k street garbage photos | garbage |
| `roads_india` | [rd22-ja-usa-india / india-rhkfu v2](https://universe.roboflow.com/rd22-ja-usa-india/india-rhkfu): RDD2022 India dashcam photos | pothole (class D40 only; cracks dropped) |
| `potholes_closeup` | [varun-kumar-nreqo / pothole-07adq v1](https://universe.roboflow.com/varun-kumar-nreqo/pothole-07adq): 871 close-up phone photos | pothole |

No public Bengaluru dataset exists for these issues. Every fix verified through SariMaadi becomes labelled local data for the next version.

## Results (validation set, 1,363 images)

| | mAP50 | mAP50-95 |
|---|---|---|
| All | 0.68 | 0.38 |
| Garbage | 0.80 | 0.51 |
| Pothole | 0.56 | 0.26 |
| Pothole, close-up phone photos only | 0.86 | |

v2 trained for 80 epochs (1.04 h). v1 (50 epochs, no close-up set) scored 0.04 on close-up potholes, which is why the close-up set was added.

## Reproduce

```
pip install ultralytics roboflow python-dotenv
# put ROBOFLOW_API_KEY=... in model/.env
python download_data.py   # fetch the three datasets
python prepare_data.py    # merge into data/merged (2 classes)
python train.py           # fine-tune, writes best_v2.pt + metrics_v2.txt
python predict.py <photo_or_folder> [--conf 0.35]
```
