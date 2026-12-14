"""The one Anthropic client of the process: where it is opened, and how a route is handed it.

One client per process is the `lifespan`'s job — it pools its connections and resolves credentials
(`ANTHROPIC_API_KEY`, or an `ant auth login` profile) once, at start-up, so a bad environment fails
the app rather than the first request. Nothing imports a module-level singleton; `Claude` below is
what a route annotates.
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Annotated, AsyncIterator

import anthropic
from fastapi import Depends, FastAPI, Request


@asynccontextmanager
async def claude_client(app: FastAPI) -> AsyncIterator[None]:
    """Opens the client on `app.state` for as long as the app runs."""
    app.state.claude = anthropic.AsyncAnthropic()
    try:
        yield
    finally:
        await app.state.claude.close()


def claude(http: Request) -> anthropic.AsyncAnthropic:
    """Injects what `claude_client` put on `app.state`."""
    return http.app.state.claude


Claude = Annotated[anthropic.AsyncAnthropic, Depends(claude)]
"""What a route annotates to be handed the client."""
