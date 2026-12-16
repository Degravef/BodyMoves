# `Dal/` — EF Core, mapping via `IEntityTypeConfiguration<T>`

- Every entity gets one configuration class in `Dal/Configurations/`, named `<Entity>Configuration`, implementing `IEntityTypeConfiguration<T>`. Keys, lengths, required-ness, indexes, relationships, delete behaviour and seeding all live there.
- **No data annotations on Core entities** and no mapping code inline in `OnModelCreating` — annotations would mean a package reference in `Core`, which is forbidden. Fluent configuration is what keeps `Core` clean.
- `OnModelCreating` only chains configuration discovery:

  ```csharp
  protected override void OnModelCreating(ModelBuilder builder)
  {
      base.OnModelCreating(builder);  // required: Identity's own mapping
      builder.ApplyConfigurationsFromAssembly(typeof(BodyMovesDbContext).Assembly);
  }
  ```

- The `DbContext`, migrations (`Dal/Migrations/`) and repository implementations stay in `Dal`. Repositories return Core entities or Core DTOs — never `IQueryable` leaking out of the tier.

## This project

`Dal.csproj` — net10.0 class library, references `Core`, carries `Npgsql.EntityFrameworkCore.PostgreSQL`
and `Pgvector.EntityFrameworkCore`.

`BodyMovesDbContext` maps three tables, one per kind of entry in the Positions tab:

| Table | Columns |
| --- | --- |
| `positions` | `id`, `part` (hand / arm / leg / foot / torso), `name`, `description`, `joints` **jsonb**, `embedding` **vector(1024)**, nullable |
| `poses` | `id`, `name`, `joints` **jsonb**, `root` **jsonb** |
| `moves` | `id`, `name`, `steps` **jsonb** |

### The `builtin:` rows

22 positions, 8 poses and one move ship with the app. The `SeedBuiltins` migration inserts them,
generated from **`Dal/Seed/builtins.json`** — that file is what to edit, and a change there is a
new migration, because an applied one never changes. Their embeddings are left null on purpose:
`POST /api/positions/reembed` fills them, and a migration has no business calling a paid service.

They are ordinary rows; what keeps them read-only is `Bll/Builtins.cs`, not the schema. The one
write they accept is a built-in position's `description`, because that is the text the matching
step searches against and freezing it would mean a migration for every wording.

`part` is guarded by a check constraint as well as by the validator in `Bll`, so a bad row cannot be
written around the API. A move's steps reference a pose by id but are deliberately **not** a foreign key:
a step may name a built-in pose, which lives in the SPA and has no row — `SaveMoveValidator` checks the
ones that do.

### Channel names inside the `jsonb`

Every joint has the same three channels — `flex`, `abd`, `twist` — because the whole skeleton is
described by one configuration file now (`Api/joints.json`, see
[`Api/docs/joint-limits.md`](../Api/docs/joint-limits.md)). The names joints used to carry in their
own vocabulary are renamed onto it by the `RenameChannelsToFlexAbdTwist` migration: `bend`, `dev`,
`inv`, `spread` and `elev` become `abd`, `protract` becomes `twist`. No rotation moves — only the
key does — and `Down` puts each one back, keyed on the joint it belongs to. It rewrites the
`builtin:` rows too: `SeedBuiltins` is applied and so still writes the old names, and this is what
corrects them.

`name` is the short label (60), `description` is prose about the position (500) and exists on
`positions` only. The column was called `description` and held the name until the
`RenameDescriptionToNameAndAddDescription` migration — which is a `RenameColumn`, not a drop and
re-add, so the text saved before it stayed with the name. EF scaffolds that pair the other way
round; the migration is hand-corrected and says so.

### `positions.embedding`

The name and the description as one vector, so that a part description coming out of a
decomposition can be matched against a saved position without the two using the same words. `Core` holds a plain `float[]`; the
conversion to pgvector's own type is a value converter in `PositionConfiguration`, the same split
as `Joints`, which is a `string` there and `jsonb` here. A converted array also needs a
`ValueComparer`, or EF compares references and misses a vector written in place.

`OnModelCreating` declares `HasPostgresExtension("vector")` — a property of the database rather
than of one entity, which is why it is the one mapping line not in a configuration class. The
migration turns it into `CREATE EXTENSION`, so **the image has to carry pgvector**: `compose.yaml`
runs `pgvector/pgvector:pg18`, not the stock `postgres:18`.

**There is no vector index, deliberately.** HNSW pays for itself in the tens of thousands of rows;
a library of this size is an exact scan of a few hundred vectors behind the `ix_positions_part`
filter, which is both quicker to reach and exact rather than approximate. Adding one later is a
one-line migration and changes no code.

`FindNearestAsync` is raw SQL and not LINQ: the property reaches the provider through a value
converter, and EF cannot translate a distance operator across one. `<=>` is cosine distance, so
`1 - (a <=> b)` is cosine similarity. Rows with no embedding are excluded rather than ranked last —
they are unknown, not distant — and `POST /api/positions/reembed` is what empties that set after
this migration.

The database itself runs in the `db` service of `compose.yaml` (Postgres 18, pgvector image).

```bash
docker compose up -d db
export DOTNET_ROOT=~/.dotnet DOTNET_ROLL_FORWARD=LatestMajor   # dotnet-ef needs both on this machine
dotnet ef migrations add <Name> -p Dal/Dal.csproj -s Api/Api.csproj -o Migrations
dotnet ef database update   -p Dal/Dal.csproj -s Api/Api.csproj
```
