using Core.Entities;

namespace Core.Interfaces;

/// <summary>Rows of the <c>poses</c> table.</summary>
public interface IPoseRepository
{
    Task<IReadOnlyList<Pose>> GetAllAsync(CancellationToken ct = default);
    Task<Pose?> GetAsync(string id, CancellationToken ct = default);
    Task<bool> ExistsAsync(string id, CancellationToken ct = default);
    Task AddAsync(Pose pose, CancellationToken ct = default);
    Task UpdateAsync(Pose pose, CancellationToken ct = default);
    Task<bool> DeleteAsync(string id, CancellationToken ct = default);
}
