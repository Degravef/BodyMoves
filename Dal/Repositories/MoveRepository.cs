using Core.Entities;
using Core.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Dal.Repositories;

/// <inheritdoc cref="IMoveRepository"/>
public class MoveRepository(BodyMovesDbContext db) : IMoveRepository
{
    public async Task<IReadOnlyList<Move>> GetAllAsync(CancellationToken ct = default) =>
        await db.Moves.AsNoTracking().OrderBy(m => m.Description).ToListAsync(ct);

    public Task<Move?> GetAsync(string id, CancellationToken ct = default) =>
        db.Moves.AsNoTracking().FirstOrDefaultAsync(m => m.Id == id, ct);

    public Task<bool> ExistsAsync(string id, CancellationToken ct = default) =>
        db.Moves.AnyAsync(m => m.Id == id, ct);

    public async Task AddAsync(Move move, CancellationToken ct = default)
    {
        db.Moves.Add(move);
        await db.SaveChangesAsync(ct);
    }

    public async Task UpdateAsync(Move move, CancellationToken ct = default)
    {
        db.Moves.Update(move);
        await db.SaveChangesAsync(ct);
    }

    public async Task<bool> DeleteAsync(string id, CancellationToken ct = default) =>
        await db.Moves.Where(m => m.Id == id).ExecuteDeleteAsync(ct) > 0;
}
