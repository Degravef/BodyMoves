namespace Core.Constants;

/// <summary>
/// The envelope the SPA reads and writes: <c>{ "format": "kungfu-positions", "version": 1, … }</c>.
/// Kept in step with <c>FORMAT</c> / <c>VERSION</c> in the Web app's <c>core/positions.ts</c>.
/// </summary>
public static class LibraryFormat
{
    public const string Name = "kungfu-positions";
    public const int Version = 1;

    /// <summary>Ids the SPA reserves for its read-only built-ins; they are never stored.</summary>
    public const string BuiltinPrefix = "builtin:";

    /// <summary>Longest display name the SPA accepts (<c>MAX_NAME</c>).</summary>
    public const int MaxName = 60;

    /// <summary>
    /// Longest description of a position. Far longer than the name because it is prose — what the
    /// position actually is, in words, which is the text the embedding is computed from. Same cap
    /// as the natural-description textarea of the inspector.
    /// </summary>
    public const int MaxDescription = 500;

    /// <summary>Longest id the database stores — the SPA's own ids are well under this.</summary>
    public const int MaxId = 100;

    /// <summary>Most steps a move may hold (<c>MAX_STEPS</c>).</summary>
    public const int MaxSteps = 50;
}
