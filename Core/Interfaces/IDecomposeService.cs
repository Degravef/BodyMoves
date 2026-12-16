using Core.Dtos;

namespace Core.Interfaces;

/// <summary>
/// Splitting what the user typed into per-part descriptions and whole-body constraints, then
/// looking each part up in the saved library — the first two steps of pose generation.
/// Implemented in <c>Bll</c>.
///
/// The answer is a <see cref="MatchedDecompositionDto"/> and not the
/// <see cref="DecompositionDto"/> the decomposition answers: the matching is added on this side,
/// where the database is.
/// </summary>
public interface IDecomposeService
{
    Task<MatchedDecompositionDto> DecomposeAsync(DecomposeDescriptionDto dto, CancellationToken ct = default);
}
