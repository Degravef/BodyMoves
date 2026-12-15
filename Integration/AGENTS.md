# `Integration/` — the services outside the solution

`Integration.csproj` is where the backend talks to something that is not the backend. Today that is
one thing: the Python app of [`Ai/`](../Ai/AGENTS.md), reached over HTTP.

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
