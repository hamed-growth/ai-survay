"""Local-only wrapper for testing the same ASGI app used by Vercel."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import uvicorn

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from server import app  # noqa: E402


async def main() -> None:
    test_server = uvicorn.Server(
        uvicorn.Config(app, host="127.0.0.1", port=4173, log_level="warning")
    )
    await test_server.serve()


if __name__ == "__main__":
    asyncio.run(main())
