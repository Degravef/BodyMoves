# `Ai/`

Pose generation: turning the natural-language description the user types in `Web/` into a skeleton
pose. It sits outside the 3-tier backend.

Two things live here, side by side, the way `Web/` holds a csproj next to an Angular app:

- `Ai.csproj` — net10.0 class library, still empty. It may reference `Core/` for entities, DTOs and
  interfaces, and nothing else backend-side.
- `api/` — the Python app, the only thing launched on that side. Not part of the solution: nothing
  in `BodyMoves.slnx` references it, and `dotnet build` does not see it. `decompose` is its first
  feature, not its neighbour: a second one is another router inside it — see `docs/structure.md`
  before adding anything next to it.

Backend architecture rules: see `Api/AGENTS.md`. The Python side has its own:

- @docs/structure.md — how the Python app is laid out: one `main.py`, N routes, N modules of
  logic, and where each of them goes

## `api/` — the app

`app/main.py` is launched and does the wiring; everything else is a feature split along the table
of `docs/structure.md`. `decompose` is the one feature so far, and reads top to bottom as:

| File | What is in it |
| --- | --- |
| `app/routers/decompose.py` | the route, and the only place a model failure becomes a status code |
| `app/schemas/decompose.py` | `DecomposeRequest`, `Decomposition` — the shape in and the shape out |
| `app/services/decompose.py` | the model call, and `SYSTEM_PROMPT` while it is the only prompt |
| `app/llm/client.py` | the one Anthropic client, opened by the `lifespan`, injected with `Claude` |
| `app/core/config.py` | the model name and the token cap (`BODYMOVES_AI_*`), and `load_env()` |

### Credentials

`Ai/api/.env` holds the key. It is git-ignored — `.gitignore` catches `.env` at any depth — and
`.env.example` next to it is the committed template; a new key goes in both, the value in only one.

`load_env()` in `app/core/config.py` puts the file into the process environment, and the two entry
points call it before anything reads: `app/main.py`, which uvicorn imports, and `evals/run.py`,
which opens its own client. The file is located from `config.py` rather than from the working
directory, so neither command cares where it was launched from.

Nothing is read out of the file by hand. The key stays a plain `ANTHROPIC_API_KEY` that the SDK
resolves itself, which is what keeps an `ant auth login` profile working when there is no `.env` at
all — leave the line out rather than setting it empty, or the SDK sends the empty key and gets a
401. An exported variable wins over the file, so `ANTHROPIC_API_KEY=… uvicorn …` and a CI secret
both override it without an edit.

Credentials are read once, at start-up, and they are why nothing is wired into `compose.yaml`: the
app is started by hand even in dev mode.

### `POST /v0/decompose`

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
pip install -r requirements.txt               # all four from Ai/api/
cp .env.example .env                          # then fill in ANTHROPIC_API_KEY
uvicorn app.main:app --reload --port 5300
```

The SPA does not call this route — the .NET API does, and is its only caller.
`POST /api/decompose` on `Api/` goes `DecomposeController → DecomposeService (Bll) →
DecomposeClient (Integration) → POST /v0/decompose` here, so the browser talks to one host and the
credentials never leave this process. `Ai:BaseUrl` in `Api/appsettings.json` is where it looks
(`http://localhost:5300`), and `compose.override.yaml` overrides it with `Ai__BaseUrl` pointing at
`host.docker.internal` so the containerised API reaches a uvicorn running on the host. Until one
is running, that route answers 504 and nothing else in the API is affected.

A change to `DecomposeRequest` or `Decomposition` is a change to `Core/Dtos/DecomposeDtos.cs` and
to `Web/src/app/services/pose-api.ts` in the same commit — three declarations of one wire shape,
and the evals below only catch the half that is on this side.

### Golden cases

`api/evals/` is what catches a prompt regression — nothing else does, since the answer stays
well-formed whatever the wording says. A case in `cases.json` pins the exact set of `(part, side)`
the answer must hold and the substrings its constraints have to mention; `run.py` replays them
against the real model, so it needs credentials and costs one call per case:

```bash
python -m evals.run              # every case, from Ai/api/
python -m evals.run weight bu    # only the cases whose name contains "weight" or "bu"
```

Edit `SYSTEM_PROMPT` and the cases run red before the SPA does. Add the case with the change, not
after it.
