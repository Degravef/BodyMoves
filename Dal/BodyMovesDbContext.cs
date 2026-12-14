using Microsoft.EntityFrameworkCore;
using Core.Entities;

namespace Dal;

/// <summary>
/// The BodyMoves database: the saved positions, whole-body poses and moves of the Positions tab.
///
/// Mapping lives in <c>Dal/Configurations/</c>, one <c>IEntityTypeConfiguration&lt;T&gt;</c> per entity —
/// never as annotations on the <c>Core</c> entities, which carry no packages at all.
/// </summary>
public class BodyMovesDbContext(DbContextOptions<BodyMovesDbContext> options) : DbContext(options)
{
    public DbSet<Position> Positions => Set<Position>();
    public DbSet<Pose> Poses => Set<Pose>();
    public DbSet<Move> Moves => Set<Move>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.ApplyConfigurationsFromAssembly(typeof(BodyMovesDbContext).Assembly);
    }
}
