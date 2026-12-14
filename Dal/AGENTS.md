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

`Dal.csproj` — net10.0 class library, references `Core`, carries `Npgsql.EntityFrameworkCore.PostgreSQL`.

`BodyMovesDbContext` maps three tables, one per kind of entry in the Positions tab:

| Table | Columns |
| --- | --- |
| `positions` | `id`, `part` (hand / arm / leg / foot / torso), `description`, `joints` **jsonb** |
| `poses` | `id`, `description`, `joints` **jsonb**, `root` **jsonb** |
| `moves` | `id`, `description`, `steps` **jsonb** |

`part` is guarded by a check constraint as well as by the validator in `Bll`, so a bad row cannot be
written around the API. A move's steps reference a pose by id but are deliberately **not** a foreign key:
a step may name a built-in pose, which lives in the SPA and has no row — `SaveMoveValidator` checks the
ones that do.

The database itself runs in the `db` service of `compose.yaml` (Postgres 18).

```bash
docker compose up -d db
export DOTNET_ROOT=~/.dotnet DOTNET_ROLL_FORWARD=LatestMajor   # dotnet-ef needs both on this machine
dotnet ef migrations add <Name> -p Dal/Dal.csproj -s Api/Api.csproj -o Migrations
dotnet ef database update   -p Dal/Dal.csproj -s Api/Api.csproj
```
