using Core.Constants;
using Core.Entities;
using Core.Exceptions;

namespace Bll;

/// <summary>
/// What may and may not be done to the entries that ship with the app.
///
/// They are ordinary rows since the <c>SeedBuiltins</c> migration — which is what lets the
/// matching step search them — but they are still the app's, not the user's: the id is the flag,
/// and <see cref="LibraryFormat.BuiltinPrefix"/> is reserved by the validators so no entry of
/// theirs can ever wear it.
///
/// One exception, and it is the point of the whole matching step: a built-in position's
/// <c>description</c> may be edited. It is the text the embedding is computed from, so it is what
/// gets tuned when a search comes back with the wrong answer — freezing it would mean a migration
/// every time a wording needs a nudge. Its name, its part and its joints stay as shipped.
/// </summary>
internal static class Builtins
{
    public static bool Is(string id) =>
        id.StartsWith(LibraryFormat.BuiltinPrefix, StringComparison.Ordinal);

    /// <summary>Refuses a delete of a built-in entry of any kind.</summary>
    public static void RefuseDelete(string kind, string id)
    {
        if (Is(id)) throw new ReadOnlyEntryException(kind, id, "it cannot be deleted");
    }

    /// <summary>Refuses any change to a built-in pose or move — neither has a description.</summary>
    public static void RefuseUpdate(string kind, string id)
    {
        if (Is(id)) throw new ReadOnlyEntryException(kind, id, "it cannot be changed");
    }

    /// <summary>
    /// Lets a built-in position's description through and nothing else. The caller has already
    /// loaded the row, so the comparison is against what is actually stored rather than against
    /// the seed.
    /// </summary>
    public static void RefuseUpdateBeyondDescription(Position stored, string part, string name, string joints)
    {
        if (!Is(stored.Id)) return;

        if (part != stored.Part)
            throw new ReadOnlyEntryException("position", stored.Id, "its body part cannot be changed");
        if (name != stored.Name)
            throw new ReadOnlyEntryException("position", stored.Id, "it cannot be renamed");
        if (Json.Canonical(joints) != Json.Canonical(stored.Joints))
            throw new ReadOnlyEntryException("position", stored.Id, "its joints cannot be changed");
    }
}
