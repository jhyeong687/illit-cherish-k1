"""Evaluate one trained K1 policy from the first frame of its original motion."""
from __future__ import annotations

import argparse
import contextlib
from importlib.metadata import version
import json
from pathlib import Path
from collections import defaultdict

import gymnasium as gym
import numpy as np
import torch

from isaaclab.app import add_launcher_args, launch_simulation
from isaaclab_rl.rsl_rl import RslRlVecEnvWrapper
from isaaclab_rl.rsl_rl.utils import create_rsl_rl_runner, handle_deprecated_rsl_rl_cfg
from isaaclab_tasks.utils import resolve_task_config

import cyclo_lab  # noqa: F401


def as_torch(value):
    return value if torch.is_tensor(value) else value.torch


class Recorder(gym.Wrapper):
    def __init__(self, env):
        super().__init__(env)
        self.robot = self.unwrapped.scene["robot"]
        self.force = self.unwrapped.scene["contact_forces"]
        self.terminations = self.unwrapped.termination_manager
        self.reference = self.unwrapped.command_manager.get_term("reference_trajectory")
        self.origin = as_torch(self.unwrapped.scene.env_origins)
        self.right_toe = self.robot.find_bodies("right_ankle_roll_link")[0][0]
        self.right_contact = self.force.find_bodies("right_ankle_roll_link")[0][0]
        self.history = defaultdict(list)

    def step(self, action):
        obs, rew, term, truncated, extras = self.env.step(action)
        body = self.robot.data
        for name, tensor in {
            "termination": term,
            "truncation": truncated,
            "joint": as_torch(body.joint_pos),
            "root": as_torch(body.root_pos_w) - self.origin,
            "quat_xyzw": as_torch(body.root_quat_w),
            "right_ankle": as_torch(body.body_pos_w)[:, self.right_toe] - self.origin,
            "right_normal_force": as_torch(self.force.data.net_forces_w)[:, self.right_contact, 2],
            "reference_frame": self.reference.frame_ids,
            **{f"term_{name}": self.terminations.get_term(name) for name in self.terminations.active_terms},
        }.items():
            self.history[name].append(tensor.detach().cpu().numpy().copy())
        return obs, rew, term, truncated, extras


def initialize_aligned_reference(env):
    """Populate the upstream alignment cache at the reset frame without advancing it."""
    command = env.unwrapped.command_manager.get_term("reference_trajectory")
    advance_reference = command._advance_reference
    command._advance_reference = lambda: command.frame_ids[:0]
    try:
        command._update_command()
    finally:
        command._advance_reference = advance_reference
    if torch.any(command.frame_ids != 0).item():
        raise RuntimeError("Evaluation must begin at reference frame zero")
    initial = env.unwrapped.observation_manager.compute()
    env.unwrapped.obs_buf = initial
    return env.get_observations()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--task", default="Cyclo-BeyondMimic-K1-Rev1-Dance1")
    parser.add_argument("--reference", required=True, type=Path)
    parser.add_argument("--common-reference", required=True, type=Path)
    parser.add_argument("--checkpoint", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--num-envs", type=int, default=32)
    parser.add_argument("--test-seed", type=int, default=901)
    parser.add_argument("--headless", action="store_true", default=True)
    add_launcher_args(parser)
    args = parser.parse_args()
    cfg, agent = resolve_task_config(args.task, "rsl_rl_cfg_entry_point", overrides=["physics=isaacsim_physx"])
    agent = handle_deprecated_rsl_rl_cfg(agent, version("rsl-rl-lib"))
    cfg.scene.num_envs = args.num_envs
    cfg.sim.device = args.device or "cuda:0"
    cfg.seed = args.test_seed
    cfg.episode_length_s = 35.
    cfg.commands.reference_trajectory.trajectory_file = str(args.reference.resolve(strict=True))
    cfg.commands.reference_trajectory.start_from_zero = True
    cfg.commands.reference_trajectory.debug_vis = False
    # Both checkpoints get identical test seeds and initial perturbation distributions.
    cfg.observations.policy.enable_corruption = False
    cfg.events.push_robot = None
    args.require_kit = True

    with np.load(args.common_reference, allow_pickle=False) as data:
        common_names = data["joint_names"].tolist()
        common = data["joint_pos"]
        frames = int(len(common))
        hz = int(data["fps"].item())
        assert (frames, hz) == (749, 50)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with launch_simulation(cfg, args), contextlib.ExitStack() as cleanup, torch.inference_mode():
        base = gym.make(args.task, cfg=cfg)
        cleanup.callback(base.close)
        capture = Recorder(base)
        env = RslRlVecEnvWrapper(capture, clip_actions=agent.clip_actions)
        runner = create_rsl_rl_runner(env, agent)
        runner.load(str(args.checkpoint.resolve(strict=True)))
        policy = runner.get_inference_policy(device=env.unwrapped.device)
        env.reset()
        obs = initialize_aligned_reference(env)
        for _ in range(frames - 1):
            obs, _, done, _ = env.step(policy(obs))
            policy.reset(done)

        data = {key: np.asarray(value) for key, value in capture.history.items()}
        if not all(np.isfinite(value).all() for value in data.values()):
            raise ValueError("Non-finite evaluation telemetry")
        names = capture.robot.joint_names
        order = [common_names.index(name) for name in names]
        failed = data["termination"] | data["truncation"]
        completed = ~failed.any(axis=0)
        alive = ~np.maximum.accumulate(failed, axis=0)
        first_failed = np.argmax(failed, axis=0)
        seconds = np.where(completed, (frames - 1) / hz, (first_failed + 1) / hz)
        errors = np.abs(data["joint"] - common[1:, order][:, None, :]).mean(axis=-1)
        alive_joint_mae = [float(errors[alive[:, j], j].mean()) if alive[:, j].any() else None
                          for j in range(args.num_envs)]
        # These indices correspond to the annotated support-foot interval in the original clip.
        t0, t1 = (round(t * hz) - 1 for t in (13.12, 13.32))
        foot = data["right_ankle"][t0:t1 + 1, :, :2]
        slide = 100 * np.linalg.norm(foot - foot[:1], axis=-1).max(axis=0)
        contacts = (data["right_normal_force"][t0:t1 + 1] > 5.0).mean(axis=0)
        eligible = alive[t1]
        first_failure_count = {
            name[5:]: int(np.count_nonzero(values[first_failed, np.arange(args.num_envs)] & ~completed))
            for name, values in data.items() if name.startswith("term_")
        }
        output = {
            "checkpoint": args.checkpoint.name,
            "reference": args.reference.name,
            "evaluation_seed": args.test_seed,
            "physics": "isaacsim_physx",
            "frames": frames,
            "control_hz": hz,
            "trials": args.num_envs,
            "completed": int(completed.sum()),
            "completed_mask": completed.tolist(),
            "completion_rate": float(completed.mean()),
            "survival_seconds": seconds.tolist(),
            "first_failure_term_count": first_failure_count,
            "joint_mae_alive_rad": alive_joint_mae,
            "kick_window_seconds": [13.12, 13.32],
            "kick_window_alive_count": int(eligible.sum()),
            "right_ankle_kick_excursion_cm": [float(v) if keep else None for v, keep in zip(slide, eligible)],
            "right_stance_contact_fraction": [float(v) if keep else None for v, keep in zip(contacts, eligible)],
        }
        np.savez_compressed(args.output.with_suffix(".npz"), **data, joint_names=np.asarray(names), fps=hz)
        args.output.write_text(json.dumps(output, indent=2) + "\n")
        print(json.dumps(output, indent=2), flush=True)


if __name__ == "__main__":
    main()
