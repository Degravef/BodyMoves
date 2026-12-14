"""Everything that would otherwise be a literal in the middle of a model call.

Read from the environment with the `BODYMOVES_AI_` prefix — `BODYMOVES_AI_MODEL=claude-sonnet-5`
swaps the model for a run without touching the code.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from pydantic_settings import BaseSettings, SettingsConfigDict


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
