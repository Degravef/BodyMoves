using Core.Entities;
using Core.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Dal.Repositories;

/// <inheritdoc cref="IPoseRepository"/>
public class PoseRepository(BodyMovesDbContext db) : IPoseRepository
{
    public async Task<IReadOnlyList<Pose>> GetAllAsync(CancellationToken ct = default) =>
        await db.Poses.AsNoTracking().OrderBy(p => p.Description).ToListAsync(ct);

    public Task<Pose?> GetAsync(string id, CancellationToken ct = default) =>
        db.Poses.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct);

    public Task<bool> ExistsAsync(string id, CancellationToken ct = default) =>
        db.Poses.AnyAsync(p => p.Id == id, ct);

    public async Task AddAsync(Pose pose, CancellationToken ct = default)
    {
        db.Poses.Add(pose);
        await db.SaveChangesAsync(ct);
    }

    public async Task UpdateAsync(Pose pose, CancellationToken ct = default)
    {
        db.Poses.Update(pose);
        await db.SaveChangesAsync(ct);
    }

    public async Task<bool> DeleteAsync(string id, CancellationToken ct = default) =>
        await db.Poses.Where(p => p.Id == id).ExecuteDeleteAsync(ct) > 0;
}
