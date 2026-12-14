"""`POST /v0/decompose` — the first step of pose generation.

Takes the free text a user typed in the Positions tab ("gong bu, poing droit tendu, 70 % du poids
sur la jambe arrière") and answers with it split in two: what each body part is doing, and what
applies to the body as a whole.

What this module adds on top of `app.services.decompose` is HTTP, and only HTTP — the failures of
a model call turned into status codes a SPA can read.
"""

from __future__ import annotations

import logging

import anthropic
from fastapi import APIRouter, HTTPException
from pydantic import ValidationError

from app.core.config import Config
from app.llm.client import Claude
from app.schemas.decompose import Decomposition, DecomposeRequest
from app.services.decompose import decompose_description

logger = logging.getLogger(__name__)

router = APIRouter(tags=["decompose"])


@router.post("/v0/decompose", response_model=Decomposition)
async def decompose(
    request: DecomposeRequest,
    client: Claude,
    settings: Config,
) -> Decomposition:
    """Decomposes a description into per-part descriptions plus the global constraints."""
    try:
        decomposition = await decompose_description(
            client, settings, request.description, request.language
        )
    except anthropic.RateLimitError as error:
        raise HTTPException(status_code=429, detail="The model is rate limited.") from error
    except anthropic.APIStatusError as error:
        logger.exception("Decomposition refused by the API")
        raise HTTPException(status_code=502, detail="The model call failed.") from error
    except (anthropic.APITimeoutError, anthropic.APIConnectionError) as error:
        raise HTTPException(status_code=504, detail="The model is unreachable.") from error
    except ValidationError as error:
        # `output_format` constrains the shape, so this is the max_tokens / refusal corner.
        logger.exception("Decomposition came back in an unusable shape")
        raise HTTPException(status_code=502, detail="The model answer was unusable.") from error

    if decomposition is None:
        raise HTTPException(status_code=502, detail="The model answered nothing usable.")

    return decomposition
