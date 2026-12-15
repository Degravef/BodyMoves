using Core.Constants;
using Core.Dtos;
using FluentValidation;

namespace Bll.Validators;

/// <summary>Incoming body-part position: a known part, a name, an optional description, and a joint map.</summary>
public class SavePositionValidator : AbstractValidator<SavePositionDto>
{
    public SavePositionValidator()
    {
        RuleFor(p => p.Id).OptionalEntryId();
        RuleFor(p => p.Name).EntryName();
        RuleFor(p => p.Description).EntryDescription();
        RuleFor(p => p.Joints).JointMap();

        RuleFor(p => p.Part)
            .Must(BodyParts.IsValid)
            .WithMessage($"'part' must be one of: {string.Join(", ", BodyParts.All)}.");
    }
}
