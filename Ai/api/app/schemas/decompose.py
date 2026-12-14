"""What `POST /v0/decompose` reads and what it answers — the DTOs of the feature.

`Decomposition` is also the shape the model is constrained to: it goes to
`messages.parse(output_format=...)`, so an answer is never read out of prose.
"""

from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel, Field, field_validator

# The side-less body parts of the skeleton — same wire values as `Core/Constants/BodyParts.cs` and
# the SPA's `core/positions.ts`, so a part description can be routed straight to the right list.
Part = Literal["hand", "arm", "leg", "foot", "torso"]
Side = Literal["left", "right"]

# The languages the SPA runs in; the decomposition answers in the language it was asked in.
Language = Literal["fr", "en", "nl"]


class PartDescription(BaseModel):
    """What one description says about one body part, on one side."""

    part: Part
    """Which list of the Positions tab this description belongs to."""

    side: Optional[Side] = None
    """`None` for the torso, which sits on the centre line, and when the text never says a side."""

    description: str
    """Self-contained: it reads on its own, without the rest of the original description."""


class Decomposition(BaseModel):
    """A description split in two: what each part does, and what holds for the whole body."""

    parts: List[PartDescription]
    constraints: List[str]
    """What applies to the body as a whole: weight distribution, facing, height, balance."""


class DecomposeRequest(BaseModel):
    """Validated during binding, so the route is never entered with an empty description."""

    description: str = Field(min_length=1, max_length=4000)
    language: Optional[Language] = None
    """Language of the answer. Left out, the decomposition answers in the description's language."""

    @field_validator("description")
    @classmethod
    def _not_blank(cls, value: str) -> str:
        """`min_length` lets a run of spaces through; the model would have nothing to split."""
        description = value.strip()
        if not description:
            raise ValueError("description is blank")
        return description
