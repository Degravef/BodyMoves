namespace Core.Constants;

/// <summary>
/// The body parts a <see cref="Entities.Position"/> can belong to.
///
/// These are the side-less parts of the Angular skeleton: a saved position only ever touches the
/// joints of one part, and the same entry serves the left and the right side (see the Web app's
/// <c>core/positions.ts</c>). The values are the wire format — they travel verbatim between the
/// SPA, the API and the <c>part</c> column.
/// </summary>
public static class BodyParts
{
    public const string Hand = "hand";
    public const string Arm = "arm";
    public const string Leg = "leg";
    public const string Foot = "foot";
    public const string Torso = "torso";

    /// <summary>Every valid part, in the order the Positions tab shows them.</summary>
    public static readonly IReadOnlyList<string> All = [Hand, Arm, Leg, Foot, Torso];

    public static bool IsValid(string? part) => part is not null && All.Contains(part);
}
