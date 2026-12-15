namespace Core.Interfaces;

/// <summary>
/// Giving an embedding to the saved positions that have none. Implemented in <c>Bll</c>.
///
/// Only the rows written before the <c>embedding</c> column existed are in that state: a position
/// saved since is embedded as it is written, and refuses to be written if it cannot be. So this is
/// a one-shot run after the migration rather than a repair loop — it is wired to
/// <c>POST /api/positions/reembed</c> and nothing calls it on its own.
/// </summary>
public interface IEmbeddingBackfillService
{
    /// <summary>Embeds every position still missing one. Returns how many were written.</summary>
    Task<int> BackfillAsync(CancellationToken ct = default);
}
