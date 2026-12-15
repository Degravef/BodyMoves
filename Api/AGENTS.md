# Backend (`Api/`, and the tiers around it)

The backend is a **3-tier + Core** solution: `Api → Bll → Dal → Core`, one-way, with `Core` depending on nothing at all. The rules are split one file per topic below — all of them apply to any backend change.

- @docs/tiers.md — the four projects of the chain, `Integration/` beside them, and the one-way dependency direction
- @docs/auth.md — ASP.NET Core Identity, and where `ApplicationUser` lives
- @docs/adding-tiers.md — how the tier projects were created and where their rules now live

Each tier's own rules live next to it: [`Core/AGENTS.md`](../Core/AGENTS.md) (no packages, ever),
[`Dal/AGENTS.md`](../Dal/AGENTS.md) (EF Core, fluent mapping, migrations) and
[`Bll/AGENTS.md`](../Bll/AGENTS.md) (FluentValidation, thin controllers).
[`Integration/AGENTS.md`](../Integration/AGENTS.md) covers the one project beside the chain: the
HTTP clients of the services that are not ours.

## This project

`Api.csproj` — net10.0, `Microsoft.NET.Sdk.Web`, the HTTP entry point and the only composition root. Controllers, `Program.cs` DI wiring, the auth pipeline and the exception-to-status-code handler live here; nothing else does.

The `WeatherForecast` scaffold from `dotnet new webapi` is gone. What is there now:

| Folder | Holds |
| --- | --- |
| `Controllers/` | `PositionsController`, `PosesController`, `MovesController` (CRUD under `/api/…`), `LibraryController` (`GET /api/library` — the three lists in one document, which is what the SPA loads on start-up) and `DecomposeController` (`POST /api/decompose`) |
| `Filters/` | `ValidationFilter` — runs the `Bll` validator for every bound argument that has one, so an action is only entered with a valid body |
| `Handlers/` | `DomainExceptionHandler` — `NotFoundException` → 404, `ConflictException` → 409, `UpstreamException` → the status it carries (429 / 502 / 504), in one place |

Routes live under `/api` because `Web/src/environments/environment.ts` points there; `ng serve` reaches
them through `Web/proxy.conf.json`, so the API needs no CORS policy.

```bash
docker compose up -d db                 # Postgres, see Dal/AGENTS.md
dotnet run --project Api/Api.csproj     # http://localhost:5210
dotnet build BodyMoves.slnx
```

### `POST /api/decompose`

The front door of the Python app of [`Ai/`](../Ai/AGENTS.md). It reads
`{ "description": "...", "language": "fr" | "en" | "nl" | null }` — what the inspector's
natural-description form sends — and answers with the description split in two:
`{ "parts": [{ "part", "side", "description" }], "constraints": ["..."] }`.

The chain is `DecomposeController → IDecomposeService` (`Bll/Services/DecomposeService`) →
`IDecomposeClient` (`Integration/Ai/DecomposeClient`) → `POST /v0/decompose`. The SPA never calls
the Python app directly, so it talks to one host and the Anthropic credentials stay backend-side.

`Ai:BaseUrl` (`http://localhost:5300` by default) and `Ai:TimeoutSeconds` configure the typed
client in `Program.cs`. The Python app is **not** a compose service — it needs credentials and is
started by hand — so the route answers 504 until `uvicorn app.main:app --port 5300` is running in
`Ai/api/`; `compose.override.yaml` points the containerised API at the host for that.

The connection string is `ConnectionStrings:BodyMoves` in `appsettings.json`; `compose.yaml` overrides it
with `ConnectionStrings__BodyMoves` so the containerised API reaches the database as `db` rather than
`localhost`. Migrations are **not** applied on start-up — run `dotnet ef database update` yourself.
