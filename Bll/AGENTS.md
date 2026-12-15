# `Bll/` — business logic and validation

## Validation — FluentValidation

- All input validation uses **FluentValidation**, never data annotations (same reason as the Core invariant: the DTOs being validated live in `Core`, which takes no packages).
- Validators live in `Bll/Validators/`, one `AbstractValidator<TDto>` per incoming DTO, registered in `Api/Program.cs` with `builder.Services.AddValidatorsFromAssemblyContaining<SomeValidator>()`.
- Business rules that need data (uniqueness, existence) go in the validator via an injected `Core` interface — keep them out of the controller.
- Controllers stay thin: model-bind, let validation run, call the `Bll` service, map the result to an `IActionResult`. Domain exceptions from `Core/Exceptions/` are turned into status codes in one place (exception-handling middleware or an `IExceptionHandler`), not caught per action.

## This project

`Bll.csproj` — net10.0 class library, references `Core` and `Dal`, carries `FluentValidation`.

| Folder / file | Holds |
| --- | --- |
| `Services/` | `PositionService`, `PoseService`, `MoveService`, `LibraryService` (the three lists in one document) and `DecomposeService` (what the user typed, split per body part) |
| `Validators/` | one `AbstractValidator<T>` per incoming DTO, plus `JsonRules` for the parts that are free-form JSON |
| `Json.cs` | the only conversion between a DTO's `JsonElement` and an entity's JSON text |
| `Ids.cs` | keeps the id the SPA sent, or mints one in the same shape |

`DecomposeService` is the first service that calls something outside the solution. It does so
through `IDecomposeClient`, a `Core` interface implemented in `Integration` — the same arrangement
as the repositories, so this project still references only `Core` and `Dal`. See
[`Integration/AGENTS.md`](../Integration/AGENTS.md).

The validators check the **shape** of a `jsonb` payload (an object of objects of finite numbers, a
non-empty list of steps), not anatomy: the SPA already clamps every channel against the joint limits in
`Web/src/app/core/joint-defs.ts`, and duplicating that table here would mean two copies to keep in step.
The one rule that needs the database — a move whose step names a saved pose that must exist — is in
`SaveMoveValidator` via an injected `IPoseRepository`, not in a controller.
