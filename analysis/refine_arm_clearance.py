"""Reduce the Cherish Rev.1 reference's hand penetration in the MuJoCo model."""

import argparse
import json
from pathlib import Path

import mujoco
import numpy as np
from scipy.optimize import least_squares




CLEARANCE_M = .005
ARMS = ("shoulder_pitch", "shoulder_roll", "shoulder_yaw", "elbow", "wrist_roll")


def contacts(model, data, poses):
    result = {}
    for i, qpos in enumerate(poses):
        data.qpos[:] = qpos
        mujoco.mj_fwdPosition(model, data)
        for contact in data.contact[:data.ncon]:
            if min(contact.geom) <= 0 or contact.dist >= -.0005:
                continue
            result.setdefault(i, []).append((int(contact.geom[0]), int(contact.geom[1]), float(contact.dist)))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    parser.add_argument("input_npz", type=Path)
    parser.add_argument("input_csv", type=Path)
    parser.add_argument("output_csv", type=Path)
    args = parser.parse_args()
    model = mujoco.MjModel.from_xml_path(str(args.model))
    data = mujoco.MjData(model)
    with np.load(args.input_npz, allow_pickle=False) as archive:
        names = archive["source_joint_names"].tolist()
        # Original static_motion loader, with the separate floor audit omitted.
        pelvis = archive["body_names"].tolist().index("pelvis")
        joint_ids = [model.joint(name).id for name in archive["joint_names"]]
        poses = np.tile(model.qpos0, (len(archive["joint_pos"]), 1))
        poses[:, :3] = archive["body_pos_w"][:, pelvis]
        poses[:, 3:7] = archive["body_quat_w"][:, pelvis]  # pre-conversion wxyz
        poses[:, model.jnt_qposadr[joint_ids]] = archive["joint_pos"]
    canonical = np.loadtxt(args.input_csv, delimiter=",")
    csv_indices = [7 + names.index(f"{side}_{joint}_joint") for side in ("left", "right") for joint in ARMS]
    arm_joints = [model.joint(names[column - 7]).id for column in csv_indices]
    q_indices = model.jnt_qposadr[arm_joints]
    np.testing.assert_allclose(canonical[:, csv_indices], poses[:, q_indices], atol=1e-6)

    before = contacts(model, data, poses)
    hands = {model.geom(f"{side}_wrist_roll_rubber_hand_collision_0").id for side in ("left", "right")}
    stationary_body_parts = ("torso", "head", "hip_pitch", "hip_yaw", "knee")
    active = sorted({
        tuple(sorted((hand, other))) for hand in hands for other in range(1, model.ngeom)
        if other != hand and model.geom_contype[other] and (
            other in hands or any(part in model.geom(other).name for part in stationary_body_parts)
        )
    })
    bounds = model.jnt_range[arm_joints]
    limits = np.deg2rad(np.tile([25, 28, 25, 26, 25], 2))
    output = poses.copy()
    previous = np.zeros(len(q_indices))
    for i, pose in enumerate(poses):
        data.qpos[:] = pose
        mujoco.mj_fwdPosition(model, data)
        nearby = [pair for pair in active if mujoco.mj_geomDistance(model, data, *pair, .13, None) < .11]
        if not nearby and np.max(np.abs(previous)) < 1e-4:
            continue
        low = np.maximum(-limits, bounds[:, 0] - pose[q_indices])
        high = np.minimum(limits, bounds[:, 1] - pose[q_indices])

        def residual(delta):
            data.qpos[:] = pose
            data.qpos[q_indices] += delta
            mujoco.mj_fwdPosition(model, data)
            clearances = [mujoco.mj_geomDistance(model, data, *pair, .08, None) for pair in nearby]
            penalty = np.maximum(0, CLEARANCE_M - np.asarray(clearances))
            return np.r_[.022 * delta, .023 * (delta - previous), 6.0 * penalty]

        fit = least_squares(residual, np.clip(previous, low + 1e-8, high - 1e-8),
                            bounds=(low, high), jac="3-point", ftol=5e-5, xtol=5e-5, max_nfev=35)
        if np.any(fit.fun[2 * len(q_indices):] > 6 * CLEARANCE_M):
            retry = least_squares(residual, np.clip(np.zeros_like(previous), low + 1e-8, high - 1e-8),
                                  bounds=(low, high), jac="3-point", ftol=5e-5, xtol=5e-5, max_nfev=55)
            if retry.cost < fit.cost:
                fit = retry
        previous = fit.x
        output[i, q_indices] += previous

    after = contacts(model, data, output)
    difference = output[:, q_indices] - poses[:, q_indices]
    if after:
        for frame, pairs in after.items():
            print(frame, [(model.geom(a).name, model.geom(b).name, d) for a, b, d in pairs])
        raise ValueError("Hand clearance projection did not pass the local penetration check")
    canonical[:, csv_indices] += difference
    np.savetxt(args.output_csv, canonical, delimiter=",", fmt="%.9f")
    print(json.dumps({
        "method": "MuJoCo geometry check and bounded arm-only least squares",
        "required_clearance_m_for_optimized_pairs": CLEARANCE_M,
        "reported_penetration_threshold_m": .0005,
        "before_penetrating_frames": len(before),
        "after_penetrating_frames": len(after),
        "before_worst_penetration_m": max(-dist for pairs in before.values() for _, _, dist in pairs),
        "largest_arm_correction_deg": float(np.rad2deg(np.abs(difference).max())),
    }, indent=2))


if __name__ == "__main__":
    main()
