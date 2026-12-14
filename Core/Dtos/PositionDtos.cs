using System.Text.Json;

namespace Core.Dtos;

/// <summary>A stored position as it goes out on the wire; <c>joints</c> is real JSON, not a string.</summary>
public record PositionDto(string Id, string Part, string Description, JsonElement Joints);

/// <summary>
/// A position coming in. <c>Id</c> is optional on create — when the SPA sends one it is kept, so the
/// ids inside an exported file survive a round-trip (moves reference pose ids by value).
/// </summary>
public class SavePositionDto
{
    public string? Id { get; set; }
    public string Part { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public JsonElement Joints { get; set; }
}
