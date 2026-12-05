"""Demo seed: incidents around RV University. Two drain jobs sit on real points from the 2020 flood list."""
from . import db

VENUE = (12.9237, 77.4987)  # RV University, Mysore Road
BUDGET = 3000

# id, type, title, address, lat, lng, reports, age, severity, price, near_school, flood_spot, fairness, summary
INCIDENTS = [
    ("z1", "drain", "Drain inlet at a past flood spot", "Pattanagere Main Road, beside RV College",
     12.923679, 77.504071, 0, 0, 0.6, 500, False, True, 1.0, "Preventive desilting · 2 inlets (surface only)"),
    ("g1", "garbage", "Garbage black spot", "Near Dubasipalya Tank", 12.9262, 77.4962, 23, 9, 0.9, 450, False, False, 1.0,
     "~300 kg mixed waste · 1 auto-tipper load"),
    ("d2", "drain", "Silt-choked roadside drain", "Vijayashri Layout", 12.913417, 77.490779, 8, 4, 0.7, 700, False, True,
     1.0, "12 m of roadside drain"),
    ("g2", "garbage", "Overflowing community bin", "RV Nagar, 3rd Cross", 12.9201, 77.5011, 11, 3, 0.6, 300, False,
     False, 1.0, "~100 kg mixed waste"),
    ("g3", "debris", "Construction debris dump", "Mysore Road service lane", 12.9285, 77.5068, 18, 12, 0.95, 1800, True,
     False, 1.0, "2 tonnes next to a school · tractor required"),
    ("g4", "garbage", "Garbage pile near bus stop", "Kengeri Satellite Town bus stop", 12.9168, 77.4855, 3, 2, 0.7, 350,
     False, False, 1.3, "~150 kg · under-reported area"),
    ("p1", "pothole", "Pothole cluster", "RV College Road junction", 12.9229, 77.4979, 5, 5, 0.7, 800, False, False, 1.0,
     "3 potholes · cold-mix patch"),
]


def seed() -> None:
    db.wipe()
    for (i, t, title, addr, lat, lng, rep, age, sev, price, school, flood, fw, summary) in INCIDENTS:
        db.put("incidents", {
            "id": f"i_{i}", "type": t, "title": title, "address": addr, "lat": lat, "lng": lng, "status": "open",
            "reports": rep, "age_days": age, "severity": sev, "price": price, "near_school": school,
            "flood_spot": flood, "zero_report": rep == 0, "fairness_weight": fw, "summary": summary,
            "photo": None, "job_id": None, "confirmed": None, "seed": True})
    db.put("meta", {"id": "plan", "budget": BUDGET, "optimised": None, "simple_sort": None})
