# Backend (`Api/`, and the tiers around it)

The backend is a **3-tier + Core** solution: `Api → Bll → Dal → Core`, one-way, with `Core` depending on nothing at all. The rules are split one file per topic below — all of them apply to any backend change.

- @docs/tiers.md — the four projects of the chain, `Ai/` beside them, and the one-way dependency direction
- @docs/auth.md — ASP.NET Core Identity, and where `ApplicationUser` lives
- @docs/adding-tiers.md — how the tier projects were created and where their rules now live
- @docs/joint-limits.md — `Api/joints.json`: what each joint's flex / abd / twist turn about, which way, and how far

Each tier's own rules live next to it: [`Core/AGENTS.md`](../Core/AGENTS.md) (no packages, ever),
[`Dal/AGENTS.md`](../Dal/AGENTS.md) (EF Core, fluent mapping, migrations) and
[`Bll/AGENTS.md`](../Bll/AGENTS.md) (FluentValidation, thin controllers).
[`Ai/AGENTS.md`](../Ai/AGENTS.md) covers the one project beside the chain: the model calls, and
the services that are not ours.

## This project

`Api.csproj` — net10.0, `Microsoft.NET.Sdk.Web`, the HTTP entry point and the only composition root. Controllers, `Program.cs` DI wiring, the auth pipeline and the exception-to-status-code handler live here; nothing else does.

The `WeatherForecast` scaffold from `dotnet new webapi` is gone. What is there now:

| Folder | Holds |
| --- | --- |
| `Controllers/` | `PositionsController` (CRUD plus `POST /api/positions/reembed`), `PosesController`, `MovesController` (CRUD under `/api/…`), `LibraryController` (`GET /api/library` — the three lists in one document, which is what the SPA loads on start-up), `DecomposeController` (`POST /api/decompose`) and `JointsController` (`GET /api/joints` — the joint table, which the SPA reads before it bootstraps) |
| `Filters/` | `ValidationFilter` — runs the `Bll` validator for every bound argument that has one, so an action is only entered with a valid body |
| `Handlers/` | `DomainExceptionHandler` — `NotFoundException` → 404, `ConflictException` → 409, `ReadOnlyEntryException` → 403, `UpstreamException` → the status it carries (429 / 502 / 504), in one place |

`joints.json` sits next to `appsettings.json` and is the one other configuration file: the joint
table, inserted at the bottom of the configuration chain so everything above can override it. See
[`docs/joint-limits.md`](docs/joint-limits.md).

Routes live under `/api` because `Web/src/environments/environment.ts` points there; `ng serve` reaches
them through `Web/proxy.conf.json`, so the API needs no CORS policy.

```bash
docker compose up -d db                 # Postgres, see Dal/AGENTS.md
dotnet run --project Api/Api.csproj     # http://localhost:5210
dotnet build BodyMoves.slnx
```

### `POST /api/decompose`

The first three steps of pose generation, behind one route. It reads
`{ "description": "...", "language": "fr" | "en" | "nl" | null }` — what the inspector's
natural-description form sends — and answers with the description split per body part, each part
carrying the saved positions that already match it:

```json
{
  "parts": [{
    "part": "hand", "side": "right", "description": "Main droite fermée en poing.",
    "matches": [{
      "id": "user:…", "part": "hand", "name": "poing serré",
      "description": "Tous les doigts enroulés jusque sur la paume, le pouce par-dessus.",
      "similarity": 0.81
    }]
  }],
  "constraints": ["Posture gong bu."]
}
```

…plus `pose`, the best match of each part assembled into one:

```json
"pose": {
  "positionIds": ["user:…", "user:…"],
  "joints": { "spine": { "flex": 5 }, "elbow_R": { "flex": 115 }, "index_mcp_R": { "flex": 88 } }
}
```

