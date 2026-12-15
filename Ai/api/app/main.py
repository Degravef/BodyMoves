"""The Python app of `Ai/` — the only thing that is launched, the `Program.cs` of this side.

Wiring, and nothing else: the client's lifetime and the routers that are mounted. A feature is a
router plus its schemas and its logic (`Ai/docs/structure.md`); it is added to the list below, not
to this file's body.

Run it with:

    python3.12 -m venv .venv && . .venv/bin/activate    # Python 3.11+
    pip install -r requirements.txt
    cp .env.example .env                        # then fill in ANTHROPIC_API_KEY
    uvicorn app.main:app --reload --port 5300   # from Ai/api/
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI

from app.core.config import load_env
from app.llm.client import claude_client
from app.routers import decompose

# Before anything reads the environment — the client resolves its credentials at start-up, and
# uvicorn imports this module to find `app`, so this is the entry point.
load_env()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """What has to be open while the app runs."""
    async with claude_client(app):
        yield


app = FastAPI(
    title="BodyMoves AI",
    version="v0",
    description="Turns what the user typed into something the pose generator can work with.",
    lifespan=lifespan,
)

app.include_router(decompose.router)
