namespace Core.Exceptions;

/// <summary>
/// A write was asked for on an entry that ships with the app — one of the <c>builtin:</c> rows
/// seeded by the <c>SeedBuiltins</c> migration.
///
/// 403 rather than 409: nothing about the request conflicts with the current state, and trying
/// again later or with different values will not help. It is not about who is asking either —
/// nobody may — but of the codes available that is the one that says "this is refused, and the
/// refusal is about the resource, not about the body you sent".
///
/// The message is the whole sentence the SPA shows, so it is written for a reader.
/// </summary>
public class ReadOnlyEntryException(string kind, string id, string what)
    : Exception($"This {kind} ships with the app: {what}.")
{
    public const int Status = 403;

    /// <summary>The entry that was refused, for the log.</summary>
    public string Id { get; } = id;
}
