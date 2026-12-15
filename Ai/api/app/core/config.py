"""Where configuration comes from: the `.env` file, and everything that would otherwise be a
literal in the middle of a model call.

Settings are read from the environment with the `BODYMOVES_AI_` prefix — `BODYMOVES_AI_MODEL=
claude-sonnet-5` swaps the model for a run without touching the code. The credential is not one of
them: it stays a plain `ANTHROPIC_API_KEY` that the SDK resolves itself, so `ant auth login` keeps
working. `load_env()` only puts the file into the environment; it reads nothing out of it.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import Depends
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
"""`Ai/api/.env`, located from this file rather than from the working directory, so `uvicorn` and
`python -m evals.run` read the same one wherever they were launched from."""


def load_env() -> None:
    """Puts `.env` into the process environment. Called by each entry point, before anything reads.

    An exported variable wins over the file, and a missing file is not an error — `ant auth login`
    is the other way to be credentialled, and `.env.example` is the template for when it is not.
    """
    load_dotenv(ENV_FILE)


class Settings(BaseSettings):
    # `model` is in Pydantic's protected namespace; the field is worth the name, so the namespace
    # is given up rather than the reader being handed `settings.claude_model`.
    model_config = SettingsConfigDict(env_prefix="BODYMOVES_AI_", protected_namespaces=())

    model: str = "claude-haiku-4-5"
    """Haiku: extraction rather than reasoning, in front of someone typing, so latency wins."""

    max_tokens: int = 4096
    """An answer is a handful of short sentences; the cap only covers a pathological description."""


@lru_cache
def get_settings() -> Settings:
    """Read once per process — the environment does not change under a running app."""
    return Settings()


Config = Annotated[Settings, Depends(get_settings)]
"""What a route annotates to be handed the settings."""
