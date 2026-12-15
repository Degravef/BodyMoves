using Core.Entities;

namespace Bll;

/// <summary>
/// What a position is embedded as. One place, because the text used when a position is written has
/// to be the exact text used when the library is backfilled — two spellings would put the same
/// position in two different parts of the vector space.
/// </summary>
internal static class EmbeddingText
{
    /// <summary>
    /// The description, with the name in front of it.
    ///
    /// The description carries the matching: it is prose about the position, the same register as
    /// the part description a decomposition writes, which is what gets searched with. The name is
    /// kept because it is not noise — "poing serré" says something — and because it is all there
    /// is for a row written before the description column existed.
    /// </summary>
    public static string For(string name, string description) =>
        string.IsNullOrWhiteSpace(description) ? name.Trim() : $"{name.Trim()}\n{description.Trim()}";

    /// <inheritdoc cref="For(string, string)"/>
    public static string For(Position position) => For(position.Name, position.Description);
}
