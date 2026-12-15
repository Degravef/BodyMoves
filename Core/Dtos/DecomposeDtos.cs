namespace Core.Dtos;

/// <summary>
/// A free-text description on its way to the decomposition — what the natural-description form of
/// the inspector sends.
/// </summary>
public class DecomposeDescriptionDto
{
    public string Description { get; set; } = string.Empty;

    /// <summary>
    /// Language of the answer, one of <see cref="Constants.Languages"/>. Left out, the
    /// decomposition answers in the language the description is written in.
    /// </summary>
    public string? Language { get; set; }
}

/// <summary>What one description says about one body part, on one side.</summary>
/// <param name="Part">One of <see cref="Constants.BodyParts"/> — which list of the Positions tab this belongs to.</param>
/// <param name="Side">One of <see cref="Constants.Sides"/>, or <c>null</c> for the torso and for an unsaid side.</param>
/// <param name="Description">Self-contained: it reads without the original description next to it.</param>
public record PartDescriptionDto(string Part, string? Side, string Description);

/// <summary>
/// A description split in two: what each body part does, and what holds for the body as a whole.
///
/// <paramref name="Constraints"/> is everything that belongs to no part in particular — weight
/// distribution, facing, overall height, the name of the stance. Keeping those out of the per-part
/// text is the point of the step: a later stage solves one part at a time and only then reconciles
/// the constraints.
/// </summary>
public record DecompositionDto(
    IReadOnlyList<PartDescriptionDto> Parts,
    IReadOnlyList<string> Constraints);
