"""The work behind `POST /v0/decompose`: one model call, and the prompt that steers it.

Splitting a description in two is the first step of pose generation. The weight distribution, the
facing, the overall height belong to nobody in particular — they are GLOBAL CONSTRAINTS, and
keeping them out of the per-part descriptions is the whole point: a later stage can solve one part
at a time and only then reconcile the constraints. Nothing here touches the skeleton; the output is
still words.

`SYSTEM_PROMPT` stays next to the only thing that uses it. It moves to `app/llm/prompts.py` when
there is a second one — a prompt is content, and two of them buried in two modules is a wording
change nobody reviews.

This module knows nothing of HTTP: it answers with a `Decomposition` or `None`, or it raises what
the SDK raised. Turning that into a status code is the router's job.
"""

from __future__ import annotations

import logging
from typing import Optional

import anthropic

from app.core.config import Settings
from app.schemas.decompose import Decomposition, Language

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """\
You split a free-text description of a body pose — often a martial-arts stance — into the body \
parts it talks about and the constraints that apply to the whole body.

A part description goes to `parts`. Use only these `part` values: hand, arm, leg, foot, torso. \
`side` is "left" or "right" for hand, arm, leg and foot; it is null for the torso, which sits on \
the centre line, and null when the text never says which side. When something applies to both \
sides, emit one entry per side rather than one entry for the pair. Each `description` must read on \
its own, without the original text next to it.

Everything that is not about one part alone goes to `constraints`, as one short sentence each: \
weight distribution ("70 % of the weight on the back leg"), facing and orientation, overall \
height, balance, the name of the stance when it is given. Keep the numbers exactly as written.

Describe only what the text says. Do not complete a pose with what usually goes with it, and do \
not emit a part the text is silent about.

Example — "gong bu, poing droit tendu vers l'avant, 70 % du poids sur la jambe arrière":
parts = [{"part": "arm", "side": "right", "description": "Bras droit tendu vers l'avant."},
         {"part": "hand", "side": "right", "description": "Main droite fermée en poing."}]
constraints = ["Posture gong bu.", "70 % du poids sur la jambe arrière."]
The legs are absent: "gong bu" names the stance, it does not describe a leg.\
"""


async def decompose_description(
    client: anthropic.AsyncAnthropic,
    settings: Settings,
    description: str,
    language: Optional[Language] = None,
) -> Optional[Decomposition]:
    """One model call, constrained to `Decomposition`.

    `None` when the answer came back unusable — out of tokens, or refused. The caller decides what
    that is worth: the router turns it into a 502, the eval harness into a failed case.
    """
    answer_in = (
        f"Answer in {language}."
        if language
        else "Answer in the language the description is written in."
    )
    message = await client.messages.parse(
        model=settings.model,
        max_tokens=settings.max_tokens,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": f"{answer_in}\n\nDescription:\n{description}"}],
        output_format=Decomposition,
    )
    if message.parsed_output is None:
        logger.error("Decomposition came back empty (stop_reason=%s)", message.stop_reason)
    return message.parsed_output
