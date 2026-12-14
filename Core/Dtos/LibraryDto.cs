namespace Core.Dtos;

/// <summary>
/// Everything the Positions tab needs, in one response: the three tables under one envelope, shaped
/// like the file the SPA already exports (<c>format</c> / <c>version</c> / <c>positions</c> keyed by
/// body part / <c>poses</c> / <c>moves</c>).
/// </summary>
public record LibraryDto(
    string Format,
    int Version,
    IReadOnlyDictionary<string, IReadOnlyList<PositionDto>> Positions,
    IReadOnlyList<PoseDto> Poses,
    IReadOnlyList<MoveDto> Moves);
