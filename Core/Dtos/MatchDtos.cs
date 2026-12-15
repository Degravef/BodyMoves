namespace Core.Dtos;

/// <summary>
/// A saved position that looks like what was asked for.
///
/// <paramref name="Similarity"/> is cosine similarity in <c>[0, 1]</c>, 1 being identical. It is on
/// the wire rather than reduced to a boolean because the threshold that separates "this is the
/// same position" from "this merely sounds alike" is not knowable in advance — it is tuned by
/// looking at these numbers on real descriptions.
/// </summary>
public record PositionMatchDto(string Id, string Part, string Name, string Description, double Similarity);

/// <summary>
/// One part of a decomposition, with what the library already holds for it.
///
/// <paramref name="Matches"/> is ordered best first and may be empty, which is the answer that
/// means "nothing saved looks like this" — the step that follows generates it.
/// </summary>
public record PartMatchesDto(
    string Part,
    string? Side,
    string Description,
    IReadOnlyList<PositionMatchDto> Matches);

/// <summary>
/// A decomposition whose parts have been looked up in the library — the answer of
/// <c>POST /api/decompose</c>.
///
/// This is not what the Python app returns: it answers <see cref="DecompositionDto"/>, and the
/// matching is added on this side, where the database is. The two shapes are kept apart so that
/// neither has a field the tier that produces it knows nothing about.
/// </summary>
public record MatchedDecompositionDto(
    IReadOnlyList<PartMatchesDto> Parts,
    IReadOnlyList<string> Constraints);
