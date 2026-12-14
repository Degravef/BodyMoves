# Creating the tier projects

`Core/`, `Dal/` and `Bll/` do not exist yet. Create them as flat folders at the repository root, next to `Api/`:

```bash
dotnet new classlib -o Core -f net10.0
dotnet new classlib -o Dal  -f net10.0
dotnet new classlib -o Bll  -f net10.0
dotnet sln BodyMoves.slnx add Core/Core.csproj Dal/Dal.csproj Bll/Bll.csproj
dotnet add Dal/Dal.csproj reference Core/Core.csproj
dotnet add Bll/Bll.csproj reference Core/Core.csproj Dal/Dal.csproj
dotnet add Api/Api.csproj reference Bll/Bll.csproj Dal/Dal.csproj Core/Core.csproj
```

Use `dotnet sln BodyMoves.slnx add` rather than hand-editing the slnx.

Once a tier exists, move its slice of these notes down into its own `CLAUDE.md`/`AGENTS.md` pair — `core-layer.md` to `Core/`, `data-access.md` to `Dal/`, `validation.md` to `Bll/` — and drop the matching import from `Api/AGENTS.md`. They live under `Api/docs/` only because `Api/` is the single backend project that exists today.
