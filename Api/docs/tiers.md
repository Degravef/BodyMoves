# Tiers and dependency direction

The backend is a **3-tier + Core** solution. Four projects in the chain, one folder each at the repository root:

| Project | Role | References |
| --- | --- | --- |
| `Core/` | Contract layer — shared types only, **no behaviour** | *nothing* |
| `Dal/` | Data access — EF Core, Identity stores, repositories | `Core` |
| `Bll/` | Business logic — services, validation, mapping | `Dal`, `Core` |
| `Api/` | Presentation — controllers, auth pipeline, DI composition | `Bll`, `Dal`, `Core`, `Ai` |

One project sits beside them rather than inside the chain:

| Project | Role | References |
| --- | --- | --- |
| `Ai/` | The model calls — the Anthropic SDK and the Voyage HTTP client, nothing else | `Core` |

Dependency direction is one-way: `Api → Bll → Dal → Core`. Never add a reference that points back up (no `Core → Dal`, no `Dal → Bll`, no `Bll → Api`).

`Api` references `Dal` only to register the `DbContext` and Identity in `Program.cs` — controllers talk to `Bll` services through `Core` interfaces, never to a repository or `DbContext` directly. It references `Ai` for the same reason and in the same one place: `Bll` calls an outside service through a `Core` interface (`IDecomposeClient`), so **no `Bll → Ai` reference exists**, exactly as there is no `Bll → Dal` reference for the repositories it uses. See [`Ai/AGENTS.md`](../../Ai/AGENTS.md).

`Ai/` and `Web/` sit outside the tiers; `Ai` references `Core` and its own packages, and nothing else backend-side. It is a class library with no entry point of its own: `Bll` calls into it and `Api` registers it, and that is the only way it runs.
