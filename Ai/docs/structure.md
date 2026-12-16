# `Ai/` — layout

There is **one** project for the model calls, and every feature that makes one lives inside it.
The decomposition is not the project — it is the first feature of it, and the ones that follow (a
part description to joint angles, then the rest of the pipeline) are classes next to it, not
projects beside it.

> "Service" in this file never means a deployable. A second process would be a deliberate decision
> — separate scaling, or a dependency too heavy to share — and nothing planned calls for one.

## The layout

```
Ai/
  Ai.csproj            # net10.0 class library → Core, + the Anthropic package
  Decompose/
    DecomposeClient.cs # the call, and the only place a model failure becomes a status
    DecomposePrompt.cs # the system prompt, and the schema the answer is constrained to
  Voyage/
    VoyageClient.cs    # the embeddings, over HTTP — the one outside service that is not a model
  Evals/               # a console project of its own: the golden cases and their runner
    Evals.csproj
    Program.cs
    cases.json
```

A feature is **two files in a folder of its own**, not a project: a client that implements the
`Core` interface, and the prompt and schema it calls with. The next one adds a `Generate/` next to
`Decompose/`. A new csproj beside `Ai.csproj` is the mistake this file exists to prevent.

The DTOs are not here. They are in `Core/Dtos/`, because `Bll` reads them and `Web` mirrors them —
this project answers with a `Core` type and defines none of its own on the wire.

Read against the backend you already know:

| Here | `Api/` and its tiers |
| --- | --- |
| `Api/Program.cs` | the only thing that is launched; it builds the client and binds the options |
| `Decompose/DecomposeClient.cs` | a repository of `Dal/` — one implementation of one `Core` interface |
| `Decompose/DecomposePrompt.cs` | an `IEntityTypeConfiguration<T>`: the mapping, kept beside what it maps |
| `Core/Dtos/` | unchanged — the shapes are shared, so they stay in `Core` |

N clients in this project are N registrations, not N processes — the same way N classes in `Bll`
are not N executables.

## How it got here

This was a FastAPI app under `Ai/api/`, reached over HTTP on port 5300 through a tier called
`Integration/`: `DecomposeController → DecomposeService (Bll) → DecomposeClient (Integration) →
POST /v0/decompose → the model`. Two codebases, two languages and two declarations of one wire
shape, for one model call.

It is now one call in one process. `Integration/` is gone — its only other inhabitant, the Voyage
client, moved here, which is why an HTTP client still lives in a project named after models. The
hop's error translation collapsed with it: what used to be a Python route mapping SDK exceptions
to status codes, and then a C# client mapping those status codes to an `UpstreamException`, is one
table in `DecomposeClient`.

What did **not** change: the prompt, the shape the answer is constrained to, the golden cases, and
the fact that `Bll` sees a `Core` interface and nothing else.

## What holds at either size

Injection is the DI container of `Api/Program.cs`. There is no second composition root: a client
here takes its collaborators in its constructor and is registered there, next to the repositories.

The one-client-per-process rule is the container's job — `AnthropicClient` is a singleton, the way
an `HttpClient` is pooled by `AddHttpClient`. A class here never news one up.

Validation happens before this project is reached: `Bll/Validators/` runs behind the API's
`ValidationFilter`, so a client is never entered with an empty description. A client re-checks
nothing a validator already promised.

A model answer is constrained, never parsed: a JSON Schema goes to `output_config.format` and the
answer is deserialized straight into the `Core` DTO. Reading a shape out of prose is not an option
here.

Failures map to HTTP in the client, not in the caller: rate limited → 429, unreachable or timed
out → 504, refused or unusable → 502. The reader is a SPA, so the detail is a sentence, not a
stack. `Bll` does not know what a status code is; it lets the `UpstreamException` travel.

## Prompts and evals

A system prompt lives next to the client that is its only caller. Once there are two they move to
one file each, loaded at start-up — a prompt is content, and a wording change buried in a client is
a change nobody reviews.

Prompt changes have no unit test that catches a regression: the schema keeps the answer
well-formed whatever the wording says. What catches one is a set of golden cases — an input in, the
answer it should come back as — replayed against the model and compared. That harness is `Evals/`,
and it belongs here before the prompts start being tuned, not after.

`Evals/` is nested inside this directory rather than placed beside it, so everything about the
model calls stays under one folder. The price is one line in `Ai.csproj`
(`<Compile Remove="Evals\**" />`): default globbing would otherwise compile the runner into the
library.
