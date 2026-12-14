# Tiers and dependency direction

The backend is a **3-tier + Core** solution. Four projects, one folder each at the repository root:

| Project | Role | References |
| --- | --- | --- |
| `Core/` | Contract layer — shared types only, **no behaviour** | *nothing* |
| `Dal/` | Data access — EF Core, Identity stores, repositories | `Core` |
| `Bll/` | Business logic — services, validation, mapping | `Dal`, `Core` |
| `Api/` | Presentation — controllers, auth pipeline, DI composition | `Bll`, `Dal`, `Core` |

Dependency direction is one-way: `Api → Bll → Dal → Core`. Never add a reference that points back up (no `Core → Dal`, no `Dal → Bll`, no `Bll → Api`).

`Api` references `Dal` only to register the `DbContext` and Identity in `Program.cs` — controllers talk to `Bll` services through `Core` interfaces, never to a repository or `DbContext` directly.

`Ai/` and `Web/` sit outside the tiers; `Ai` may reference `Core` but nothing else backend-side.
