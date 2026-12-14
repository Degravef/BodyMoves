# Validation — FluentValidation

- All input validation uses **FluentValidation**, never data annotations (same reason as the Core invariant: the DTOs being validated live in `Core`, which takes no packages).
- Validators live in `Bll/Validators/`, one `AbstractValidator<TDto>` per incoming DTO, registered in `Api/Program.cs` with `builder.Services.AddValidatorsFromAssemblyContaining<SomeValidator>()`.
- Business rules that need data (uniqueness, existence) go in the validator via an injected `Core` interface — keep them out of the controller.
- Controllers stay thin: model-bind, let validation run, call the `Bll` service, map the result to an `IActionResult`. Domain exceptions from `Core/Exceptions/` are turned into status codes in one place (exception-handling middleware or an `IExceptionHandler`), not caught per action.
