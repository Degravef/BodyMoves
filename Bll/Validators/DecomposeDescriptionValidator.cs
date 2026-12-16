using Core.Constants;
using Core.Dtos;
using FluentValidation;

namespace Bll.Validators;

/// <summary>
/// The description on its way to the decomposition.
///
/// This is the only thing between a textarea and a model call, so the limits are not a formality:
/// a blank description gives the model nothing to split, and the cap is what keeps one pathological
/// paste from being paid for. They used to mirror a Pydantic model on the other side of an HTTP
/// hop; the hop is gone and the rules stayed, because they were never about the hop.
/// </summary>
public class DecomposeDescriptionValidator : AbstractValidator<DecomposeDescriptionDto>
{
    /// <summary>
    /// Well under what the model could read — the point is not the context window, it is that a
    /// description longer than this is not a pose being described.
    /// </summary>
    public const int MaxDescription = 4000;

    public DecomposeDescriptionValidator()
    {
        RuleFor(d => d.Description)
            .Must(description => !string.IsNullOrWhiteSpace(description))
            .WithMessage("'description' must not be blank.")
            .MaximumLength(MaxDescription);

        RuleFor(d => d.Language)
            .Must(Languages.IsValid)
            .WithMessage($"'language' must be one of: {string.Join(", ", Languages.All)}, or absent.");
    }
}
