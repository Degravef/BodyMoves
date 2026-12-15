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

    /// <summary>
    /// <see cref="Description"/> as a vector, so that a description coming out of a decomposition
    /// can be matched against this one without the two having to use the same words.
    ///
    /// A plain <c>float[]</c> for the same reason <see cref="Joints"/> is a plain string: the tier
    /// that mapped it is the only one that knows it is a <c>vector(1024)</c> column, and
    /// <c>Core</c> takes no package to say so. Its width is
    /// <see cref="Constants.Embeddings.Dimensions"/>.
    ///
    /// <c>null</c> only for a row written before the column existed — a position saved since is
    /// embedded as it is written. <c>POST /api/positions/reembed</c> fills those in.
    /// </summary>
    public float[]? Embedding { get; set; }
}
