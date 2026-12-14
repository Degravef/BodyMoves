# Stickboy — 3D skeleton demo (Angular)

An Angular 22 port of [kung-fu](https://github.com/degravef/kung-fu) ([live](https://degravef.github.io/kung-fu/)):
a 3D stickboy in the browser where **every joint of the body, both hands and both feet is identifiable** —
hover for its name, click to select it, find it in the joint list, rotate it with sliders.

```bash
npm start        # ng serve -> http://localhost:4200
npm run build    # ng build
npm test         # vitest (jsdom) via ng test — 533 checks
```

## Database and API

Saved positions, poses and moves live in **Postgres**, behind the BodyMoves API (`Api/`) — one table per kind,
the entry itself in a `jsonb` column. `ng serve` forwards `/api` to `http://localhost:5210`
(`proxy.conf.json`), so the database and the API have to be up alongside it. All three commands run from the
**repository root**:

```bash
docker compose up -d db                              # Postgres 18 on localhost:5432
dotnet ef database update -p Dal/Dal.csproj -s Api/Api.csproj
dotnet run --project Api/Api.csproj                  # http://localhost:5210
```

`dotnet ef` is a global tool (`dotnet tool install -g dotnet-ef`). On this machine it cannot find the SDK on its
own — export both of these first, or every command below fails with *"You must install .NET to run this
application"*:

```bash
export DOTNET_ROOT=~/.dotnet
export DOTNET_ROLL_FORWARD=LatestMajor
```

### Migrations

Migrations live in `Dal/Migrations/`; `Dal` holds the model and `Api` is the startup project, hence the two
flags on every command. They are **not** applied automatically when the API starts.

```bash
# after changing an entity in Core/Entities/ or its IEntityTypeConfiguration<T> in Dal/Configurations/
dotnet ef migrations add <Name> -p Dal/Dal.csproj -s Api/Api.csproj -o Migrations

# write the pending migrations to the database
dotnet ef database update       -p Dal/Dal.csproj -s Api/Api.csproj

# undo the last migration — only while it has NOT been applied yet
dotnet ef migrations remove     -p Dal/Dal.csproj -s Api/Api.csproj

dotnet ef migrations list       -p Dal/Dal.csproj -s Api/Api.csproj
```

To roll the database back to an earlier migration, name it as the target (`0` = empty database):

```bash
dotnet ef database update <EarlierMigrationName> -p Dal/Dal.csproj -s Api/Api.csproj
```

Starting over from scratch — this **destroys every saved entry**:

```bash
docker compose down -v && docker compose up -d db
dotnet ef database update -p Dal/Dal.csproj -s Api/Api.csproj
```

## How it's built

Two layers: plain TypeScript modules that know nothing about Angular, and the components around them.

| File | Role |
| --- | --- |
| `src/app/core/joint-defs.ts` | **The skeleton as pure data**: 101 named nodes (79 joints + 22 end points: fingertips, toe tips, heels), parent hierarchy, rest offsets, and per-joint rotation *channels* (`flex`, `abd`, `twist`, `spread`…) with axis, sign, limits and a human-readable meaning. Only the left side is written; the right side is mirrored. |
| `src/app/core/stickboy.ts` | Builds the three.js scene graph from that data (one `Object3D` per joint, nested like the skeleton, a sphere marker + a bone each), applies a pose, keeps the feet on the floor. Needs no DOM. |
| `src/app/core/poses.ts` | Named poses as plain data, the built-in move, plus `lerpPose` for blending A → B. |
| `src/app/core/positions.ts` | Saved positions / poses / moves: capture, apply, and the validation of imported files. |
| `src/app/i18n/` | English / French (BE) / Dutch (BE). `I18n` keeps the language in a signal, so every template that calls `t()` re-renders when it changes. |

**Conventions** (also in the header of `joint-defs.ts`): +Y up, +Z = the way the character faces, +X = its *left*.
Colours: cyan = left, orange = right, white = centre line. A channel value means the same thing on both sides, so
`{ shoulder_L: { abd: 90 }, shoulder_R: { abd: 90 } }` raises both arms.

**A pose** is data, not code:

```ts
{ label: 'Straight punch', root: { x: 0, z: 0, lift: 0 },
  joints: { shoulder_R: { flex: 98 }, elbow_R: { flex: 4, twist: -90 }, index_mcp_R: { flex: 88 } } }
```

A **move** is a timed path through poses (see `MOVES` in `core/poses.ts`); the ▶ button in the pose bar plays it.
Each step blends channel-by-channel from the previous pose (`lerpPose(a, b, t)`). Moving a slider by hand cancels a running move.

## Components and services

| Piece | Role |
| --- | --- |
| `pages/stickboy/` | The page: the CSS grid with the two side panels around the 3D stage (lazy-loaded route `''`). |
| `components/viewport/` | Scene, camera, `OrbitControls`, screen-space joint picking, the animation frame. Labels and the tooltip follow the camera every frame, so they are written straight to the DOM instead of going through signals. |
| `components/joint-tree/` | Joint list with search, grouped by region and by finger / toe, plus the Joints / Positions tabs. |
| `components/inspector/` | The selected joint: where it sits, what moves with it, one slider per channel, its world position. |
| `components/toolbar/`, `components/pose-bar/` | Camera views, display toggles, language and theme; the pose and move buttons. |
| `components/positions-panel/`, `components/move-builder/` | The Positions tab: save / apply / rename / delete, and the move builder. |
| `services/skeleton-store.ts` | The one `Stickboy` plus the shared state (selection, hover, toggles). `poseVersion` is bumped whenever the figure changes. |
| `services/playback.ts` | Plays poses and moves; `advance(dt)` is driven by the viewport's animation frame. |
| `services/library-store.ts` | The user's saved positions / poses / moves, loaded once from `GET /api/library` and written back entry by entry, plus the export / import. `services/library-api.ts` is the only place that knows the wire shapes. |
| `services/layout.ts`, `services/theme.ts` | Folding (remembered per screen width) and fullscreen; dark / light. |

Styles are global (`src/styles.scss`, ported unchanged): the layout is one grid with flex rows inside, so the
component hosts in between are `display: contents` and the original selectors keep working.

## Saved positions (hands, arms, legs, feet, torso)

The **Positions** tab saves the current position of one body part and applies it later.
Hands, arms, legs and feet share **one list for both sides**: a position is stored with side-less joint names
(`shoulder`, `index_mcp`) and applied to Left, Right or both — the right side is the exact mirror image.
The torso is on the centre line and has no side.

- **Whole pose** saves the entire current pose under a name; it appears as a dashed **★ button in the pose bar**.
- **Move** builds a move from an ordered list of poses, each with the seconds taken to blend into it. Preview it,
  save it, and it gets a dashed **▶ button in the bottom bar**.
- Your entries live in Postgres, through the API; built-in examples ship with the app and are read-only.
  A change shows at once and is sent afterwards — if the server does not answer, the panel says so and the entry is
  only on the page until you export it.
- **Export…** writes `kungfu-positions.json`, **Import…** merges a file back (same `id` = updated, names kept unique).
  Imports are validated: broken entries are skipped with the exact path of the problem, out-of-range degrees are
  clamped and reported.

```json
{ "format": "kungfu-positions", "version": 1,
  "positions": {
    "hand": [ { "id": "user:k3x9", "name": "Claw", "joints": { "index_mcp": { "flex": 40, "spread": 5 } } } ],
    "arm": [], "leg": [], "foot": [], "torso": []
  },
  "poses": [], "moves": [] }
```

## Tests

`npm test` runs Vitest (jsdom). The skeleton, kinematics, pose, position and translation suites are ported from the
original site's `node --test` suite and assert the same invariants (mirroring signs, joint limits, auto-grounding,
pose plausibility, import validation). On top of them, component specs render the joint tree, the positions tab and
the pose bar. `tsconfig.spec.json` relaxes strictness for the ported suites; the app code is checked strictly.

```bash
npx ng test --no-watch --include "src/app/core/kinematics.spec.ts"   # one file
```

## Good to know

- Finger joints are tiny, so picking is done in screen space (nearest joint under the cursor, front-most wins)
  rather than by ray-casting. Use the **Left hand / Right hand** views or double-click a joint to fly to it.
- `shoulder`/`hip` `abd` is capped at 90°: past that the flex·abd·twist Euler order hits a pole (`flex` would stop
  working). Reach overhead with `flex` (up to 180°).
- `Stickboy.setPose` clamps values to joint limits and returns what it clamped.
- The app is **zoneless**: nothing relies on zone.js, and per-frame work never writes a signal it does not have to.
