# Backend (`Api/`, and the tiers around it)

The backend is a **3-tier + Core** solution: `Api → Bll → Dal → Core`, one-way, with `Core` depending on nothing at all. The rules are split one file per topic below — all of them apply to any backend change.

- @docs/tiers.md — the four projects and the one-way dependency direction
- @docs/auth.md — ASP.NET Core Identity, and where `ApplicationUser` lives
- @docs/adding-tiers.md — how the tier projects were created and where their rules now live

Each tier's own rules live next to it: [`Core/AGENTS.md`](../Core/AGENTS.md) (no packages, ever),
[`Dal/AGENTS.md`](../Dal/AGENTS.md) (EF Core, fluent mapping, migrations) and
[`Bll/AGENTS.md`](../Bll/AGENTS.md) (FluentValidation, thin controllers).

## This project

`Api.csproj` — net10.0, `Microsoft.NET.Sdk.Web`, the HTTP entry point and the only composition root. Controllers, `Program.cs` DI wiring, the auth pipeline and the exception-to-status-code handler live here; nothing else does.

The `WeatherForecast` scaffold from `dotnet new webapi` is gone. What is there now:

| Folder | Holds |
| --- | --- |
| `Controllers/` | `PositionsController`, `PosesController`, `MovesController` (CRUD under `/api/…`) and `LibraryController` (`GET /api/library` — the three lists in one document, which is what the SPA loads on start-up) |
| `Filters/` | `ValidationFilter` — runs the `Bll` validator for every bound argument that has one, so an action is only entered with a valid body |
| `Handlers/` | `DomainExceptionHandler` — `NotFoundException` → 404, `ConflictException` → 409, in one place |

Routes live under `/api` because `Web/src/environments/environment.ts` points there; `ng serve` reaches
them through `Web/proxy.conf.json`, so the API needs no CORS policy.

```bash
docker compose up -d db                 # Postgres, see Dal/AGENTS.md
dotnet run --project Api/Api.csproj     # http://localhost:5210
dotnet build BodyMoves.slnx
```

The connection string is `ConnectionStrings:BodyMoves` in `appsettings.json`; `compose.yaml` overrides it
with `ConnectionStrings__BodyMoves` so the containerised API reaches the database as `db` rather than
`localhost`. Migrations are **not** applied on start-up — run `dotnet ef database update` yourself.
