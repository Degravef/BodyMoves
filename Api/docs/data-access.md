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
