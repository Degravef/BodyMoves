using Core.Entities;
using Core.Interfaces;
using Microsoft.EntityFrameworkCore;
using Pgvector;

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

    /// <summary>
    /// Raw SQL rather than LINQ: <c>Embedding</c> reaches the provider through a value converter,
    /// and EF cannot translate a distance operator across one. It is also the clearer statement of
    /// what happens — <c>&lt;=&gt;</c> is cosine distance, so <c>1 - (a &lt;=&gt; b)</c> is cosine
    /// similarity, and with no vector index this is an exact scan of the rows of one part.
    /// </summary>
    public async Task<IReadOnlyList<PositionNeighbour>> FindNearestAsync(
        string part,
        float[] embedding,
        int limit,
        double minSimilarity,
        CancellationToken ct = default)
    {
        var vector = new Vector(embedding);

        var nearest = await db.Database
            .SqlQuery<Neighbour>($"""
                SELECT id AS "Id", 1 - (embedding <=> {vector}) AS "Similarity"
                FROM positions
                WHERE part = {part}
                  AND embedding IS NOT NULL
                  AND 1 - (embedding <=> {vector}) >= {minSimilarity}
                ORDER BY embedding <=> {vector}
                LIMIT {limit}
                """)
            .ToListAsync(ct);

        if (nearest.Count is 0) return [];

        // A second round-trip rather than selecting the whole row above: the positions come back
        // through the normal mapping, so jsonb and the converter are applied as everywhere else.
        var ids = nearest.Select(n => n.Id).ToList();
        var positions = await db.Positions
                                .AsNoTracking()
                                .Where(p => ids.Contains(p.Id))
                                .ToDictionaryAsync(p => p.Id, ct);

        // Re-ordered by the query's ranking, which the dictionary lost.
        return [.. nearest.Where(n => positions.ContainsKey(n.Id))
                          .Select(n => new PositionNeighbour(positions[n.Id], n.Similarity))];
    }

    public async Task<IReadOnlyList<Position>> GetWithoutEmbeddingAsync(CancellationToken ct = default) =>
        await db.Positions
                .AsNoTracking()
                .Where(p => p.Embedding == null)
                .OrderBy(p => p.Part).ThenBy(p => p.Id)
                .ToListAsync(ct);

    public async Task SetEmbeddingsAsync(
        IReadOnlyDictionary<string, float[]> embeddingsById,
        CancellationToken ct = default)
    {
        if (embeddingsById.Count is 0) return;

        // Stubs with one modified property: the UPDATE carries the embedding and nothing else, so
        // a backfill cannot write back a description that was edited while it was running.
        foreach (var (id, embedding) in embeddingsById)
        {
            var stub = new Position { Id = id, Embedding = embedding };
            db.Positions.Attach(stub);
            db.Entry(stub).Property(p => p.Embedding).IsModified = true;
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>One row of the nearest-neighbour query; EF maps it by column name.</summary>
    private sealed class Neighbour
    {
        public string Id { get; init; } = string.Empty;
        public double Similarity { get; init; }
    }
}
