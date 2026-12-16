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

## This project

`Core.csproj` — net10.0 class library, no packages, no project references.

| Folder | Holds |
| --- | --- |
| `Constants/` | `BodyParts` (hand, arm, leg, foot, torso), `Sides` and `Languages` (the wire values the decomposition uses), `LibraryFormat` (the `kungfu-positions` envelope, `MaxName` 60 and `MaxDescription` 500), and `Embeddings` (the vector width every tier has to agree on, plus `EmbeddingKind`) |
| `Entities/` | `Position`, `Pose`, `Move` — the rows of the three tables |
| `Dtos/` | the wire shapes, plus `LibraryDto` (the three lists under one envelope), the decomposition ones (`DecomposeDescriptionDto`, `DecompositionDto`, `PartDescriptionDto`) and the matching ones (`PositionMatchDto`, `PartMatchesDto`, `MatchedDecompositionDto`) |
| `Interfaces/` | one repository and one service contract per entity, plus `ILibraryService`, `IDecomposeService`, `IPositionMatchService`, `IEmbeddingBackfillService` (implemented in `Bll`) and `IDecomposeClient`, `IEmbeddingClient` (implemented in `Ai`) |
| `Options/` | `MatchingOptions` (the similarity threshold and how many neighbours a part comes back with), `DecomposeOptions` (the model, the token cap and the timeout of the decomposition call) and `JointOptions` / `ChannelOptions` (what a joint's flex, abd and twist turn about, which way and how far — see [`Api/docs/joint-limits.md`](../Api/docs/joint-limits.md)). Plain records, bound from configuration in `Api/Program.cs` and handed down: no tier below `Api` reads settings, because reading them needs a package |
| `Exceptions/` | `NotFoundException`, `ConflictException` — turned into 404 / 409 by `Api` — `ReadOnlyEntryException` (403, a `builtin:` entry) and `UpstreamException`, which carries the status a failing outside service should be reported as |

The two decomposition interfaces are the pattern worth copying: a service contract for the tier
above and a client contract for the tier beside, both declared here, so `Bll` can call an outside
service without referencing the project that reaches it.

An entry's text is two fields, and they are not interchangeable. `Name` is the short label the
list shows — a reference token meant to be reused inside a longer description ("bras tendu, poing
serré"). `Description`, on `Position` only, is what the position actually is in words ("tous les
doigts enroulés jusque sur la paume, le pouce par-dessus"); it is the half that carries meaning,
and it is the same register as a part description coming out of a decomposition, which is what
gets searched with. `Pose` and `Move` carry a `Name` and nothing else.

Both sides of the wire now spell them the same way, so `Web/src/app/services/library-api.ts` has
no translation layer left — it used to rename `description` to `name` on every entry.

`Position.Embedding` follows the same rule as the `jsonb` payloads below: it is a plain
`float[]`, and only `Dal` knows it is a `vector(1024)` column. Its width is
`Constants.Embeddings.Dimensions` rather than a setting, because it is baked into the column —
changing it is a migration, not a configuration change. The text embedded is the name and the
description together (`Bll/EmbeddingText.cs`, one place so a write and a backfill cannot disagree);
with no description it falls back to the name alone, which is what a row saved before the column
existed has.

The `jsonb` payloads are modelled twice on purpose: entities carry the raw JSON **text** (a `string`, so
`Core` needs no serializer), DTOs carry a `JsonElement` so the API emits real JSON rather than an escaped
string. `System.Text.Json` ships in the BCL, so neither breaks the no-packages rule. `Bll/Json.cs` is the
only place that converts between the two.

Entry ids are the ones the SPA generates (`user:…`). They are the primary keys, so re-importing an
exported file updates the same rows instead of duplicating them.

`builtin:` ids are the entries that ship with the app. They used to live in the SPA's own source
and never reach the database; since the `SeedBuiltins` migration they are rows like any other,
which is what lets the matching step search them — a table compiled into the SPA could never be.
The prefix is still reserved: the validators reject it on anything coming in, so a user entry can
never wear one, and `Bll/Builtins.cs` is where the one write they accept is decided.
