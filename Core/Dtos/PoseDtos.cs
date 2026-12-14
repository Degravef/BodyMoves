using System.Text.Json;

namespace Core.Dtos;

/// <summary>A stored whole-body pose on the wire.</summary>
public record PoseDto(string Id, string Description, JsonElement Joints, JsonElement Root);

/// <summary>A whole-body pose coming in. <c>Root</c> may be omitted; it then defaults to the origin.</summary>
public class SavePoseDto
{
    public string? Id { get; set; }
    public string Description { get; set; } = string.Empty;
    public JsonElement Joints { get; set; }
    public JsonElement Root { get; set; }
}
