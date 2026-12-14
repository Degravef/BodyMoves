namespace Core.Entities;

/// <summary>
/// A whole-body pose — the rows of the <c>poses</c> table. Unlike a <see cref="Position"/> it has no
/// body part: it covers the entire skeleton, so its joint names are the real sided ones
/// (<c>elbow_L</c>, <c>index_pip_R</c>, <c>spine</c>) and it also carries the root offset.
/// </summary>
public class Pose
{
    public string Id { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    /// <summary>Sided joint names mapped to channel values, e.g. <c>{ "elbow_L": { "flex": 90 } }</c>.</summary>
    public string Joints { get; set; } = "{}";

    /// <summary>Where the skeleton stands, as JSON: <c>{ "x": 0, "z": 0, "lift": 0 }</c> in metres.</summary>
    public string Root { get; set; } = """{"x":0,"z":0,"lift":0}""";
}
