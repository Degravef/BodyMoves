using Core.Dtos;
using Core.Interfaces;

namespace Bll.Services;

/// <inheritdoc cref="IDecomposeService"/>
///
/// <remarks>
/// The first two steps of pose generation, in order: split the description into parts, then look
/// each part up in the library. They are chained here rather than in the controller because the
/// orchestration that follows — generate what is missing, recompose, check the constraints, loop
/// — belongs to this tier as well, and will grow out of this method.
/// </remarks>
public class DecomposeService(IDecomposeClient client, IPositionMatchService matcher) : IDecomposeService
{
    public async Task<MatchedDecompositionDto> DecomposeAsync(
        DecomposeDescriptionDto dto,
        CancellationToken ct = default)
    {
        // Trimmed here rather than in the client: the other side rejects a blank description, and
        // what the user typed in a textarea routinely ends in a newline.
        var decomposition = await client.DecomposeAsync(dto.Description.Trim(), dto.Language, ct);
        var matched = await matcher.MatchAsync(decomposition.Parts, ct);

        return new MatchedDecompositionDto(matched.Parts, decomposition.Constraints, matched.Pose);
    }
}
