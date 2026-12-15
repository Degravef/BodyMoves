using Core.Constants;

namespace Core.Interfaces;

/// <summary>
/// The embedding service, seen from the backend. Implemented in <c>Integration</c>, which is the
/// only tier that knows it is Voyage and that it is reached over HTTP.
///
/// Batch-shaped on purpose: a decomposition yields a handful of part descriptions at once, and one
/// call for all of them is one round-trip instead of five. The answer is in the order asked.
///
/// Failures leave as <see cref="Exceptions.UpstreamException"/>. An implementation never answers
/// with fewer vectors than it was given texts, and never with a zero vector to mean "it did not
/// work" — a silently missing embedding reads as "no match", which is the one wrong answer here:
/// it sends the generator off to re-create a position that already exists.
/// </summary>
public interface IEmbeddingClient
{
    Task<IReadOnlyList<float[]>> EmbedAsync(
        IReadOnlyList<string> texts,
        EmbeddingKind kind,
        CancellationToken ct = default);
}
