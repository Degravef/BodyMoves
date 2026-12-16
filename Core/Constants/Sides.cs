namespace Core.Constants;

/// <summary>
/// Which side of the body a part description is about.
///
/// <c>null</c> rather than a third value for the centre line: the torso has no side, and neither
/// has a description that never says one. These are the wire values the decomposition schema
/// constrains <c>side</c> to; the SPA maps them onto its own <c>'L' | 'R'</c> when it applies a
/// position.
/// </summary>
public static class Sides
{
    public const string Left = "left";
    public const string Right = "right";

    public static readonly IReadOnlyList<string> All = [Left, Right];

    /// <summary>
    /// The letter a sided joint name ends in. A saved position's joints are side-less
    /// (<c>elbow</c>) because the same entry serves both sides; a pose's are not
    /// (<c>elbow_L</c>), because a pose is the whole body at once. Composing one from the other
    /// is a suffix, and these are the two letters — the wire format of a joint name, the same way
    /// the values above are the wire format of a side.
    /// </summary>
    public static string? SuffixOf(string? side) => side switch
    {
        Left => "L",
        Right => "R",
        _ => null,
    };

    /// <summary><c>null</c> is valid — see the remarks on the class.</summary>
    public static bool IsValid(string? side) => side is null || All.Contains(side);
}
