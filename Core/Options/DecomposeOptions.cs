namespace Core.Options;

/// <summary>
/// The two knobs of the decomposition call, bound from the <c>Ai</c> section of
/// <c>appsettings.json</c> in <c>Api/Program.cs</c>. A plain record so that <c>Core</c> keeps
/// taking no package — the <c>Ai</c> project is handed the values, it never reads configuration.
///
/// The credential is deliberately not one of them: it stays a plain <c>ANTHROPIC_API_KEY</c> that
/// the SDK resolves itself, which is what keeps an <c>ant auth login</c> profile working when
/// nothing is configured at all.
/// </summary>
public record DecomposeOptions
{
    /// <summary>
    /// Extraction rather than reasoning, in front of someone typing, so latency wins over depth.
    /// A bigger model is a change to <c>Ai:Model</c> and to nothing else.
    /// </summary>
    public string Model { get; init; } = "claude-haiku-4-5";

    /// <summary>An answer is a handful of short sentences; the cap only covers a pathological description.</summary>
    public int MaxTokens { get; init; } = 4096;

    /// <summary>
    /// How long one model call may take. A model call is slow, and the SDK's ten-minute default
    /// would hold a browser request open far longer than it is worth.
    /// </summary>
    public int TimeoutSeconds { get; init; } = 60;
}
