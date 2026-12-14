using System.Text.Json;

namespace Core.Dtos;

/// <summary>A stored move on the wire; <c>steps</c> is the JSON array of { pose, duration }.</summary>
public record MoveDto(string Id, string Description, JsonElement Steps);

/// <summary>A move coming in.</summary>
public class SaveMoveDto
{
    public string? Id { get; set; }
    public string Description { get; set; } = string.Empty;
    public JsonElement Steps { get; set; }
}
