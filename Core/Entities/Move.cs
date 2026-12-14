namespace Core.Entities;

/// <summary>
/// A move — the rows of the <c>moves</c> table. An ordered list of poses to blend through; it has no
/// body part and no joints of its own, only the steps that reference poses.
/// </summary>
public class Move
{
    public string Id { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    /// <summary>
    /// The steps, as a JSON array: <c>[ { "pose": "guard", "duration": 0.45 }, … ]</c>. <c>pose</c> is
    /// either a built-in pose key or the id of a row in <c>poses</c>; <c>duration</c> is the number of
    /// seconds taken to blend INTO that pose from the previous one.
    /// </summary>
    public string Steps { get; set; } = "[]";
}
