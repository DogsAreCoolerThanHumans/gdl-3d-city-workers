#!/usr/bin/env python3
"""
Safe 1-Command GitHub Publisher for FxckMcp / Gemini Web (DesktopR Owner Account)
Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)

Enforces:
  1. Strict CPU-only (CUDA_VISIBLE_DEVICES=-1)
  2. Full validate_shard.mjs --all + audit_zero_private_data.py before commit
  3. GitHub noreply author & committer identity (zero personal email leaks)
  4. Zero token printing (uses DesktopR's local git/gh credential helper)
  5. Optional immediate live hot-ingest into DesktopR game via pull_github_city_donations_live.py
"""

from __future__ import annotations

import argparse
import os
import pathlib
import subprocess
import sys

os.environ["CUDA_VISIBLE_DEVICES"] = "-1"

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
NODE_CANDIDATES = [
    pathlib.Path.home() / "AppData" / "Local" / "Programs" / "NodeJS" / "node-v26.13.1-win-x64" / "node.exe",
    pathlib.Path("node"),
]
PULLER_SCRIPT = pathlib.Path(os.getenv("GDL_PULLER_SCRIPT", "")).expanduser() if os.getenv("GDL_PULLER_SCRIPT") else (
    pathlib.Path.home() / "Documents" / "Le-IA" / "Guadalajara-3D-Game-Codex" / "worktree-v86-integration" / "scripts" / "pull_github_city_donations_live.py"
)

NOREPLY_NAME = "gdl-3d-city-worker"
NOREPLY_EMAIL = "100000000+gdl-3d-city-worker@users.noreply.github.com"


def _find_node() -> str:
    for c in NODE_CANDIDATES:
        if c.is_absolute() and c.exists():
            return str(c)
    return "node"


def _clean_env() -> dict[str, str]:
    env = os.environ.copy()
    env["CUDA_VISIBLE_DEVICES"] = "-1"
    env["GIT_AUTHOR_NAME"] = NOREPLY_NAME
    env["GIT_AUTHOR_EMAIL"] = NOREPLY_EMAIL
    env["GIT_COMMITTER_NAME"] = NOREPLY_NAME
    env["GIT_COMMITTER_EMAIL"] = NOREPLY_EMAIL
    return env


def _run(cmd: list[str], cwd: pathlib.Path = REPO_ROOT, check: bool = True) -> subprocess.CompletedProcess[str]:
    kwargs: dict = {
        "cwd": str(cwd),
        "env": _clean_env(),
        "capture_output": True,
        "text": True,
        "encoding": "utf-8",
        "errors": "replace",
    }
    if os.name == "nt":
        kwargs["creationflags"] = 0x08000000  # CREATE_NO_WINDOW
    res = subprocess.run(cmd, **kwargs)
    if res.stdout.strip():
        print(res.stdout.strip())
    if res.returncode != 0:
        if res.stderr.strip():
            print(res.stderr.strip(), file=sys.stderr)
        if check:
            raise RuntimeError(f"Command failed ({res.returncode}): {' '.join(cmd)}")
    return res


def main() -> int:
    parser = argparse.ArgumentParser(description="Safe FxckMcp/DesktopR publisher for gdl-3d-city-workers")
    parser.add_argument("-m", "--message", required=True, help="Git commit message")
    parser.add_argument("--branch", default="main", help="Target branch (default: main)")
    parser.add_argument("--pull-live", action="store_true", help="Also run pull_github_city_donations_live.py --once after push")
    parser.add_argument("--dry-run", action="store_true", help="Validate only; do not commit or push")
    args = parser.parse_args()

    node = _find_node()
    print("[1/5] Validating glTF 2.0 shards & manifests...")
    _run([node, "scripts/validate_shard.mjs", "--all"])

    print("[2/5] Running Zero-Private-Data & security audit (working tree)...")
    _run([sys.executable, "scripts/audit_zero_private_data.py", "--skip-git"])

    if args.dry_run:
        print("[DRY-RUN] All validations passed. No commit or push performed.")
        return 0

    print("[3/5] Staging changes & committing with noreply identity...")
    _run(["git", "config", "user.name", NOREPLY_NAME])
    _run(["git", "config", "user.email", NOREPLY_EMAIL])
    _run(["git", "add", "-A"])

    status = _run(["git", "status", "--porcelain"], check=False)
    if status.stdout.strip():
        _run(["git", "commit", "-m", args.message])
    else:
        print("[INFO] Working tree clean; checking if unpushed commits exist.")

    print("[4/5] Running full Zero-Private-Data audit including git history...")
    _run([sys.executable, "scripts/audit_zero_private_data.py"])

    print(f"[5/5] Pushing origin {args.branch} (DesktopR keyring, zero token output)...")
    _run(["git", "push", "origin", args.branch])

    if args.pull_live and PULLER_SCRIPT.is_file():
        print("[POST] Hot-ingesting donated shards into local game...")
        _run([sys.executable, str(PULLER_SCRIPT), "--once"], cwd=PULLER_SCRIPT.parent.parent, check=False)

    print("[PASS] Published safely to GitHub under noreply identity!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
