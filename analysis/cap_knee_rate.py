"""Adjust only selected slow-down windows against the K1 Rev.1 knee speed limit."""

import argparse
import json
from pathlib import Path

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, minimize


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("reference", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    with np.load(args.reference, allow_pickle=False) as reference:
        names = reference["source_joint_names"].tolist()
        fps = float(reference["fps"].item())
    csv = np.loadtxt(args.csv, delimiter=",")
    column = 7 + names.index("left_knee_joint")
    raw = csv[:, column].copy()
    adjusted = raw.copy()
    speed_limit = 11.519
    rate = np.abs(np.gradient(raw) * fps)
    bad = np.flatnonzero(rate > speed_limit)
    groups = np.split(bad, np.flatnonzero(np.diff(bad) > 16) + 1) if len(bad) else []
    windows = []
    for group in groups:
        start = max(0, int(group[0]) - 8)
        stop = min(len(raw), int(group[-1]) + 9)
        target = raw[start:stop]
        eye = np.eye(len(target))
        derivative = np.gradient(eye, axis=0) * fps
        smooth = np.diff(eye, n=2, axis=0)
        cost_matrix = eye + 2 * smooth.T @ smooth
        lo = np.full(len(target), raw.min())
        hi = np.full(len(target), raw.max())
        fixed = [0, 1, len(target) - 2, len(target) - 1]
        lo[fixed] = hi[fixed] = target[fixed]

        def cost(candidate):
            delta = candidate - target
            return 0.5 * float(delta @ cost_matrix @ delta), cost_matrix @ delta

        fit = minimize(cost, target, jac=True, method="SLSQP", bounds=Bounds(lo, hi),
                       constraints=[LinearConstraint(derivative, -11.42, 11.42)],
                       options={"ftol": 1e-10, "maxiter": 150})
        if not fit.success:
            raise RuntimeError(f"Knee speed correction failed in frames {start}–{stop}: {fit.message}")
        adjusted[start:stop] = fit.x
        windows.append([start, stop])
    corrected_peak = float(np.abs(np.gradient(adjusted) * fps).max())
    if corrected_peak > speed_limit:
        raise RuntimeError(f"Knee speed remains above limit: {corrected_peak:.4f} rad/s")
    csv[:, column] = adjusted
    np.savetxt(args.output, csv, delimiter=",", fmt="%.9f")
    print(json.dumps({
        "input_csv": args.csv.name,
        "joint": "left_knee_joint",
        "limit_rad_s": speed_limit,
        "before_peak_rad_s": float(rate.max()),
        "after_peak_rad_s": corrected_peak,
        "max_change_deg": float(np.rad2deg(np.abs(adjusted - raw).max())),
        "affected_windows_stop_exclusive": windows,
    }, indent=2))


if __name__ == "__main__":
    main()
