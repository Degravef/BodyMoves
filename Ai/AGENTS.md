# `Ai/`

`Ai.csproj` — net10.0 class library, empty so far. It is where pose generation goes: turning the natural-language description the user types in `Web/` into a skeleton pose.

It sits outside the 3-tier backend: it may reference `Core/` for entities, DTOs and interfaces, and nothing else backend-side.

Backend architecture rules: see `Api/AGENTS.md`.
