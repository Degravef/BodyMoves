using Core.Constants;
using Core.Dtos;
using FluentValidation;

namespace Bll.Validators;

/// <summary>
/// The description on its way to the decomposition. The limits mirror the Python app's
/// <c>DecomposeRequest</c>: this API is the front door now, so a body it lets through must be one
/// the other side accepts — a 422 from there would reach the user as a 502.
/// </summary>
public class DecomposeDescriptionValidator : AbstractValidator<DecomposeDescriptionDto>
{
    /// <summary>Same cap as <c>description: str = Field(min_length=1, max_length=4000)</c>.</summary>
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
