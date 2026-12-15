namespace Core.Entities;

/// <summary>
/// A row of <c>positions</c> and how close its description sits to the one searched for — what a
/// nearest-neighbour query answers.
///
/// <paramref name="Similarity"/> is cosine similarity in <c>[-1, 1]</c>: 1 is the same direction,
/// 0 is unrelated, and below 0 they point apart. The database computes it, because the vectors
/// are there and the descriptions are not worth moving.
/// </summary>
public record PositionNeighbour(Position Position, double Similarity);
