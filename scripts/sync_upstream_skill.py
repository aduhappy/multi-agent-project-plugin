#!/usr/bin/env python3
"""Sync upstream multi-agent-project skill files into skills/multi-agent-project/.

Copies real files (never symlinks or .git metadata) so the Mira plugin bundle
passes plugin check / pack cleanly and stays decoupled from the upstream repo layout.
"""
from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

KEEP_ITEMS = (
    "SKILL.md",
    "assets",
    "references",
    "LICENSE-MIT",
    "LICENSE-CC-BY-SA-4.0",
)

IGNORE_NAMES = {
    ".git",
    ".github",
    "__pycache__",
    ".pytest_cache",
    ".DS_Store",
    "Thumbs.db",
}


def ignore_filter(_src: str, names: list[str]) -> set[str]:
    return {n for n in names if n in IGNORE_NAMES or n.endswith(".pyc")}


def sync_skill(source: Path, dest: Path) -> int:
    if not (source / "SKILL.md").is_file():
        print(f"ERROR: SKILL.md not found under {source}", file=sys.stderr)
        return 1

    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True, exist_ok=True)

    copied_files = 0
    for item in KEEP_ITEMS:
        src_path = source / item
        dst_path = dest / item
        if not src_path.exists():
            continue
        if src_path.is_dir():
            shutil.copytree(src_path, dst_path, symlinks=False, ignore=ignore_filter)
            copied_files += sum(1 for p in dst_path.rglob("*") if p.is_file())
        else:
            shutil.copy2(src_path, dst_path)
            copied_files += 1

    # Verify zero symlinks exist in dest
    symlinks = [p for p in dest.rglob("*") if p.is_symlink()]
    if symlinks:
        print(f"ERROR: symlinks detected in {dest}: {symlinks}", file=sys.stderr)
        return 1

    print(f"Synced {copied_files} files from {source} -> {dest}")
    return 0


def main() -> int:
    repo_root = Path(__file__).resolve().parent.parent
    default_src = Path.home() / ".mirasim" / "skills" / "multi-agent-project"
    parser = argparse.ArgumentParser(description="Sync upstream multi-agent-project skill into plugin bundle.")
    parser.add_argument("--source", type=Path, default=default_src, help="Path to upstream multi-agent-project repo")
    parser.add_argument(
        "--dest",
        type=Path,
        default=repo_root / "skills" / "multi-agent-project",
        help="Destination folder inside plugin repo",
    )
    args = parser.parse_args()
    return sync_skill(args.source.resolve(), args.dest.resolve())


if __name__ == "__main__":
    raise SystemExit(main())
