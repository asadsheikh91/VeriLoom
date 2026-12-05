"""Locate a faster-whisper model that is already on disk, so startup never needs the network."""
from __future__ import annotations

import os
from pathlib import Path


def enable_cuda_dlls() -> None:
    """
    pip's `nvidia-cublas-cu12` / `nvidia-cudnn-cu12` wheels put their DLLs in site-packages/nvidia/<lib>/bin.
    ctranslate2 loads them via the normal DLL search, so on Windows those folders must be on PATH first.
    A no-op when the wheels are not installed.
    """
    import glob
    import site
    import sys

    roots = {p for p in site.getsitepackages() + [site.getusersitepackages()] if p}
    roots.add(os.path.join(sys.prefix, "Lib", "site-packages"))
    for root in roots:
        for bin_dir in glob.glob(os.path.join(root, "nvidia", "*", "bin")):
            if hasattr(os, "add_dll_directory"):
                try:
                    os.add_dll_directory(bin_dir)
                except OSError:
                    pass
            if bin_dir not in os.environ.get("PATH", ""):
                os.environ["PATH"] = bin_dir + os.pathsep + os.environ.get("PATH", "")


def resolve_whisper_model(name: str) -> str:
    """
    `name` may be a directory, or a size such as "small" / "tiny" / "base".
    If a matching snapshot exists in the Hugging Face cache, return its folder; otherwise return `name`
    unchanged and let faster-whisper download it.
    """
    if Path(name).is_dir():
        return name

    hub = Path(os.getenv("HF_HOME", Path.home() / ".cache" / "huggingface")) / "hub"
    repo = hub / f"models--Systran--faster-whisper-{name}" / "snapshots"
    if repo.is_dir():
        for snap in sorted(repo.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
            if (snap / "model.bin").exists():
                return str(snap)
    return name
