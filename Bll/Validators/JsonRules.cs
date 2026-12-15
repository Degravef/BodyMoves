using System.Text.Json;
using Core.Constants;
using FluentValidation;

namespace Bll.Validators;

/// <summary>
/// Shared rules for the parts of an entry that are free-form JSON.
///
/// The SPA already clamps every channel against the joint limits before it saves; what the API has to
/// guarantee is that nothing lands in a <c>jsonb</c> column that the app cannot read back — so the
/// checks here are about SHAPE (object of objects of finite numbers), not about anatomy.
/// </summary>
internal static class JsonRules
{
    /// <summary>An id the SPA could have made: non-empty, short enough, and not a reserved built-in.</summary>
    public static IRuleBuilderOptions<T, string?> OptionalEntryId<T>(this IRuleBuilder<T, string?> rule) =>
        rule.Must(id => id is null || !string.IsNullOrWhiteSpace(id))
            .WithMessage("'id' must be a non-empty text when present.")
            .MaximumLength(LibraryFormat.MaxId)
            .Must(id => id is null || !id.StartsWith(LibraryFormat.BuiltinPrefix, StringComparison.Ordinal))
            .WithMessage($"'{LibraryFormat.BuiltinPrefix}' ids are reserved for the app's read-only entries.");

    /// <summary>The label the list shows, required and capped like the SPA's own name field.</summary>
    public static IRuleBuilderOptions<T, string> EntryName<T>(this IRuleBuilder<T, string> rule) =>
        rule.NotEmpty().WithMessage("'name' is required.")
            .MaximumLength(LibraryFormat.MaxName);

    /// <summary>
    /// What the position is, in words. Optional: a position saved without one is matched on its
    /// name alone, which is worse but not broken — and the rows written before the column existed
    /// have none.
    /// </summary>
    public static IRuleBuilderOptions<T, string> EntryDescription<T>(this IRuleBuilder<T, string> rule) =>
        rule.MaximumLength(LibraryFormat.MaxDescription);

    /// <summary><c>{ "elbow": { "flex": 115 } }</c> — an object of objects of finite numbers.</summary>
    public static IRuleBuilderOptions<T, JsonElement> JointMap<T>(this IRuleBuilder<T, JsonElement> rule) =>
        rule.Must(BeAJointMap)
            .WithMessage("'joints' must be an object like { \"elbow\": { \"flex\": 90 } }, with finite numbers.");

    /// <summary><c>{ "x": 0, "z": 0, "lift": 0 }</c> — metres; absent means the origin.</summary>
    public static IRuleBuilderOptions<T, JsonElement> RootOffset<T>(this IRuleBuilder<T, JsonElement> rule) =>
        rule.Must(BeARootOffset)
            .WithMessage("'root' must be an object of finite numbers using only x, z and lift.");

    /// <summary><c>[ { "pose": "guard", "duration": 0.45 } ]</c> — ordered, non-empty, capped.</summary>
    public static IRuleBuilderOptions<T, JsonElement> MoveSteps<T>(this IRuleBuilder<T, JsonElement> rule) =>
        rule.Must(BeSteps)
            .WithMessage(
                $"'steps' must be a list of 1…{LibraryFormat.MaxSteps} objects like "
                + $"{{ \"pose\": \"guard\", \"duration\": 0.5 }}, each duration between {MinDuration} and {MaxDuration} seconds.");

    private const double MinDuration = 0.05;
    private const double MaxDuration = 10;

    private static bool IsFiniteNumber(JsonElement value) =>
        value.ValueKind is JsonValueKind.Number
        && value.TryGetDouble(out var d)
        && double.IsFinite(d);

    private static bool BeAJointMap(JsonElement joints)
    {
        if (joints.ValueKind != JsonValueKind.Object) return false;

        foreach (var joint in joints.EnumerateObject())
        {
            if (joint.Value.ValueKind != JsonValueKind.Object) return false;
            foreach (var channel in joint.Value.EnumerateObject())
                if (!IsFiniteNumber(channel.Value)) return false;
        }
        return true;
    }

    private static bool BeARootOffset(JsonElement root)
    {
        // Absent is fine: the service falls back to the origin.
        if (root.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null) return true;
        if (root.ValueKind != JsonValueKind.Object) return false;

        foreach (var axis in root.EnumerateObject())
        {
            if (axis.Name is not ("x" or "z" or "lift")) return false;
            if (!IsFiniteNumber(axis.Value)) return false;
        }
        return true;
    }

    private static bool BeSteps(JsonElement steps)
    {
        if (steps.ValueKind != JsonValueKind.Array) return false;

        var count = steps.GetArrayLength();
        if (count is 0 || count > LibraryFormat.MaxSteps) return false;

        foreach (var step in steps.EnumerateArray())
        {
            if (step.ValueKind != JsonValueKind.Object) return false;
            if (!step.TryGetProperty("pose", out var pose)
                || pose.ValueKind != JsonValueKind.String
                || string.IsNullOrWhiteSpace(pose.GetString()))
                return false;
            if (!step.TryGetProperty("duration", out var duration) || !IsFiniteNumber(duration)) return false;

            var seconds = duration.GetDouble();
            if (seconds < MinDuration || seconds > MaxDuration) return false;
        }
        return true;
    }
}
