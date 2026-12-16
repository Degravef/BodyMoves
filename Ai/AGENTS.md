# `Ai/` — the model calls

Everything in this solution that asks a model a question happens here, and nowhere else. Two
things do so far: the **decomposition**, which turns what the user typed in `Web/` into a
description split per body part, and the **embeddings** the matching step searches the library
with.

It sits beside the 3-tier backend rather than inside it: `Dal` reaches the database, `Ai` reaches a
service that is not ours. Both are addressed through a `Core` interface, so `Bll` references
neither, and `Api` references this project in the one place it registers `Dal` — `Program.cs`.

Backend architecture rules: see [`Api/AGENTS.md`](../Api/AGENTS.md). This project has its own:

- @docs/structure.md — how a feature is laid out here, and where the next one goes

## This project

`Ai.csproj` — net10.0 class library, references `Core`, and carries the **one** package of this
side: `Anthropic`, the official SDK. `Evals/` is a console project of its own nested inside this
directory (see below), kept out of the library by a `<Compile Remove="Evals\**" />`.

| Folder | Holds |
| --- | --- |
| `Decompose/` | `DecomposeClient` — one Anthropic call, behind `IDecomposeClient`; `DecomposePrompt` — the system prompt and the schema the answer is constrained to |
| `Voyage/` | `VoyageClient` — `POST /v1/embeddings` on ai.mongodb.com, behind `IEmbeddingClient` |
| `Evals/` | the golden cases of the decomposition prompt, and the runner that replays them |

## The rules

- **One interface per outside service, declared in `Core/Interfaces/`.** `Bll` depends on the
  contract, never on this project — exactly how it depends on `IPositionRepository` rather than on
  `Dal`. `Api` references this project only to register the implementation, which is the same
  reason it references `Dal`.
- **No model name, no key, no URL in a class here.** They come from `Program.cs`, as
  `DecomposeOptions` or as a configured `HttpClient`, so *which* model answers stays a
  configuration question and this project stays about the call.
- **A failure leaves as a `Core` exception.** Everything that can go wrong — unreachable, timed
  out, rate limited, an answer that cannot be used — becomes one `UpstreamException` carrying the
  status the SPA should see. `DomainExceptionHandler` turns it into a problem document in the same
  place as `NotFoundException`; nothing is caught in a controller.
- **The sentence in that exception is read by a user.** It ends up in the status line of a form, so
  it is a sentence, not a stack trace and not a model id.
- **An answer is constrained, never parsed out of prose.** A JSON Schema goes to
  `output_config.format` and the answer is deserialized into the `Core` DTO. Reading a shape out of
  a paragraph is not an option here.
- **Nothing is interpreted here beyond the answer.** A client returns the `Core` DTO. What the
  decomposition *means* — matching it, composing a pose out of it — is `Bll`'s job.

## Credentials

Two keys, both configured in `Api/Program.cs` and neither in `appsettings.json`:

| Setting | Read by | Where it comes from |
| --- | --- | --- |
| `Ai:ApiKey` | the `AnthropicClient` singleton | **leave it unset on the host** — the SDK resolves `ANTHROPIC_API_KEY` or an `ant auth login` profile itself; Compose passes `Ai__ApiKey` from the repository-root `.env` |
| `Voyage:ApiKey` | the `VoyageClient` typed client | user-secrets on the host, `Voyage__ApiKey` from the same `.env` in Compose |

`Ai:ApiKey` is deliberately the odd one out. Setting it to an empty string is **not** the same as
leaving it out: an empty key is still a key, it is sent, and it comes back a 401 — which is why
`Program.cs` branches on it rather than assigning it straight through. A container has no
`ant auth login` profile to fall back on, so there the key is the only way in.

Both are resolved once, at start-up: one `AnthropicClient` per process, registered as a singleton,
the way an HTTP client is.

## `Decompose/`

