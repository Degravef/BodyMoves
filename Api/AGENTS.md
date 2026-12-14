# Backend (`Api/`, and the tiers around it)

The backend is a **3-tier + Core** solution: `Api → Bll → Dal → Core`, one-way, with `Core` depending on nothing at all. The rules are split one file per topic below — all of them apply to any backend change.

- @docs/tiers.md — the four projects and the one-way dependency direction
- @docs/core-layer.md — what `Core` may contain, and why it takes no packages
- @docs/data-access.md — EF Core, `IEntityTypeConfiguration<T>`, migrations
- @docs/auth.md — ASP.NET Core Identity, and where `ApplicationUser` lives
- @docs/validation.md — FluentValidation, validator placement, thin controllers
- @docs/adding-tiers.md — creating `Core/`, `Dal/`, `Bll/` and wiring the references

## This project

`Api.csproj` — net10.0, `Microsoft.NET.Sdk.Web`, the HTTP entry point and the only composition root. Controllers, `Program.cs` DI wiring, the auth pipeline and the exception-to-status-code handler live here; nothing else does.

It still carries the `WeatherForecast` minimal-API scaffold from `dotnet new webapi`. Treat that as placeholder, not as a pattern to copy.

```bash
dotnet run --project Api/Api.csproj
dotnet build BodyMoves.slnx
```
