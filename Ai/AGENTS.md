# `Ai/`

Pose generation: turning the natural-language description the user types in `Web/` into a skeleton
pose. It sits outside the 3-tier backend.

Two things live here, side by side, the way `Web/` holds a csproj next to an Angular app:

- `Ai.csproj` — net10.0 class library, still empty. It may reference `Core/` for entities, DTOs and
  interfaces, and nothing else backend-side.
- `decompose/` — the Python app's current home, today a single route and so a single `main.py`.
  Not part of the solution: nothing in `BodyMoves.slnx` references it, and `dotnet build` does not
  see it. It is the first feature of one app, not one app among several — see `docs/structure.md`
  before adding anything next to it.

Backend architecture rules: see `Api/AGENTS.md`. The Python side has its own:

- @docs/structure.md — how the Python app is laid out: one `main.py`, N routes, N modules of
  logic, and where each of them goes

## `decompose/` — `POST /v0/decompose`

One route, one model call. It reads `{ "description": "...", "language": "fr" | "en" | "nl" }` —
`language` optional, the answer otherwise comes back in the language of the description — and
answers with the description split in two:

```json
{
  "parts": [{ "part": "arm", "side": "right", "description": "Bras droit tendu vers l'avant." }],
  "constraints": ["Posture gong bu.", "70 % du poids sur la jambe arrière."]
}
```

`part` is one of the five side-less parts of `Core/Constants/BodyParts.cs` (`hand`, `arm`, `leg`,
`foot`, `torso`) and `side` is `"left"`, `"right"`, or `null` for the torso — the same wire values
the SPA uses, so a part description routes straight to the right list of the Positions tab.
`constraints` holds everything that belongs to no part in particular: weight distribution, facing,
overall height, the name of the stance. Keeping those out of the per-part text is the point of the
step — a later stage can solve one part at a time and only then reconcile the constraints.

The shape is not parsed out of prose: `Decomposition` is a Pydantic model passed to
`messages.parse(output_format=...)`, so the API constrains the answer to it. The model is
`claude-haiku-4-5` — extraction, in front of someone typing, so latency beats depth.

```bash
python3.12 -m venv .venv && . .venv/bin/activate    # Python 3.11+; the system python3 is 3.9
pip install -r Ai/decompose/requirements.txt
uvicorn main:app --reload --port 5300     # from Ai/decompose/
```

Credentials resolve the usual way (`ANTHROPIC_API_KEY`, or an `ant auth login` profile) and are
read once, at startup. Nothing is wired into `compose.yaml` yet, and the `Api/` project does not
call this route.

### Golden cases

`decompose/evals/` is what catches a prompt regression — nothing else does, since the answer stays
well-formed whatever the wording says. A case in `cases.json` pins the exact set of `(part, side)`
the answer must hold and the substrings its constraints have to mention; `run.py` replays them
against the real model, so it needs credentials and costs one call per case:

```bash
python evals/run.py              # every case, from Ai/decompose/
python evals/run.py weight bu    # only the cases whose name contains "weight" or "bu"
```

Edit `SYSTEM_PROMPT` and the cases run red before the SPA does. Add the case with the change, not
after it.
