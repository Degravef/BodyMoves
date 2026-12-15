using Core.Dtos;

namespace Core.Interfaces;

/// <summary>
/// Finding the saved positions that already describe what a decomposition asks for. Implemented in
/// <c>Bll</c>.
///
/// This is the second step of pose generation, and the one that decides what the third step costs:
/// every part it finds in the library is a part the generator does not have to produce. It is
/// declared as a service rather than hung off the decomposition route because the orchestration
/// above it — decompose, match, generate what is missing, recompose, check the constraints, loop —
/// lives in this tier too, and is what will call it.
/// </summary>
public interface IPositionMatchService
{
    /// <summary>
    /// The parts of a decomposition, each with what the library already holds for it, in the order
    /// they came in — and the best of those merged into one pose. All of them are embedded in one
    /// call, so prefer this over a loop.
    ///
    /// The composition is here rather than a step of its own because this is the tier that holds
    /// the entities: a match is a search result and carries no joints.
    /// </summary>
    Task<MatchedPartsDto> MatchAsync(
        IReadOnlyList<PartDescriptionDto> parts,
        CancellationToken ct = default);
}
