# The joint table — `Api/joints.json`

What every joint may do is configuration, not code. One entry per joint, three channels each:

```json
"shoulder_L": {
  "flex":  { "axis": "x", "sign": -1, "min": -60, "max": 180, "label": "Arm forward (+) / back (−)" },
  "abd":   { "axis": "z", "sign":  1, "min": -60, "max":  90, "label": "Arm out to the side (+) / across body (−)" },
  "twist": { "axis": "y", "sign":  1, "min": -90, "max":  90, "label": "Rotate outward (+) / inward (−)" }
},
"knee_L": {
  "flex":  { "axis": "x", "sign": 1, "min": 0, "max": 150, "label": "Bend (+): heel toward butt (0 = straight)" },
  "abd":   { "axis": "z", "sign": 1, "min": 0, "max": 0, "label": "Spread apart (+) / together (−)" },
  "twist": { "axis": "y", "sign": 1, "min": 0, "max": 0, "label": "Rotate outward (+) / inward (−)" }
}
```

| Field | Means |
| --- | --- |
| `flex` | bending in the joint's main plane — forward/back for a limb, curling for a finger |
| `abd` | swinging sideways out of that plane — abduction, leaning, deviating, spreading |
| `twist` | rotation about the segment's own long axis |
| `axis` | the joint's own local axis the channel turns about: `x`, `y` or `z` |
| `sign` | which way round it the positive degrees go, `1` or `-1` — the **direction** |
| `min` / `max` | how far it goes each way, in degrees. Both must straddle 0 |
| `label` | what a positive value does, in English — see *Translations* below |
| `order` | optional, the three channels outermost-first; absent means `flex · abd · twist` |

**`min` = `max` = 0 locks the channel.** That joint does not have it: the SPA leaves it out of the
joint's degrees of freedom entirely, so there is no slider and no unlock button — nothing the user
can touch. A locked channel still carries its `axis` and `sign`, so opening one is a change to two
numbers and nothing else:

```jsonc
"knee_L": { "twist": { "min": -15, "max": 15 } }   // the knee can now rotate a little
```

## Who reads it

`Program.cs` inserts `joints.json` at the **bottom** of the configuration chain, so everything above
overrides it — `appsettings.json`, `appsettings.Development.json`, user-secrets, the environment:

```bash
Joints__knee_L__flex__max=120 dotnet run --project Api/Api.csproj
Joints__knee_L__flex__max=120 docker compose up api
```

`GET /api/joints` answers the bound table, and the SPA asks for it in a `provideAppInitializer`
before it bootstraps (`Web/src/app/services/joints-api.ts`), so the figure on screen is built from
the same limits the backend has. **The limits are still enforced in the SPA only** — `Bll`'s
validators check the *shape* of a saved pose (an object of objects of finite numbers), never its
anatomy, and that is deliberate: see `Bll/AGENTS.md`.

## One entry per LEFT joint

The table holds the centre line and the left side; `Web/src/app/core/joint-defs.ts` mirrors the
right from it, flipping the sign of every `y`- and `z`-axis channel (`x` rotations are
mirror-invariant). That is what makes one channel value mean the same thing on both sides:
`{ shoulder_L: { abd: 90 }, shoulder_R: { abd: 90 } }` raises both arms outward. Write a limit
once; `shoulder_R` is not an entry and adding one does nothing.

## `order` — when the three do not compose in the usual way

Rotations do not commute, so the order is part of the definition. Three joints need their own:

| Joint | Order | Why |
| --- | --- | --- |
| `pelvis` | `twist · flex · abd` | the whole body turns first, then leans in the direction it faces |
| `ankle_L` | `twist · flex · abd` | so the foot can point somewhere other than the knee does |
| `thumb_cmc_L` | `abd · flex · twist` | the thumb swings away from the hand before it folds across it |

Everything else composes `flex · abd · twist` and leaves `order` out. Note that `IConfiguration`
sorts an object's children alphabetically, so the order can **not** be read from the order the
channels are written in — `order` is the only thing that says it.

Shoulder and hip compose `flex · abd · twist`, which gimbal-locks at `abd` = 90°: the arm then lies
on the flex axis and `flex` only spins it. Reach overhead with `flex` (up to 180°) rather than
`abd` > 90°, and for a raised side arm use `abd` 90 with the rest in `twist`.

## Translations

The SPA's dictionaries (`Web/src/app/i18n/fr.ts`, `nl.ts`) key their channel descriptions on the
**English `label` text**, verbatim. Change a limit freely; change a `label` and that channel falls
back to English until the same edit is made in both dictionaries.

## The second copy

`Web/src/app/core/joints.default.json` is this file's `Joints` section, bundled into the SPA. It is
what the Node suites measure and what keeps a figure on screen when the API cannot be reached — the
Angular dev server has no access to `Api/`, so it cannot be one file. `joints.default.spec.ts` fails
the build if the two drift apart; after editing `Api/joints.json`, copy its `Joints` section over.

## Before flex / abd / twist

Joints used to name their channels in their own vocabulary — `bend`, `dev`, `inv`, `spread`, `elev`,
`protract` — and carried only the ones they had. The uniform triple is what lets one file describe
the whole skeleton. The old names map onto it without moving a rotation:

| Was | Is | On |
| --- | --- | --- |
| `bend` | `abd` | pelvis, spine, chest, neck, head |
| `dev` | `abd` | wrist |
| `inv` | `abd` | ankle |
| `spread` | `abd` | fingers, thumb, toes |
| `elev` | `abd` | clavicle |
| `protract` | `twist` | clavicle |

The `RenameChannelsToFlexAbdTwist` migration renames the keys inside the `jsonb` of the rows written
before it, in both directions. A library file exported by an older build still imports: the SPA
renames the old channels on the way in and says so in the import warnings.
