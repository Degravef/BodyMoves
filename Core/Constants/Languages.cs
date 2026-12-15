namespace Core.Constants;

/// <summary>
/// The languages a decomposition can be asked to answer in.
///
/// Bare two-letter codes — the same set as <c>Language</c> in the Python app's
/// <c>schemas/decompose.py</c>. The SPA's own codes carry a region (<c>fr-BE</c>, <c>nl-BE</c>),
/// so it sends the part before the dash; this is the wire format, not a locale.
/// </summary>
public static class Languages
{
    public const string English = "en";
    public const string French = "fr";
    public const string Dutch = "nl";

    public static readonly IReadOnlyList<string> All = [English, French, Dutch];

    /// <summary><c>null</c> is valid: the decomposition then answers in the description's language.</summary>
    public static bool IsValid(string? language) => language is null || All.Contains(language);
}
