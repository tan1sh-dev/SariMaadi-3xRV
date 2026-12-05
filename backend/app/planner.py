"""Priority scoring and the budgeted daily plan (0/1 knapsack vs a simple sort)."""
import math


def score(inc: dict, rain_mm: float) -> tuple[int, list[str]]:
    """Priority 0..100 plus the reasons behind it."""
    why: list[str] = []
    sev = float(inc.get("severity", 0.5))
    reports = int(inc.get("reports", 0))
    age = int(inc.get("age_days", 0))
    s = 30 * sev
    if reports:
        s += 20 * min(1.0, math.log1p(reports) / math.log1p(30))
        why.append(f"{reports} report{'s' if reports > 1 else ''}")
    else:
        why.append("No complaints yet")
    if age:
        s += 10 * min(1.0, age / 10)
        why.append(f"Open {age} day{'s' if age > 1 else ''}")
    if inc.get("near_school"):
        s += 10
        why.append("School within 200 m")
    flood = bool(inc.get("flood_spot"))
    if inc.get("type") == "drain" or flood:
        rain_part = 30 * min(1.0, rain_mm / 40)
        s += rain_part
        if rain_mm >= 5:
            why.append(f"{rain_mm:.0f} mm rain forecast")
    if flood:
        s += 15
        why.append("Past flood spot (2020 list)")
    fw = float(inc.get("fairness_weight", 1.0))
    if fw > 1:
        why.append(f"Fairness weight x{fw:g} (under-reported area)")
    return int(round(max(0.0, min(100.0, s * fw)))), why


def _units(items: list[dict], unit: int) -> list[int]:
    return [max(1, math.ceil(int(i["price"]) / unit)) for i in items]


def _result(items, chosen, solver):
    sel = [it for it, c in zip(items, chosen) if c]
    return {"selected": [i["id"] for i in sel], "cost": sum(int(i["price"]) for i in sel),
            "priority": sum(int(i["priority"]) for i in sel), "solver": solver}


def _dp(values: list[int], weights: list[int], cap: int) -> list[bool]:
    n = len(values)
    best = [[0] * (cap + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        w, v = weights[i - 1], values[i - 1]
        row, prev = best[i], best[i - 1]
        for c in range(cap + 1):
            row[c] = prev[c]
            if w <= c and prev[c - w] + v > row[c]:
                row[c] = prev[c - w] + v
    chosen, c = [False] * n, cap
    for i in range(n, 0, -1):
        if best[i][c] != best[i - 1][c]:
            chosen[i - 1] = True
            c -= weights[i - 1]
    return chosen


def plan(items: list[dict], budget: int, unit: int = 50) -> dict:
    """0/1 knapsack: maximise total priority within the budget (OR-Tools, DP fallback)."""
    if not items:
        return {"selected": [], "cost": 0, "priority": 0, "solver": "none"}
    weights, values, cap = _units(items, unit), [int(i["priority"]) for i in items], budget // unit
    try:
        from ortools.algorithms.python import knapsack_solver as ks
        s = ks.KnapsackSolver(ks.SolverType.KNAPSACK_MULTIDIMENSION_BRANCH_AND_BOUND_SOLVER, "plan")
        s.init(values, [weights], [cap])
        s.solve()
        return _result(items, [s.best_solution_contains(i) for i in range(len(items))], "ortools")
    except Exception:
        return _result(items, _dp(values, weights, cap), "dp")


def simple_sort(items: list[dict], budget: int) -> dict:
    """Baseline: highest priority first, take each job if it still fits."""
    left, chosen_ids = budget, set()
    for it in sorted(items, key=lambda i: -int(i["priority"])):
        if int(it["price"]) <= left:
            chosen_ids.add(it["id"])
            left -= int(it["price"])
    return _result(items, [i["id"] in chosen_ids for i in items], "simple_sort")
