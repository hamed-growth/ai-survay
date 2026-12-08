"""Build the Vite app before Vercel bundles the FastAPI function."""

from __future__ import annotations

import importlib
import os
import subprocess
import sys
from pathlib import Path


def run_npm(*args: str) -> None:
    command = ["npm", *args]
    if os.name == "nt":
        command = ["cmd", "/c", *command]
    subprocess.run(command, cwd="frontend", check=True)


def main() -> None:
    # Fail during build rather than publishing a Function with missing packages.
    for module in ("fastapi", "uvicorn", "httpx", "openpyxl", "dotenv"):
        importlib.import_module(module)
    vite = Path("frontend/node_modules/.bin/vite")
    if os.name == "nt":
        vite = vite.with_suffix(".cmd")
    if not vite.exists():
        npm_options = (
            "--no-audit",
            "--no-fund",
            "--prefer-offline",
            "--registry=https://registry.npmjs.org",
        )
        try:
            run_npm("ci", *npm_options)
        except subprocess.CalledProcessError:
            # Recover from transient npm CLI failures while still honoring the lockfile.
            print("npm ci failed; retrying with lockfile-respecting npm install.", file=sys.stderr)
            run_npm("install", *npm_options)
    run_npm("run", "build")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.CalledProcessError) as error:
        print(f"Frontend build failed: {error}", file=sys.stderr)
        raise SystemExit(1) from error
