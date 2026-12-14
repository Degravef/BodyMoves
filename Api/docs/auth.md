# Auth — ASP.NET Core Identity

- Identity with the EF Core stores. The context derives from `IdentityDbContext<ApplicationUser, ApplicationRole, Guid>` (or the key type you pick) and lives in `Dal`.
- **`ApplicationUser` lives in `Dal`, not `Core`.** It inherits `IdentityUser<…>`, which comes from `Microsoft.AspNetCore.Identity`, so it cannot sit in a dependency-free project. This is the one place the "Identity" and "Core has no dependencies" rules collide — resolve it this way, every time:
  - Core entities reference a user by **foreign key only** (`Guid UserId`), never by navigation to `ApplicationUser`.
  - Any user-shaped data Core needs (a `UserDto`, an `IUserService` contract) is declared in `Core` as plain types; `Bll`/`Dal` map `ApplicationUser` onto them.
  - Identity-specific configuration (`ApplicationUserConfiguration`, role seeding) is just another `IEntityTypeConfiguration<T>` in `Dal/Configurations/`.
- `UserManager`/`SignInManager` are used from `Bll` services behind a `Core` interface, so controllers depend on the contract, not on Identity.
- The HTTP-facing half — password hashing options, token/cookie setup, `AddAuthentication` / `AddAuthorization`, policies — is configured in `Api/Program.cs`. Authorization is declared on controllers with `[Authorize]` / policy names; roles and policy names are `const string` in `Core/Constants/`.
