"""Extract the Bengaluru SWD vulnerable points (2020-21 list) from the city's PDF into flood_points.json.

Usage: python extract_flood_points.py path/to/SWD-Vul-lat-long-details-18.5.2020-1.pdf
"""
import json
import re
import sys
from pathlib import Path

import pdfplumber

URL = "https://citizenmatters.in/wp-content/uploads/2020/06/SWD-Vul-lat-long-details-18.5.2020-1.pdf"
ROW = re.compile(r"^\d+\s+(.+?)\s+(1[23]\.\d+)\s+(77\.\d+)\s+(\d+)")


def main(pdf_path: str) -> None:
    points, zone, level = [], None, None
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            for line in (page.extract_text() or "").splitlines():
                s = line.strip()
                if s.upper().endswith("ZONE") and len(s) < 40:
                    zone = s.title()
                elif "Severely" in s:
                    level = "severe"
                elif "Moderately" in s:
                    level = "moderate"
                elif m := ROW.match(s):
                    lat, lng = float(m[2]), float(m[3])
                    if 12.7 <= lat <= 13.3 and 77.3 <= lng <= 77.9:
                        points.append({"name": m[1], "zone": zone, "level": level, "lat": lat, "lng": lng,
                                       "buffer_m": int(m[4])})
    out = {"source": URL, "note": "BBMP SWD vulnerable locations, list for 2020-21 (18 May 2020)", "points": points}
    Path(__file__).with_name("flood_points.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(len(points), "points")


if __name__ == "__main__":
    main(sys.argv[1])
