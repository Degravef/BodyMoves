using Core.Dtos;
using FluentValidation;

namespace Bll.Validators;

/// <summary>Incoming whole-body pose: a description, a joint map, and an optional root offset.</summary>
public class SavePoseValidator : AbstractValidator<SavePoseDto>
{
    public SavePoseValidator()
    {
        RuleFor(p => p.Id).OptionalEntryId();
        RuleFor(p => p.Description).EntryDescription();
        RuleFor(p => p.Joints).JointMap();
        RuleFor(p => p.Root).RootOffset();
    }
}