An empty `matches` is the answer that means "nothing saved resembles this", and that part is
simply absent from `pose` — this step assembles, it does not generate, so the pose stays partial
until every part is covered. The joints come back **sided** (`elbow_R`), the shape a row of
`poses` has: a saved position's own joints are side-less because one entry serves both sides, and
composing puts the side back on. A side the description never named counts as both, and the torso
keeps its names unchanged.

The full pipeline this route is growing into is: decompose, match, generate what is missing,
recompose, check the joint and gravity constraints, loop. Steps one to three are here — the
recomposition is `Bll/PoseComposition.cs`, still a pure function because nothing is checked yet.
The orchestration lives in `Bll`, which is why matching is `IPositionMatchService` and not
something hung off the controller.

Two chains, both from `DecomposeService`:

| Step | Chain |
| --- | --- |
| split | `IDecomposeService` → `IDecomposeClient` (`Ai/Decompose/DecomposeClient`) → one Anthropic call |
| match | `IPositionMatchService` → `IEmbeddingClient` (`Ai/Voyage/VoyageClient`) for one batched call, then `IPositionRepository.FindNearestAsync` per part |

The SPA never calls either outside service directly, so it talks to one host and no credential
leaves the backend.

`Ai:Model` (`claude-haiku-4-5` by default), `Ai:MaxTokens` and `Ai:TimeoutSeconds` configure the
decomposition call in `Program.cs`. **`Ai:ApiKey` is not in `appsettings.json`** and is meant to
stay unset when the API runs on the host: left alone, the SDK resolves `ANTHROPIC_API_KEY` or an
`ant auth login` profile itself. Compose has no profile to resolve, so `compose.override.yaml`
passes `Ai__ApiKey` from the repository-root `.env`; without it the route answers 502.

`Voyage:Model`, `Voyage:TimeoutSeconds` and `Matching:MinSimilarity` / `Matching:MaxMatches` are
the other knobs. **A failing embedding fails the whole route** rather than answering with no
matches: a silent empty match is read downstream as "generate it", which pays a model call to
re-create a position that already exists — the exact cost this step exists to avoid.

`Matching:MinSimilarity` is **0** and `Matching:MaxMatches` **1** for now: no real threshold, and
the composition takes the nearest neighbour of each part because nothing yet can generate the
rest. Note 0 is not quite "no threshold" — cosine similarity runs from -1 to 1, so a part whose
nearest neighbour points away from it still comes back empty; `-1` is the value that keeps
everything. Raise the threshold once there is something to compare against, and err high: a wrong
reuse is a wrong pose, a miss is only a generation.

It is tuned by turning it off. Set it to 0 for a run: every part then comes back with its nearest
neighbours and their scores, the SPA panel shows them, and the threshold is read off those
numbers. `appsettings.json` holds the default, and the environment overrides it under the name
ASP.NET gives it — the same variable in both run modes, so there is one name to remember:

```bash
Matching__MinSimilarity=0 dotnet run --project Api/Api.csproj   # on the host
Matching__MinSimilarity=0 docker compose up api                 # in Compose
```

`compose.override.yaml` forwards `Matching__MinSimilarity` and `Matching__MaxMatches` into the
container, so the repository-root `.env` works too (see `.env.example`). They are written there
with their defaults spelled out rather than left blank: Compose cannot leave a mapped variable
unset, and an empty string is not a `double` — the binder would throw at start-up.

### `POST /api/positions/reembed`

The one-shot that gives an embedding to the positions saved before the column existed. Answers
`{ "embedded": n }`; a second run answers 0, because a position written since is embedded as it is
written — and refuses to be written if it cannot be. Run it once after the migration:

```bash
curl -X POST http://localhost:5210/api/positions/reembed
```

The connection string is `ConnectionStrings:BodyMoves` in `appsettings.json`; `compose.yaml` overrides it
with `ConnectionStrings__BodyMoves` so the containerised API reaches the database as `db` rather than
`localhost`. Migrations are **not** applied on start-up — run `dotnet ef database update` yourself.
