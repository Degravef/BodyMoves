using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace Api.Filters;

/// <summary>
/// Runs the FluentValidation validator for every bound action argument that has one, and answers
/// 400 with a problem document when it fails.
///
/// This is what lets controllers stay thin: an action is only ever entered with a valid body, so it
/// model-binds, calls the Bll service and maps the result — no <c>if (!ModelState.IsValid)</c>
/// repeated in every method.
/// </summary>
public class ValidationFilter(IServiceProvider services) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var errors = new ModelStateDictionary();

        foreach (var (name, argument) in context.ActionArguments)
        {
            if (argument is null) continue;
            if (services.GetService(typeof(IValidator<>).MakeGenericType(argument.GetType())) is not IValidator validator)
                continue;

            var result = await validator.ValidateAsync(
                new ValidationContext<object>(argument),
                context.HttpContext.RequestAborted);

            foreach (var failure in result.Errors)
                errors.AddModelError(failure.PropertyName ?? name, failure.ErrorMessage);
        }

        if (!errors.IsValid)
        {
            context.Result = new BadRequestObjectResult(new ValidationProblemDetails(errors));
            return;
        }

        await next();
    }
}
