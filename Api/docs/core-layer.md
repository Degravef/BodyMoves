# `Core/` — no dependencies, at all

`Core.csproj` carries **zero** `PackageReference` and **zero** `ProjectReference`. It compiles against the BCL and nothing more. That is the invariant everything else is arranged around; if a change to `Core` needs a package, the change belongs in another tier.

Core contains only:

- **entities** — plain classes, POCOs, no attributes, no EF/Identity/serialization types
- **enums**
- **interfaces** — repository and service contracts, implemented in `Dal` / `Bll`
- **DTOs** — the shapes crossing tier boundaries and the wire
- **constants**
- **exceptions** — domain exceptions the upper tiers translate into HTTP results

No `DbContext`, no `IdentityUser`, no `[Required]`, no `[JsonPropertyName]`, no FluentValidation validators, no `IServiceCollection` extensions. Those all drag packages in.

The two rules that keep this true in practice are fluent EF mapping (see `data-access.md`) and FluentValidation (see `validation.md`) — both exist so no attribute from another package ever lands on a Core type.
