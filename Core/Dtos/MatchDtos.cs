using System.Text.Json;

namespace Core.Dtos;

/// <summary>
/// A saved position that looks like what was asked for.
///
/// <paramref name="Similarity"/> is cosine similarity in <c>[-1, 1]</c>, 1 being identical and a
/// negative value meaning the two point away from each other. It is on the wire rather than
/// reduced to a boolean because the threshold that separates "this is the same position" from
/// "this merely sounds alike" is not knowable in advance — it is tuned by looking at these
/// numbers on real descriptions.
/// </summary>
public record PositionMatchDto(string Id, string Part, string Name, string Description, double Similarity);

/// <summary>
/// One part of a decomposition, with what the library already holds for it.
///
/// <paramref name="Matches"/> is ordered best first and may be empty, which is the answer that
/// means "nothing saved looks like this" — the step that follows generates it.
/// </summary>
public record PartMatchesDto(
    string Part,
    string? Side,
    string Description,
    IReadOnlyList<PositionMatchDto> Matches);

/// <summary>
/// The parts that were found, assembled into one pose.
///
/// <paramref name="Joints"/> is the shape a row of <c>poses</c> carries: sided joint names
/// (<c>elbow_L</c>) mapped to channel values. A saved position's own joints are side-less, because
/// the same entry serves the left and the right; composing is putting the side back on.
///
/// <paramref name="PositionIds"/> is what went into it, in the order the parts came. A part the
/// library had nothing for simply is not there — this step does not generate, it assembles. The
/// pose is therefore partial until every part matches, and <paramref name="Joints"/> is empty when
/// nothing did.
/// </summary>
public record ComposedPoseDto(IReadOnlyList<string> PositionIds, JsonElement Joints);

/// <summary>
/// What the matching step answers: every part with what the library holds for it, and those
/// best matches already assembled into one pose.
/// </summary>
public record MatchedPartsDto(IReadOnlyList<PartMatchesDto> Parts, ComposedPoseDto Pose);

/// <summary>
/// A decomposition whose parts have been looked up in the library — the answer of
/// <c>POST /api/decompose</c>.
///
/// This is not what the decomposition answers: that is a <see cref="DecompositionDto"/>, and the
/// matching is added on this side, where the database is. The two shapes are kept apart so that
/// neither has a field the tier that produces it knows nothing about.
/// </summary>
public record MatchedDecompositionDto(
    IReadOnlyList<PartMatchesDto> Parts,
    IReadOnlyList<string> Constraints,
    ComposedPoseDto Pose);
