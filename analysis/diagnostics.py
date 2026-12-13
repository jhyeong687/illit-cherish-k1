"""Regenerate the two figures from the published per-trial measurements.

Only --extract requires MuJoCo and the original, non-published rollout archives.
The default command only requires NumPy. All trial indices in data start at 0.
"""
from pathlib import Path
import argparse
import json

import numpy as np


SAMPLES = Path(__file__).with_name("measurements.npz")
HZ = 50
KICK = np.arange(650, 681)  # reference frame numbers, 13.00 through 13.60 s


def extract(evaluation, reference, scene):
    import mujoco as mj

    with np.load(evaluation, allow_pickle=False) as record:
        z = dict(record)
    with np.load(reference, allow_pickle=False) as reference_data:
        ref = dict(reference_data)
    assert z["fps"].item() == ref["fps"].item() == HZ
    assert ref["quaternion_order"].item() == "xyzw"
    done = z["termination"] | z["truncation"]
    assert done.shape == (748, 32)
    completed = ~done.any(axis=0)
    failed, = np.flatnonzero(~completed)
    stop = np.flatnonzero(done[:, failed])[0]
    assert (failed, stop) == (4, 183) and z["term_end_body_pos"][stop, failed]
    # At 'stop' the pose already belongs to the next episode. Compare valid frames only.
    np.testing.assert_equal(z["reference_frame"][:stop], np.tile(np.arange(1, stop + 1)[:, None], (1, 32)))
    order = [ref["joint_names"].tolist().index(name) for name in z["joint_names"]]
    target = ref["joint_pos"][1:stop+1, order]
    mae = np.abs(z["joint"][:stop] - target[:, None, :]).mean(axis=2)

    model = mj.MjModel.from_xml_path(str(scene))
    data = mj.MjData(model)
    joints = [model.joint(name).id for name in z["joint_names"]]
    addresses = model.jnt_qposadr[joints]
    bodies = ["left_ankle_roll_link", "right_ankle_roll_link"]
    ankle_ids = [model.body(name).id for name in bodies]
    ref_ids = [ref["body_names"].tolist().index(name) for name in bodies]

    def ankles(pos, xyzw, joint):
        data.qpos[:3] = pos
        data.qpos[3:7] = xyzw[[3, 0, 1, 2]]
        data.qpos[addresses] = joint
        mj.mj_kinematics(model, data)
        return data.xpos[ankle_ids].copy()

    ids = np.flatnonzero(completed)
    left_z = np.zeros((len(KICK), len(ids)))
    right_check = []
    for i, t in enumerate(KICK):
        mapped = ankles(ref["body_pos_w"][t, 0], ref["body_quat_w"][t, 0], ref["joint_pos"][t, order])
        np.testing.assert_allclose(mapped, ref["body_pos_w"][t, ref_ids], atol=1e-5, rtol=0)
        for column, trial in enumerate(ids):
            key = (t - 1, trial)
            assert z["reference_frame"][key] == t
            left, right = ankles(z["root"][key], z["quat_xyzw"][key], z["joint"][key])
            left_z[i, column] = left[2]
            right_check.append(np.max(np.abs(right - z["right_ankle"][key])))
    assert max(right_check) < 1e-5
    np.savez_compressed(SAMPLES, completed=completed, pelvis_cm=z["root"][:stop, :, 2] * 100,
                        mae_rad=mae, left_ankle_cm=left_z * 100,
                        target_left_cm=ref["body_pos_w"][KICK, ref_ids[0], 2] * 100,
                        right_ankle_max_coordinate_difference_m=max(right_check))


def summarize(data):
    keep = data["completed"]
    failed, = np.flatnonzero(~keep)
    length = len(data["pelvis_cm"])

    def series(items):
        return np.round(items.astype(float), 6).tolist()

    def pair(matrix):
        return {"complete_median": series(np.median(matrix[:, keep], axis=1)),
                "early": series(matrix[:, failed])}

    heights = data["left_ankle_cm"]
    peaks = heights.max(axis=0)
    target = data["target_left_cm"]
    return {
        "checkpoint": "model_4999.pt", "evaluation_seed": 901, "hz": HZ,
        "completed_ids": np.flatnonzero(keep).tolist(),
        "early_end": {"id": int(failed), "termination": "end_body_pos",
                      "end_seconds": (length + 1) / HZ, "last_valid_seconds": length / HZ,
                      "pelvis_cm": pair(data["pelvis_cm"]), "mae_rad": pair(data["mae_rad"])},
        "kick": {"interval_seconds": [KICK[0].item() / HZ, KICK[-1].item() / HZ],
                 "reference_cm": series(target), "complete_median_cm": series(np.median(heights, axis=1)),
                 "reference_peak_cm": float(target.max()), "reference_peak_time": int(KICK[target.argmax()]) / HZ,
                 "trial_peaks_cm": series(peaks), "median_peak_cm": float(np.median(peaks)),
                 "right_ankle_max_coordinate_difference_m": data["right_ankle_max_coordinate_difference_m"].item()}
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extract", nargs=3, type=Path, metavar=("EVALUATION", "REFERENCE", "SCENE"))
    args = parser.parse_args()
    if args.extract:
        extract(*args.extract)
    with np.load(SAMPLES, allow_pickle=False) as data:
        print(json.dumps(summarize(data), allow_nan=False, separators=(",", ":")))
