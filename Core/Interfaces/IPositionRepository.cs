using Core.Entities;

namespace Core.Interfaces;

/// <summary>Rows of the <c>positions</c> table. Implemented in <c>Dal</c>; never returns IQueryable.</summary>
public interface IPositionRepository
{
    Task<IReadOnlyList<Position>> GetAllAsync(string? part = null, CancellationToken ct = default);
    Task<Position?> GetAsync(string id, CancellationToken ct = default);
    Task<bool> ExistsAsync(string id, CancellationToken ct = default);
    Task AddAsync(Position position, CancellationToken ct = default);
    Task UpdateAsync(Position position, CancellationToken ct = default);
    Task<bool> DeleteAsync(string id, CancellationToken ct = default);
}
