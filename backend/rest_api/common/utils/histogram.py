import math
from collections.abc import Sequence

N_BINS_MAX = 50


def calc_n_bins(length: int, n_bins_max: int = N_BINS_MAX) -> int:
    """Number of bins depending on number of values."""
    return min(max(1, math.ceil(length ** (1 / 1.75))), n_bins_max) if length > 0 else 1


def build_stack_histogram(values_by_group: dict[str, Sequence[float]], n_decimals: int = 1) -> dict:
    """
    Stacked histogram with common bins for all groups.

    Returns:
        {"mean", "std", "bins": [bin centers], "series": [{"name": group, "counts": [...]}, ...]} biggest groups first
    """
    n_values = sum(len(v) for v in values_by_group.values())
    if n_values == 0:
        return {"mean": 0, "std": 0, "bins": [], "series": []}
    mean = sum(sum(v) for v in values_by_group.values()) / n_values
    std = math.sqrt(sum(sum((x - mean) ** 2 for x in v) for v in values_by_group.values()) / n_values)
    v_min = min(min(v) for v in values_by_group.values() if v)
    v_max = max(max(v) for v in values_by_group.values() if v)

    n_bins = 1 if std <= 1 / (10**n_decimals) or v_max == v_min else calc_n_bins(n_values)
    width = (v_max - v_min) / n_bins if v_max > v_min else 1.0
    centers = [round(v_min + width * (i + 0.5), n_decimals) for i in range(n_bins)]

    series = []
    for group, group_values in values_by_group.items():
        counts = [0] * n_bins
        for x in group_values:
            counts[min(int((x - v_min) / width), n_bins - 1)] += 1
        if any(counts):
            series.append({"name": group, "counts": counts})
    series.sort(key=lambda s: -sum(s["counts"]))
    return {"mean": round(mean, 3), "std": round(std, 3), "bins": centers, "series": series}
