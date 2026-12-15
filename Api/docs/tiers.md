# Tiers and dependency direction

The backend is a **3-tier + Core** solution. Four projects in the chain, one folder each at the repository root:

| Project | Role | References |
| --- | --- | --- |
| `Core/` | Contract layer — shared types only, **no behaviour** | *nothing* |
| `Dal/` | Data access — EF Core, Identity stores, repositories | `Core` |
| `Bll/` | Business logic — services, validation, mapping | `Dal`, `Core` |
| `Api/` | Presentation — controllers, auth pipeline, DI composition | `Bll`, `Dal`, `Core`, `Integration` |

One project sits beside them rather than inside the chain:

| Project | Role | References |
| --- | --- | --- |
| `Integration/` | The services **outside** the solution — HTTP clients, nothing else | `Core` |

Dependency direction is one-way: `Api → Bll → Dal → Core`. Never add a reference that points back up (no `Core → Dal`, no `Dal → Bll`, no `Bll → Api`).

`Api` references `Dal` only to register the `DbContext` and Identity in `Program.cs` — controllers talk to `Bll` services through `Core` interfaces, never to a repository or `DbContext` directly. It references `Integration` for the same reason and in the same one place: `Bll` calls an outside service through a `Core` interface (`IDecomposeClient`), so **no `Bll → Integration` reference exists**, exactly as there is no `Bll → Dal` reference for the repositories it uses. See [`Integration/AGENTS.md`](../../Integration/AGENTS.md).

`Ai/` and `Web/` sit outside the tiers; `Ai` may reference `Core` but nothing else backend-side. The Python app under `Ai/api/` is not referenced at all — it is reached over HTTP, from `Integration` and from nowhere else.
