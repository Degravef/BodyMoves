namespace Core.Options;

/// <summary>
/// The two knobs of the matching step, bound from the <c>Matching</c> section of
/// <c>appsettings.json</c> in <c>Api/Program.cs</c>. A plain record so that <c>Core</c> keeps
/// taking no package — <c>Bll</c> is handed the values, it never reads configuration.
/// </summary>
public record MatchingOptions
{
    /// <summary>
    /// Below this cosine similarity a saved position is not an answer. There is no right value
    /// known in advance: a stored description is what a user called an entry ("garde haute") and
    /// what is searched for is what a decomposition wrote ("Bras droit tendu vers l'avant."), so
    /// the two registers do not score the way two paraphrases would.
    ///
    /// Tune it by setting it to 0 for a run: every part then comes back with its nearest
    /// neighbours and their scores, which the SPA shows, and the threshold is read off them. Err
    /// high rather than low — a wrong reuse is a wrong pose, a miss is only a generation.
    /// </summary>
    public double MinSimilarity { get; init; } = 0.7;

    /// <summary>
    /// How many neighbours a part comes back with. More than one because the step that follows
    /// may want to choose rather than be told, and because seeing the runners-up is how the
    /// threshold above gets tuned.
    /// </summary>
    public int MaxMatches { get; init; } = 3;
}
