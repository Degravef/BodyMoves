using Core.Entities;
using Core.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Dal.Repositories;

/// <inheritdoc cref="IPositionRepository"/>
public class PositionRepository(BodyMovesDbContext db) : IPositionRepository
{
    public async Task<IReadOnlyList<Position>> GetAllAsync(string? part = null, CancellationToken ct = default) =>
        await db.Positions
                .AsNoTracking()
                .Where(p => part == null || p.Part == part)
                .OrderBy(p => p.Part).ThenBy(p => p.Description)
                .ToListAsync(ct);

    public Task<Position?> GetAsync(string id, CancellationToken ct = default) =>
        db.Positions.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct);

    public Task<bool> ExistsAsync(string id, CancellationToken ct = default) =>
        db.Positions.AnyAsync(p => p.Id == id, ct);

    public async Task AddAsync(Position position, CancellationToken ct = default)
    {
        db.Positions.Add(position);
        await db.SaveChangesAsync(ct);
    }

    public async Task UpdateAsync(Position position, CancellationToken ct = default)
    {
        db.Positions.Update(position);
        await db.SaveChangesAsync(ct);
    }

    public async Task<bool> DeleteAsync(string id, CancellationToken ct = default) =>
        await db.Positions.Where(p => p.Id == id).ExecuteDeleteAsync(ct) > 0;
}
