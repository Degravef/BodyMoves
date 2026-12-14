using Core.Entities;

namespace Core.Interfaces;

/// <summary>Rows of the <c>moves</c> table.</summary>
public interface IMoveRepository
{
    Task<IReadOnlyList<Move>> GetAllAsync(CancellationToken ct = default);
    Task<Move?> GetAsync(string id, CancellationToken ct = default);
    Task<bool> ExistsAsync(string id, CancellationToken ct = default);
    Task AddAsync(Move move, CancellationToken ct = default);
    Task UpdateAsync(Move move, CancellationToken ct = default);
    Task<bool> DeleteAsync(string id, CancellationToken ct = default);
}
