# `Integration/` — the services outside the solution

`Integration.csproj` is where the backend talks to something that is not the backend. Today that is
two things, both reached over HTTP: the Python app of [`Ai/`](../Ai/AGENTS.md), and the Atlas
Embedding API, which turns a description into a vector with one of Voyage's models.

The tier exists so that "we call a model" is a detail of one project rather than of every project.
`Bll` asks for a decomposition and gets a `Core` DTO; it does not know a URL, a status code or a
JSON shape is involved. Swapping the Python app for something else is then an edit here and a line
in `Api/Program.cs`.

## The rules

- **One interface per outside service, declared in `Core/Interfaces/`.** `Bll` depends on the
  contract, never on this project — exactly how it depends on `IPositionRepository` rather than on
  `Dal`. `Api` references `Integration` only to register the implementation, which is the same
  reason it references `Dal`.
- **No package references.** `HttpClient`, `System.Net.Http.Json` and `System.Text.Json` are in the
  shared framework, and the base address, the timeout and the handler pipeline are configured by
  the typed client in `Api/Program.cs` — so where a service lives stays a configuration question
  and this project stays about the wire.
- **A failure leaves as a `Core` exception.** Everything that can go wrong — unreachable, timed
  out, a 500, an answer that does not deserialize — becomes one `UpstreamException` carrying the
  status the SPA should see. `DomainExceptionHandler` turns it into a problem document in the same
  place as `NotFoundException`; nothing is caught in a controller.
- **The sentence in that exception is read by a user.** It ends up in the status line of a form, so
  it is a sentence, not a stack trace and not a URL.
- **Nothing is mapped here beyond the wire.** A client returns the `Core` DTO. If an answer needs
  interpreting, that is `Bll`'s job.

## This project

`Integration.csproj` — net10.0 class library, references `Core`, no packages.

| Folder | Holds |
| --- | --- |
| `Ai/` | `DecomposeClient` — `POST /v0/decompose` on the Python app, behind `IDecomposeClient` |
| `Voyage/` | `VoyageClient` — `POST /v1/embeddings` on ai.mongodb.com, behind `IEmbeddingClient` |

### `DecomposeClient`

Posts `{ description, language }` and reads back `{ parts, constraints }` into `DecompositionDto`.
The Python route already translates the model's failures (429 rate limited, 502 refused or
unusable, 504 unreachable), so those two travel on unchanged; anything else — a 422 from a body the
`Bll` validator should have rejected first, a 404 from a wrong base address — is a 502, because it
is a failure of the call and not of what the user typed.

`Ai:BaseUrl` in `Api/appsettings.json` is where the app answers (`http://localhost:5300` by
default); `compose.override.yaml` overrides it with `Ai__BaseUrl` so the containerised API reaches
a uvicorn running on the host. The Python app is not a compose service — it needs Anthropic
credentials — so `POST /api/decompose` answers 504 until it is started by hand.

### `VoyageClient`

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
descriptions are written in three languages) and `Voyage:TimeoutSeconds` configure the typed client in
`Api/Program.cs`. **`Voyage:ApiKey` is not in `appsettings.json`**: it comes from user-secrets when
the API runs on the host, and from `VOYAGE_API_KEY` in the repository-root `.env` (see
`.env.example`) when it runs in Compose. Without it the call is a 401, which leaves as a 502 —
never as an empty result.

The two 401s are told apart, because they are answered differently. With no key configured
`Program.cs` sends no `Authorization` header at all, and the sentence says so
("no API key configured (Voyage:ApiKey)"); with one that Voyage rejects it says the key was
refused. Reporting a refusal to someone who never set a key sends them looking for the wrong
thing.
