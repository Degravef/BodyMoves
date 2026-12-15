namespace Core.Options;

/// <summary>
/// The two knobs of the matching step, bound from the <c>Matching</c> section of
/// <c>appsettings.json</c> in <c>Api/Program.cs</c>. A plain record so that <c>Core</c> keeps
/// taking no package — <c>Bll</c> is handed the values, it never reads configuration.
/// </summary>
public record MatchingOptions
{
    /// <summary>
    /// Below this cosine similarity a saved position is not an answer.
    ///
    /// **0 for now, deliberately**: near enough to no threshold that every part comes back with
    /// its nearest neighbour, which is what makes the composition produce something to look at
    /// while there is nothing yet to generate the missing parts with. It is also how the real
    /// threshold gets read off: the scores are on the wire and the SPA shows them.
    ///
    /// Note that 0 is not quite "no threshold": cosine similarity runs from -1 to 1, so a part
    /// whose nearest neighbour points away from it still comes back empty. <c>-1</c> is the value
    /// that keeps everything. In practice the models put unrelated texts well above 0, so the
    /// difference only shows on a library that holds nothing like what was asked.
    ///
    /// Raise it once there is something to compare against. Err high rather than low — a wrong
    /// reuse is a wrong pose, a miss is only a generation.
    /// </summary>
    public double MinSimilarity { get; init; } = 0.0;

    /// <summary>
    /// How many neighbours a part comes back with. One for now: the composition takes the nearest
    /// and nothing else reads the rest. Raise it when something downstream wants to choose rather
    /// than be told, or to see the runners-up while tuning the threshold above.
    /// </summary>
    public int MaxMatches { get; init; } = 1;
}
