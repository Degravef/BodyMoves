"""Replays the golden cases of `cases.json` against the real model and reports what drifted.

A prompt has no unit test: changing a sentence of `SYSTEM_PROMPT` breaks nothing a type checker
sees, and the answer stays well-formed because `messages.parse` keeps it well-formed. What a
wording change moves is WHICH parts come back and WHAT lands in the constraints — so that is what a
case pins down: the exact set of (part, side) the answer must hold, and the substrings the
constraints have to mention.

    python -m evals.run              # every case, from Ai/api/
    python -m evals.run weight bu    # only the cases whose name contains "weight" or "bu"

One model call per case, so it needs credentials — `Ai/api/.env`, an exported
`ANTHROPIC_API_KEY`, or an `ant auth login` profile — and it costs something. Exits non-zero as
soon as one case fails, which is what makes it usable from a script.
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from typing import List, Optional, Sequence, Tuple

import anthropic

from app.core.config import get_settings, load_env
from app.schemas.decompose import Decomposition
from app.services.decompose import decompose_description

# The other entry point of the app: it opens its own client, so it loads the file itself.
load_env()

CASES = Path(__file__).with_name("cases.json")


# Answers come back in whatever the description was written in, so a constraint is matched loosely:
# case folded, and with the spaces collapsed ("70 %" and "70%" are the same promise).
def _normalise(text: str) -> str:
    return " ".join(text.lower().split()).replace(" %", "%")


def _parts_of(decomposition: Decomposition) -> set[Tuple[str, Optional[str]]]:
    return {(part.part, part.side) for part in decomposition.parts}


def _expected_parts(case: dict) -> set[Tuple[str, Optional[str]]]:
    return {(part["part"], part.get("side")) for part in case["parts"]}


def _failures(case: dict, decomposition: Decomposition) -> List[str]:
    """Everything wrong with this answer, so one run says all of it rather than the first thing."""
    failures = []

    expected, found = _expected_parts(case), _parts_of(decomposition)
    for part in sorted(expected - found):
        failures.append(f"missing part {part[0]}/{part[1] or '—'}")
    for part in sorted(found - expected):
        failures.append(f"unasked part {part[0]}/{part[1] or '—'}")

    constraints = _normalise(" | ".join(decomposition.constraints))
    for expectation in case["constraints"]:
        if _normalise(expectation) not in constraints:
            failures.append(f"no constraint mentions {expectation!r}")

    return failures


async def _run(case: dict, client: anthropic.AsyncAnthropic) -> Tuple[str, List[str]]:
    try:
        decomposition = await decompose_description(
            client, get_settings(), case["description"], case.get("language")
        )
    except anthropic.APIError as error:  # a failed call is a failed case, not a crashed run
        return case["name"], [f"the call failed: {error}"]
    if decomposition is None:
        return case["name"], ["the model answered nothing usable"]
    return case["name"], _failures(case, decomposition)


async def main(patterns: Sequence[str]) -> int:
    cases = json.loads(CASES.read_text(encoding="utf-8"))["cases"]
    if patterns:
        cases = [c for c in cases if any(p in c["name"] for p in patterns)]
    if not cases:
        print("no case matches", " ".join(patterns))
        return 1

    async with anthropic.AsyncAnthropic() as client:
        results = await asyncio.gather(*(_run(case, client) for case in cases))

    failed = 0
    for name, failures in results:
        print(f"{'FAIL' if failures else 'pass'}  {name}")
        for failure in failures:
            print(f"        {failure}")
        failed += bool(failures)

    print(f"\n{len(results) - failed}/{len(results)} cases pass")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main(sys.argv[1:])))
