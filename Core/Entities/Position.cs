namespace Core.Entities;

/// <summary>
/// A saved position of ONE body part — the rows of the <c>positions</c> table.
///
/// <see cref="Joints"/> holds the raw JSON document stored in the <c>jsonb</c> column; the tier that
/// mapped it is the only one that knows it is <c>jsonb</c>, so <c>Core</c> keeps a plain string and
/// takes no serializer dependency.
/// </summary>
public class Position
{
    /// <summary>The id the SPA generated (<c>user:…</c>); <c>builtin:</c> ids are never stored.</summary>
    public string Id { get; set; } = string.Empty;

    /// <summary>One of <see cref="Constants.BodyParts"/> — hand, arm, leg, foot or torso.</summary>
    public string Part { get; set; } = string.Empty;

    /// <summary>What the user called it; the SPA shows this as the entry's name.</summary>
    public string Description { get; set; } = string.Empty;

    /// <summary>
    /// The position itself, as JSON: side-less joint names mapped to channel values, e.g.
    /// <c>{ "elbow": { "flex": 115 }, "shoulder": { "flex": 50, "abd": -8 } }</c>.
    /// </summary>
    public string Joints { get; set; } = "{}";
}
