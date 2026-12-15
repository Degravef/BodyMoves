using Core.Constants;
using Core.Interfaces;

namespace Bll.Services;

/// <inheritdoc cref="IEmbeddingBackfillService"/>
public class EmbeddingBackfillService(
    IPositionRepository repository,
    IEmbeddingClient embeddings) : IEmbeddingBackfillService
{
    public async Task<int> BackfillAsync(CancellationToken ct = default)
    {
        var pending = await repository.GetWithoutEmbeddingAsync(ct);
        if (pending.Count is 0) return 0;

        // As documents, not as queries: these are the texts that get searched, not the text they
        // are searched with. Same composition as a write, or the two would land in different parts
        // of the vector space. The client batches, so the whole library is one call here.
        var vectors = await embeddings.EmbedAsync(
            [.. pending.Select(EmbeddingText.For)],
            EmbeddingKind.Document,
            ct);

        await repository.SetEmbeddingsAsync(
            pending.Select((position, i) => (position.Id, Vector: vectors[i]))
                   .ToDictionary(x => x.Id, x => x.Vector),
            ct);

        return pending.Count;
    }
}
