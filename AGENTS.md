# BodyMoves

Solution-wide rules only. Everything project-specific lives next to the project and loads when you work there.

| Where you are working | Read |
| --- | --- |
| `Api/` | [`Api/AGENTS.md`](Api/AGENTS.md) → `Api/docs/*.md` |
| `Core/` · `Dal/` · `Bll/` | that tier's own [`Core/AGENTS.md`](Core/AGENTS.md) · [`Dal/AGENTS.md`](Dal/AGENTS.md) · [`Bll/AGENTS.md`](Bll/AGENTS.md), plus `Api/AGENTS.md` for the cross-tier rules |
| `Ai/` | [`Ai/AGENTS.md`](Ai/AGENTS.md) — the model calls, and the services outside the solution |
| `Web/` | [`Web/AGENTS.md`](Web/AGENTS.md) (Angular v22 rules + the repo-specific block at the end) |

In short: the backend is **3-tier + Core** (`Api → Bll → Dal → Core`, one-way, `Core` depends on nothing), auth is **ASP.NET Core Identity**, EF mapping is **`IEntityTypeConfiguration<T>`** only, validation is **FluentValidation** only. The reasoning and the edge cases are in `Api/docs/` and in each tier's own `AGENTS.md`.

What the skeleton may do is configuration: `Api/joints.json` gives every joint a `flex`, an `abd`
and a `twist`, each with the axis it turns about, which way is positive and how far it goes —
`min` = `max` = 0 meaning the joint has no such channel and the user cannot touch it. The SPA reads
the table from `GET /api/joints` before it bootstraps. See
[`Api/docs/joint-limits.md`](Api/docs/joint-limits.md).

`Ai/` sits beside `Dal/` rather than above it: it is the other way out of the solution. `Dal` reaches the database, `Ai` reaches a model — Anthropic for the decomposition, Voyage for the embeddings. Both are addressed through a `Core` interface, so `Bll` references neither.

The saved entries of the Positions tab live in Postgres (the `db` service of `compose.yaml`), one table per kind — `positions` carries the body part, `poses` the root offset, `moves` the steps; the entry itself is a `jsonb` column in each. The SPA reads them through `GET /api/library` and writes them back one entry at a time.

## Layout

`BodyMoves.slnx` (XML solution format, **not** classic `.sln`) declares one solution folder per project, plus `/_SolutionItems/` for `compose.yaml` and `.gitignore`:

- `/Api/` — `Api.csproj` (net10.0, `Microsoft.NET.Sdk.Web`), the HTTP entry point and composition root; `joints.json` beside `appsettings.json` holds the joint table.
- `/Bll/` — `Bll.csproj` (net10.0), services and FluentValidation validators.
- `/Core/` — `Core.csproj` (net10.0), entities, DTOs, interfaces; no packages, no project references.
- `/Dal/` — `Dal.csproj` (net10.0), the `DbContext`, the fluent configurations, the repositories and `Migrations/`.
- `/Ai/` — `Ai.csproj` (net10.0 class library), the model calls: the Anthropic SDK behind `IDecomposeClient`, the Voyage embeddings behind `IEmbeddingClient`. A library and nothing else — there is no entry point on this side, `Bll` calls into it.
- `/Web/` — holds **both** `Web.csproj` (net10.0) and an Angular 22 SPA at the same directory level. `package.json`, `angular.json` and `src/` sit next to the csproj.

See [`Api/docs/adding-tiers.md`](Api/docs/adding-tiers.md) for how the tier projects were created.

Add projects with `dotnet sln BodyMoves.slnx add <path>` rather than hand-editing the slnx.

## .NET

```bash
dotnet build BodyMoves.slnx
dotnet test
dotnet run --project Api/Api.csproj
dotnet run --project Web/Web.csproj
dotnet format
```

## Dev mode in Docker

`compose.override.yaml` is merged into `compose.yaml` automatically, so one command brings up the
whole stack — Postgres, the API under `dotnet watch`, and the Angular dev server — with both the
`Api/`/`Bll/`/`Dal/`/`Core/`/`Ai/` sources and `Web/` bind-mounted, so an edit on the host reloads inside
the container:

```bash
docker compose up --build        # http://localhost:4200 SPA · :5210 API · :5432 Postgres
docker compose -f compose.yaml up   # base file alone: built image, no dev wiring
```

`POST /api/decompose` needs credentials — Anthropic for the split, Voyage for the matching. Both
come from the repository-root `.env` (see `.env.example`), which Compose substitutes into
`Ai__ApiKey` and `Voyage__ApiKey`. Without them that one route answers 502; nothing else in the
stack cares.

A one-shot `migrate` service runs `dotnet ef database update` and has to exit 0 before `api` starts,
so a clean checkout works on the first `up`. The containers keep their own `bin/obj` and
`node_modules` in anonymous/named volumes — the host's are built for macOS and would break the Linux
containers. `Web/proxy.conf.docker.json` points `/api` at the `api` service; `Web/proxy.conf.json`
still points at `http://localhost:5210` for the host-side `npm start` flow.

Running the API on the host instead needs the database up:

```bash
docker compose up -d db                 # Postgres 18 on localhost:5432
export DOTNET_ROOT=~/.dotnet DOTNET_ROLL_FORWARD=LatestMajor   # dotnet-ef needs both on this machine
dotnet ef database update -p Dal/Dal.csproj -s Api/Api.csproj
```

The SDK in use is a .NET 11 preview (`dotnet --version` → 11.0.100-preview.5); builds emit NETSDK1057 as a result.

## How these docs are organised

- One `CLAUDE.md`/`AGENTS.md` pair per directory. `CLAUDE.md` is a pointer that `@`-imports its sibling `AGENTS.md`, so the content has exactly one home and the two cannot drift.
- `Web/` is the exception: both of its files are generated by `ng generate ai-config` (Angular CLI 22.3.1) and are therefore kept as identical copies. Regenerate with `npx ng generate ai-config --tool claude-code --tool open-ai-codex --force` after an Angular major upgrade, then re-apply the delimited repo-specific block at the end of each.
- Long sections get their own file under `<project>/docs/` and are pulled in with `@` imports from that project's `AGENTS.md`. Add a topic file rather than growing an existing one.