One model call. It takes the free text a user typed ("gong bu, poing droit tendu, 70 % du poids sur
la jambe arrière"), plus an optional `language` of `fr` | `en` | `nl`, and answers with the
description split in two:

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

`DecomposePrompt.Schema` is built from `BodyParts.All` and `Sides.All` rather than written out, so
the enum the model is constrained to cannot drift from the values the rest of the solution agrees
on. It is `additionalProperties: false` with every property required: `side` is nullable, not
optional, because a field that may simply be absent is one every caller has to re-check.

`side` is spelled as an `anyOf` of `{ "type": "string", "enum": ["left", "right"] }` and
`{ "type": "null" }`, not as one `"type": ["string", "null"]` carrying a nullable enum. The
structured-output validator rejects the second form outright — *"Enum value 'left' does not match
declared type"*, a 400 on every call — and nothing but a real call finds that out.

The model is `claude-haiku-4-5` — extraction, in front of someone typing, so latency beats depth.
`Ai:Model` changes it for a run; nothing in the code names it.

A change to `DecompositionDto` is a change to `DecomposePrompt.Schema` and to
`Web/src/app/services/pose-api.ts` in the same commit — one wire shape, three declarations, and
the evals below only catch the half that is on this side.

### Where the failures map

The SPA is the reader, so a model failure is one sentence and a status it can act on:

| What happened | Status | Sentence |
| --- | --- | --- |
| `AnthropicRateLimitException` | 429 | busy, try again in a moment |
| timed out, or no connection | 504 | unreachable |
| any other API failure | 502 | failed to answer |
| `stop_reason` was `max_tokens` | 502 | the description is too long; shorten it |
| `stop_reason` was `refusal` | 502 | declined to answer this description |

The last two are told apart on purpose: one of them is something the person typing can fix.

## `Voyage/`

Embeddings, for the step that asks whether the library already holds a position before anything is
generated. Posts `{ input, model, input_type, output_dimension }` and reads back the vectors in
`data`.

**Batch-shaped, and that is the contract.** A decomposition yields a handful of part descriptions
at once; one call for all of them is one round-trip rather than five, in front of someone waiting.
The client chunks at 128 so a backfill of the whole library is still one call from the caller's
point of view.

**`input_type` is not optional here.** Voyage prepends a different instruction to a query and to a
document, and the two sides of this retrieval play different roles: what is stored is a saved
position's own description ("tous les doigts enroulés jusque sur la paume, le pouce par-dessus"),
and what is searched with is what a decomposition wrote ("Main droite fermée en poing."). Saved
positions are embedded as `document`, part descriptions as `query`.

**Three answers are refused rather than passed on**: fewer vectors than there were texts, a vector
whose `index` cannot be lined up with its text, and a vector of a width other than
`Embeddings.Dimensions`. All three would read downstream as "the library holds nothing like this",
which is the one wrong answer in this chain — it sends the generator off to pay for a position that
already exists.

`Voyage:BaseUrl` defaults to `https://ai.mongodb.com` — MongoDB's host, not Voyage's own, which is
where a key issued today is accepted; the regional variants (`eu.`, `us.`, `aws.`) are a change to
that setting and nothing else. `Voyage:Model` (default `voyage-4-large`, multilingual because
descriptions are written in three languages) and `Voyage:TimeoutSeconds` configure the typed client
in `Api/Program.cs`.

The two 401s are told apart, because they are answered differently. With no key configured
`Program.cs` sends no `Authorization` header at all, and the sentence says so
("no API key configured (Voyage:ApiKey)"); with one that Voyage rejects it says the key was
refused. Reporting a refusal to someone who never set a key sends them looking for the wrong
thing.

## `Evals/` — the golden cases

`Evals/` is what catches a prompt regression — nothing else does, since the answer stays
well-formed whatever the wording says. A case in `cases.json` pins the exact set of `(part, side)`
the answer must hold and the substrings its constraints have to mention; the runner replays them
against the real model, so it needs credentials and costs one call per case:

```bash
dotnet run --project Ai/Evals/Evals.csproj               # every case
dotnet run --project Ai/Evals/Evals.csproj -- weight bu  # only the cases whose name contains "weight" or "bu"
```

`Evals.csproj` carries the **same** `UserSecretsId` as `Api.csproj`, so the key set once with
`dotnet user-secrets set "Ai:ApiKey" … --project Api/Api.csproj` serves both; `Ai__Model=…` and the
other `Ai__*` variables override it here exactly as they do for the API. With nothing configured,
the SDK falls back on `ANTHROPIC_API_KEY` or an `ant auth login` profile on its own.

It exits non-zero as soon as one case fails, which is what makes it usable from a script, and it
reports *everything* wrong with an answer rather than the first thing — one run, the whole verdict.
A failed call prints the SDK's own message next to the sentence: that sentence is written for
someone using the SPA, and what a red run needs is the reason.

Edit `DecomposePrompt.System` and the cases run red before the SPA does. Add the case with the
change, not after it.
