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

    /// <summary>
    /// The positions of one part whose description sits closest to <paramref name="embedding"/>,
    /// best first, keeping only those at or above <paramref name="minSimilarity"/>.
    ///
    /// The part is an exact filter and not a hint: a hand is never an answer for an arm, however
    /// alike the two descriptions read. Rows without an embedding are skipped rather than ranked
    /// last — they are unknown, not distant.
    /// </summary>
    Task<IReadOnlyList<PositionNeighbour>> FindNearestAsync(
        string part,
        float[] embedding,
        int limit,
        double minSimilarity,
        CancellationToken ct = default);

    /// <summary>Every position still without an embedding — what the backfill has left to do.</summary>
    Task<IReadOnlyList<Position>> GetWithoutEmbeddingAsync(CancellationToken ct = default);

    /// <summary>
    /// Writes an embedding onto each of the given ids, in one round-trip. Nothing else on those
    /// rows is touched, so a backfill cannot overwrite a description edited meanwhile.
    /// </summary>
    Task SetEmbeddingsAsync(
        IReadOnlyDictionary<string, float[]> embeddingsById,
        CancellationToken ct = default);
}
