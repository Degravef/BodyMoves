namespace Bll;

/// <summary>
/// Entry ids. The SPA makes its own (<c>user:&lt;base36 time&gt;-&lt;random&gt;</c>) and an exported file
/// carries them, so an id that arrives is kept — re-importing a file updates the same rows instead of
/// duplicating them. An entry that arrives without one gets a server-minted id in the same shape.
/// </summary>
internal static class Ids
{
    public static string Resolve(string? supplied) =>
        string.IsNullOrWhiteSpace(supplied) ? $"user:{Guid.NewGuid():N}" : supplied.Trim();
}
