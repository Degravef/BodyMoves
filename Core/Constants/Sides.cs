namespace Core.Constants;

/// <summary>
/// Which side of the body a part description is about.
///
/// <c>null</c> rather than a third value for the centre line: the torso has no side, and neither
/// has a description that never says one. These are the wire values of the Python app's
/// <c>Side</c>; the SPA maps them onto its own <c>'L' | 'R'</c> when it applies a position.
/// </summary>
public static class Sides
{
    public const string Left = "left";
    public const string Right = "right";

    public static readonly IReadOnlyList<string> All = [Left, Right];

    /// <summary><c>null</c> is valid — see the remarks on the class.</summary>
    public static bool IsValid(string? side) => side is null || All.Contains(side);
}
