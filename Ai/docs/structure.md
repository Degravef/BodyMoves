# The Python app — layout

There is **one** Python app under `Ai/`: one package, one `main.py`, one `uvicorn`, one port. Every
route and every piece of logic lives inside it. `decompose` is not the app — it is the first feature
of it, and the ones that follow (a part description to joint angles, then the rest of the pipeline)
are routes in the same app, not neighbours of it.

Nothing here is in `BodyMoves.slnx`; `dotnet build` does not see it. One `requirements.txt`, one
virtualenv, for the whole app.

> "Service" in this file never means a deployable. A second process would be a deliberate decision —
> separate scaling, or dependencies too heavy to share — and nothing planned calls for one.

## The layout

```
api/
  app/
    main.py              # the app factory and the wiring — nothing else
    routers/             # one module per route, each an APIRouter, mounted in main.py
      decompose.py
    schemas/             # the Pydantic request and response models
      decompose.py
    services/            # the logic — the `Bll/` counterpart: modules of functions, no class per interface
      decompose.py
    core/config.py       # pydantic-settings, so model names and token caps stop being literals
    llm/                 # the Anthropic client and the prompts
  evals/                 # the golden cases and the runner — this app's test project
  requirements.txt
  .env                   # the credential — git-ignored, one for the app
  .env.example           # its committed template
```

Configuration has one home, `core/config.py`: the typed settings, and the `load_env()` that puts
`.env` into the process environment. An entry point calls `load_env()` first thing; nothing else
reads the environment, and no module reaches for `os.environ` on its own.

Read against the backend you already know:

| Here | `Api/` and its tiers |
| --- | --- |
| `app/main.py` | `Program.cs` — the only thing that is launched |
| `routers/` | `Controllers/` |
| `schemas/` | the DTOs of `Core/` |
| `services/` | `Bll/` |

N modules in `services/` are N imports, not N processes — the same way N classes in `Bll/` are not
N executables.

`api/` is a placeholder name; rename it if a better one turns up, but keep it one directory.

## How it got here

`Ai/decompose/main.py` was a one-route prototype holding the schemas, the prompt, the logic and the
wiring side by side — the right shape while there was one route, and the wrong root for a second
one. It has been split along the table above into `api/app/`, and `Ai/decompose/` is gone.

So a feature is three files and not a directory: the next one adds a `routers/`, a `schemas/` and a
`services/` module next to the `decompose` ones. A new directory beside `api/` is the mistake this
file exists to prevent.

The run command moves with the files — `uvicorn app.main:app` from `Ai/api/`. It is written down in
`Ai/AGENTS.md` and in `app/main.py`'s docstring; both change in the same commit as a move.

## What holds at either size

Injection is `Depends()` plus whatever the `lifespan` put on `app.state`. There is no container to
register with and no interface per module: the one-client-per-process rule is the `lifespan`'s job,
not a singleton's.

Validation is `Field` and `field_validator` on the request model — the counterpart of the `Api/`
`ValidationFilter`, except it runs during binding, so a route is never entered with an invalid body.

A model answer is constrained, never parsed: a Pydantic model goes to `messages.parse(output_format=…)`
and the route returns what comes back. Reading a shape out of prose is not an option here.

Failures from the model map to HTTP in the route, not in the logic: rate limit → 429, refused or
unusable → 502, timeout or unreachable → 504. The caller is a SPA, so the detail is a sentence, not
a stack. A `services/` function returns `None` or raises; it does not know what an HTTP status is.

## Prompts and evals

A system prompt lives next to its route while it is the only one. Once there are two they move to
`llm/prompts.py`, or to one file each loaded at start-up — a prompt is content, and a wording change
buried in a route is a change nobody reviews.

Prompt changes have no unit test that catches a regression. What catches one is a set of golden
cases — an input in, the answer it should come back as — replayed against the model and compared.
That harness is this app's test project; it belongs here before the prompts start being tuned, not
after.
