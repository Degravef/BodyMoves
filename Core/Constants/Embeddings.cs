namespace Core.Constants;

/// <summary>
/// What every tier has to agree on about an embedding, so that none of them guesses.
///
/// The dimension is a constant and not a setting: it is baked into the <c>vector(1024)</c> column
/// of <c>positions</c>, so changing it is a migration, not a configuration change. The model is
/// configurable (<c>Voyage:Model</c>) because several Voyage models answer in 1024 dimensions —
/// but one that cannot is not a valid value, and the client asks for the dimension explicitly
/// rather than trusting a default.
/// </summary>
public static class Embeddings
{
    /// <summary>The width of the <c>embedding</c> column, and what the client asks Voyage for.</summary>
    public const int Dimensions = 1024;

    /// <summary>
    /// Used when no <c>Voyage:Model</c> is configured. Multilingual, 32k of context: descriptions
    /// are written in French, English or Dutch and have to match across the three.
    /// </summary>
    public const string DefaultModel = "voyage-4-large";
}

/// <summary>
/// Which side of a retrieval an embedding is for. Voyage prepends a different instruction to each,
/// and getting it wrong costs recall: a stored description and the text searched for are not the
/// same kind of text, even when they say the same thing.
/// </summary>
public enum EmbeddingKind
{
    /// <summary>Something stored and later retrieved — the description of a saved position.</summary>
    Document,

    /// <summary>Something searched with — a part description coming out of the decomposition.</summary>
    Query,
}
