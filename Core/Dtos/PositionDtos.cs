using System.Text.Json;

namespace Core.Dtos;

/// <summary>
/// A stored position as it goes out on the wire; <c>joints</c> is real JSON, not a string.
///
/// <c>name</c> is the short label the list shows, <c>description</c> is what the position is in
/// words — the text the matching step searches against. The SPA uses the same two names, so there
/// is nothing to translate between the two sides any more.
/// </summary>
public record PositionDto(string Id, string Part, string Name, string Description, JsonElement Joints);

/// <summary>
/// A position coming in. <c>Id</c> is optional on create — when the SPA sends one it is kept, so the
/// ids inside an exported file survive a round-trip (moves reference pose ids by value).
/// </summary>
public class SavePositionDto
{
    public string? Id { get; set; }
    public string Part { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;

    /// <summary>Optional. Empty means the position is matched on its name alone.</summary>
    public string Description { get; set; } = string.Empty;
    public JsonElement Joints { get; set; }
}
