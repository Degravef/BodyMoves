using System.Text.Json;
using Core.Dtos;
using Core.Interfaces;
using FluentValidation;

namespace Bll.Validators;

/// <summary>
/// Incoming move. Beyond the shape of <c>steps</c>, a step that names a saved pose must name one that
/// exists — a rule that needs the database, so it is injected here rather than checked in a controller.
/// Built-in pose keys (<c>guard</c>, <c>idle</c>, …) live in the SPA, not in the database, and are
/// accepted as-is: a saved pose is the one whose step value carries the <c>user:</c> prefix.
/// </summary>
public class SaveMoveValidator : AbstractValidator<SaveMoveDto>
{
    public SaveMoveValidator(IPoseRepository poses)
    {
        RuleFor(m => m.Id).OptionalEntryId();
        RuleFor(m => m.Description).EntryDescription();
        RuleFor(m => m.Steps).MoveSteps();

        RuleFor(m => m.Steps)
            .MustAsync(async (steps, ct) =>
            {
                foreach (var id in SavedPoseIds(steps))
                    if (!await poses.ExistsAsync(id, ct))
                        return false;
                return true;
            })
            .WithMessage("'steps' references a saved pose that does not exist.")
            .When(m => m.Steps.ValueKind is JsonValueKind.Array);
    }

    /// <summary>The step targets that point at a row in <c>poses</c> rather than at a built-in pose.</summary>
    private static IEnumerable<string> SavedPoseIds(JsonElement steps) =>
        steps.EnumerateArray()
             .Where(s => s.ValueKind is JsonValueKind.Object
                         && s.TryGetProperty("pose", out var p)
                         && p.ValueKind is JsonValueKind.String)
             .Select(s => s.GetProperty("pose").GetString()!)
             .Where(id => id.StartsWith("user:", StringComparison.Ordinal))
             .Distinct();
}
