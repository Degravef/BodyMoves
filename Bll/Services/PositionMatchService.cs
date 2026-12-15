using Core.Constants;
using Core.Dtos;
using Core.Interfaces;
using Core.Options;

namespace Bll.Services;

/// <inheritdoc cref="IPositionMatchService"/>
public class PositionMatchService(
    IPositionRepository repository,
    IEmbeddingClient embeddings,
    MatchingOptions options) : IPositionMatchService
{
    public async Task<IReadOnlyList<PartMatchesDto>> MatchAsync(
        IReadOnlyList<PartDescriptionDto> parts,
        CancellationToken ct = default)
    {
        if (parts.Count is 0) return [];

        // One call for the whole decomposition rather than one per part: it is one round-trip
        // instead of five, and the step sits in front of someone waiting for a pose.
        var vectors = await embeddings.EmbedAsync(
            [.. parts.Select(p => p.Description)],
            EmbeddingKind.Query,
            ct);

        var matched = new List<PartMatchesDto>(parts.Count);
        for (var i = 0; i < parts.Count; i++)
        {
            // Sequential, not parallel: these share one DbContext, which is not thread-safe, and
            // each query is an exact scan of the rows of one part — there is nothing to win.
            var neighbours = await repository.FindNearestAsync(
                parts[i].Part,
                vectors[i],
                options.MaxMatches,
                options.MinSimilarity,
                ct);

            matched.Add(new PartMatchesDto(
                parts[i].Part,
                parts[i].Side,
                parts[i].Description,
                [.. neighbours.Select(n => new PositionMatchDto(
                    n.Position.Id,
                    n.Position.Part,
                    n.Position.Name,
                    n.Position.Description,
                    n.Similarity))]));
        }

        return matched;
    }
}
