using System.Text.Json;
using System.Text.Json.Nodes;
using Core.Constants;
using Core.Dtos;
using Core.Entities;

namespace Bll;

/// <summary>
/// Step four of pose generation, in its simplest form: the positions the library was found to
/// already hold, assembled into one pose.
///
/// Nothing is generated here and nothing is checked. A part the matching came back empty for is
/// left out, so the pose is partial until every part is covered — reconciling the whole-body
/// constraints, clamping against the joint limits and looping back to generation are the steps
/// after this one, and this becomes a service with dependencies when they land. For now it is a
/// pure function.
///
/// It takes entities rather than <see cref="PositionMatchDto"/> because a match carries no joints:
/// it is a search result, and putting a joint map on every one of them would double the size of
/// an answer the SPA can already resolve from the library it holds.
/// </summary>
internal static class PoseComposition
{
    /// <summary>One part of a decomposition and the saved position the search settled on.</summary>
    public record Chosen(string Part, string? Side, Position Position);

    /// <summary>
    /// The chosen positions merged into one sided joint map.
    ///
    /// A side-less part (the torso) keeps its joint names; a sided one gets the suffix, and when
    /// the description never said which side, both — the same reading the Positions tab's "both"
    /// button has.
    /// </summary>
    public static ComposedPoseDto Compose(IReadOnlyList<Chosen> chosen)
    {
        var joints = new JsonObject();
        var used = new List<string>(chosen.Count);

        foreach (var (part, side, position) in chosen)
        {
            if (JsonNode.Parse(position.Joints) is not JsonObject sideless) continue;

            foreach (var suffix in SuffixesFor(part, side))
                foreach (var (name, channels) in sideless)
                    // Later parts win. Parts have disjoint joints, so this only happens when a
                    // decomposition emitted the same part twice — in which case the last word
                    // about an elbow is as good a choice as the first.
                    joints[suffix is null ? name : $"{name}_{suffix}"] = channels?.DeepClone();

            used.Add(position.Id);
        }

        return new ComposedPoseDto(used, JsonSerializer.Deserialize<JsonElement>(joints.ToJsonString()));
    }

    /// <summary>
    /// <c>null</c> for the torso, which has no side; one letter when the description said one;
    /// both when it did not — "bras tendu" with no side said is both arms, not neither.
    /// </summary>
    private static IEnumerable<string?> SuffixesFor(string part, string? side)
    {
        if (part == BodyParts.Torso) return [null];
        return Sides.SuffixOf(side) is { } suffix ? [suffix] : ["L", "R"];
    }
}
