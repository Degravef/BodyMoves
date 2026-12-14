# The tier projects

`Core/`, `Dal/` and `Bll/` are flat folders at the repository root, next to `Api/`. They were created
with:

```bash
dotnet new classlib -o Core -f net10.0
dotnet new classlib -o Dal  -f net10.0
dotnet new classlib -o Bll  -f net10.0
dotnet sln BodyMoves.slnx add Core/Core.csproj Dal/Dal.csproj Bll/Bll.csproj
dotnet add Dal/Dal.csproj reference Core/Core.csproj
dotnet add Bll/Bll.csproj reference Core/Core.csproj Dal/Dal.csproj
dotnet add Api/Api.csproj reference Bll/Bll.csproj Dal/Dal.csproj Core/Core.csproj
```

Use `dotnet sln BodyMoves.slnx add` rather than hand-editing the slnx; it drops the new project at the
top level, so move it into its own `<Folder Name="/Name/">` afterwards to match the layout of the rest.

Each tier now carries its own `CLAUDE.md`/`AGENTS.md` pair — [`Core/AGENTS.md`](../../Core/AGENTS.md),
[`Dal/AGENTS.md`](../../Dal/AGENTS.md), [`Bll/AGENTS.md`](../../Bll/AGENTS.md) — which is where that
tier's rules live. Only what is genuinely cross-tier stays under `Api/docs/`.
