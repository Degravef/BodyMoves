import { ChannelDef, JOINT_DEFS, JointDef } from './joint-defs';
import { BUILTIN_POSE_ORDER, MoveStep } from './poses';
import { ChannelValues, RootOffset, Stickboy } from './stickboy';

/**
 * Saved POSITIONS of a body part (hand, arm, leg, torso) — DOM-free, so it runs in Node and tests.
 *
 * A position only touches the joints of its part, and is stored with SIDE-LESS joint names
 * (`shoulder`, `index_mcp`). Channel values mean the same thing on both sides (see joint-defs.ts),
 * so one list of hand / arm / leg positions serves the left AND the right side: applying it to the
 * other side is the mirror image. Torso joints sit on the centre line and have no side.
 *
 * File format (export / import):
 *   { "format": "kungfu-positions", "version": 1,
 *     "positions": { "hand": [ { "id", "name", "joints": { "index_mcp": { "flex": 88 } } } ], "arm": [], "leg": [], "foot": [], "torso": [] },
 *     "poses": [ { "id", "name", "root": { "x", "z", "lift" }, "joints": { "elbow_L": { "flex": 90 }, … } } ] }
 *
 * `poses` are WHOLE-BODY poses: they use real (sided) joint names and also keep the root offset.
 * They show up in the pose bar at the bottom of the page.
 *
 * `moves`: [ { "id", "name", "steps": [ { "pose": "guard" | "user:…", "duration": 0.45 } ] } ]
 * An ordered list of poses (a built-in pose key, or the id of a saved pose); `duration` is the number of
 * seconds taken to blend INTO that pose from the previous one (the first step blends from wherever you are).
 */

export const FORMAT = 'kungfu-positions';
export const VERSION = 1;
export const PARTS = ['hand', 'arm', 'leg', 'foot', 'torso'] as const;
export type Part = (typeof PARTS)[number];
/** What a list in the Positions tab can hold: a body part, the whole-body poses, or the moves. */
export type ListKey = Part | 'pose' | 'move';
export const SIDED: Record<Part, boolean> = {
  hand: true,
  arm: true,
  leg: true,
  foot: true,
  torso: false,
};
export const MAX_NAME = 60;

/** Cap of a position's description — prose, so far longer than a name. Mirrors `LibraryFormat.MaxDescription`. */
export const MAX_DESCRIPTION = 500;
export const MAX_STEPS = 50;
export const DURATION = { min: 0.05, max: 10 };

export interface StoredPosition {
  id: string;
  /** The short label the list shows — a reference token, reusable inside a longer description. */
  name: string;
  /**
   * What the position is, in words ("tous les doigts enroulés sur la paume, le pouce par-dessus").
   * Optional, and absent on built-ins. The API embeds it, which is how the pose generator finds a
   * saved position instead of paying a model call to re-create it.
   */
  description?: string;
  builtin?: boolean;
  joints: Record<string, ChannelValues>;
}

export interface StoredPose extends StoredPosition {
  root: RootOffset;
}

export interface StoredMove {
  id: string;
  name: string;
  steps: MoveStep[];
}

export interface Library {
  format: string;
  version: number;
  positions: Record<Part, StoredPosition[]>;
  poses: StoredPose[];
  moves: StoredMove[];
}

export interface ValidationResult {
  library: Library;
  errors: string[];
  warnings: string[];
  fatal: boolean;
}

const baseOf = (name: string) => name.replace(/_[LR]$/, '');

/** Which skeleton joints belong to a part (articulated joints only, side-less names). */
const PART_FILTER: Record<Part, (d: JointDef) => boolean> = {
  hand: (d) => d.region === 'Left hand',
  arm: (d) => d.region === 'Left arm',
  leg: (d) => d.region === 'Left leg',
  foot: (d) => d.region === 'Left foot',
  torso: (d) => d.region === 'Body',
};

const defsOf = (part: Part) =>
  JOINT_DEFS.filter((d) => d.kind === 'joint' && d.side !== 'R' && PART_FILTER[part](d));

/** Side-less joint names of a part, in skeleton order. */
export const partBaseNames = (part: Part) => defsOf(part).map((d) => baseOf(d.name));

/** Real joint names for a part on one side ('L' | 'R'); torso ignores the side. */
export const partJointNames = (part: Part, side: string | null) =>
  partBaseNames(part).map((b) => (SIDED[part] ? `${b}_${side}` : b));

const limitsOf = (part: Part) =>
  new Map(
    defsOf(part).map((d) => [
      baseOf(d.name),
      new Map<string, ChannelDef>(d.dof.map((c) => [c.channel, c])),
    ]),
  );

/**
 * What a channel used to be called, before every joint settled on flex / abd / twist. A file
 * exported by an older build still spells them this way, so an import renames them rather than
 * rejecting the entry — the rotation is the same one, only the name changed.
 */
const LEGACY_CHANNELS: Record<string, string> = {
  bend: 'abd',
  dev: 'abd',
  inv: 'abd',
  spread: 'abd',
  elev: 'abd',
  protract: 'twist',
};

/* --------------------------------------------------------------- capture / apply */

const round = (v: number) => Math.round(v * 10) / 10;

/** Read the current values of a part from a Stickboy into a side-less position (non-zero channels only). */
export function capturePosition(
  stickboy: Stickboy,
  part: Part,
  side: string,
): Record<string, ChannelValues> {
  const joints: Record<string, ChannelValues> = {};
  for (const base of partBaseNames(part)) {
    const ch = stickboy.values.get(SIDED[part] ? `${base}_${side}` : base);
    const nz = Object.fromEntries(
      Object.entries(ch ?? {})
        .filter(([, v]) => round(v) !== 0)
        .map(([k, v]) => [k, round(v)]),
    );
    if (Object.keys(nz).length) joints[base] = nz;
  }
  return joints;
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** The whole current pose (sparse: non-zero channels only) with its root offset — what the pose bar stores. */
export function captureWholePose(stickboy: Stickboy): {
  root: RootOffset;
  joints: Record<string, ChannelValues>;
} {
  const { root, joints } = stickboy.getPose();
  const out: Record<string, ChannelValues> = {};
  for (const [name, ch] of Object.entries(joints)) {
    const nz = Object.fromEntries(
      Object.entries(ch)
        .filter(([, v]) => round(v) !== 0)
        .map(([k, v]) => [k, round(v)]),
    );
    if (Object.keys(nz).length) out[name] = nz;
  }
  return { root: { x: round3(root.x), z: round3(root.z), lift: round3(root.lift) }, joints: out };
}

/** Save a move (ordered steps of { pose, duration }); returns the stored entry. */
export function addMove(lib: Library, name: string, steps: MoveStep[], id = makeId()): StoredMove {
  const list = lib.moves;
  const entry: StoredMove = {
    id,
    name: uniqueName(list, cleanName(name) || 'Move'),
    steps: steps.map((s) => ({ pose: s.pose, duration: s.duration })),
  };
  list.push(entry);
  return entry;
}

/** Replace the name and steps of a saved move. */
export function updateMove(
  lib: Library,
  id: string,
  name: string,
  steps: MoveStep[],
): StoredMove | null {
  const m = lib.moves.find((x) => x.id === id);
  if (!m) return null;
  m.name = uniqueName(
    lib.moves.filter((x) => x !== m),
    cleanName(name) || m.name,
  );
  m.steps = steps.map((s) => ({ pose: s.pose, duration: s.duration }));
  return m;
}

/** Names of the saved moves that use a pose (to warn before deleting it). */
export const movesUsing = (lib: Library, poseId: string) =>
  lib.moves.filter((m) => m.steps.some((s) => s.pose === poseId)).map((m) => m.name);

/** Save a whole pose: returns the stored entry ({ id, name, root, joints }). */
export function addWholePose(
  lib: Library,
  name: string,
  pose: { root: RootOffset; joints: Record<string, ChannelValues> },
  id = makeId(),
): StoredPose {
  const entry = addPosition(lib, 'pose', name, pose.joints, id) as StoredPose;
  entry.root = pose.root;
  return entry;
}

/**
 * Apply a position to one side ('L' | 'R' | 'both'; ignored for the torso). Every joint of the part is
 * reset first, so the position fully defines it. Returns the values clamped to joint limits.
 */
export function applyPosition(
  stickboy: Stickboy,
  part: Part,
  side: string | null,
  position: { joints?: Record<string, ChannelValues> },
) {
  const sides = !SIDED[part] ? [null] : side === 'both' ? ['L', 'R'] : [side];
  const clamped = [];
  for (const s of sides) {
    const partial: Record<string, ChannelValues> = {};
    for (const [base, ch] of Object.entries(position.joints ?? {}))
      partial[SIDED[part] ? `${base}_${s}` : base] = ch;
    clamped.push(...stickboy.setPartial(partJointNames(part, s), partial));
  }
  return clamped;
}

/* ------------------------------------------------------------------ built-ins */

/* The ready-made positions used to be declared here, computed by handShape() and toesPose().
   They are rows of the database since the SeedBuiltins migration — a table compiled into this
   app could never be searched by the matching step, which is why they moved. They arrive through
   GET /api/library with everything else and are told apart by their id; their values live in
   Dal/Seed/builtins.json, and core/builtins.fixture.ts is the copy the geometry suites measure. */

/** An entry that ships with the app: read-only, and never written by an export. */
export const isBuiltin = (entry: { id: string }) => entry.id.startsWith('builtin:');

/* -------------------------------------------------------------------- library */

export const emptyLibrary = (): Library => ({
  format: FORMAT,
  version: VERSION,
  positions: Object.fromEntries(PARTS.map((p) => [p, [] as StoredPosition[]])) as unknown as Record<
    Part,
    StoredPosition[]
  >,
  poses: [],
  moves: [],
});

/** The list a part name refers to; 'pose' = the whole-body poses. */
const listOf = (lib: Library, part: ListKey): { id: string; name: string }[] =>
  part === 'pose' ? lib.poses : part === 'move' ? lib.moves : lib.positions[part];

export const makeId = () =>
  `user:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Unique display name within a part: "Fist", then "Fist (2)", "Fist (3)"… */
function uniqueName(list: { name: string }[], wanted: string): string {
  const names = new Set(list.map((p) => p.name.toLowerCase()));
  if (!names.has(wanted.toLowerCase())) return wanted;
  for (let n = 2; ; n++)
    if (!names.has(`${wanted} (${n})`.toLowerCase())) return `${wanted} (${n})`;
}

/** Collapsed and capped, but newlines survive: a description is prose, not a label. */
const cleanDescription = (text: unknown) =>
  String(text ?? '')
    .trim()
    .slice(0, MAX_DESCRIPTION);

const cleanName = (name: unknown) =>
  String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, MAX_NAME);

/** Add a position; returns the stored entry (name made unique). */
export function addPosition(
  lib: Library,
  part: ListKey,
  name: string,
  joints: Record<string, ChannelValues>,
  id = makeId(),
  description = '',
): StoredPosition {
  const list = listOf(lib, part);
  const clean = cleanDescription(description);
  const entry: StoredPosition = {
    id,
    name: uniqueName(list, cleanName(name) || 'Position'),
    // Written only when there is one, so an exported file keeps the shape it had before the
    // field existed and a round-trip through it stays identical.
    ...(clean ? { description: clean } : {}),
    joints,
  };
  (list as StoredPosition[]).push(entry);
  return entry;
}

export function removePosition(lib: Library, part: ListKey, id: string): boolean {
  const list = listOf(lib, part);
  const i = list.findIndex((p) => p.id === id);
  if (i >= 0) list.splice(i, 1);
  return i >= 0;
}

export function renamePosition(lib: Library, part: ListKey, id: string, name: string): boolean {
  const list = listOf(lib, part);
  const p = list.find((x) => x.id === id);
  if (!p) return false;
  const wanted = cleanName(name);
  if (!wanted) return false;
  p.name = uniqueName(
    list.filter((x) => x !== p),
    wanted,
  );
  return true;
}

export const allPositions = (lib: Library, part: Part) => [...lib.positions[part]];

/* ----------------------------------------------------------- export / import */

export const serialize = (lib: Library) => {
  // The entries that ship with the app are not the user's to carry around: they are seeded, the
  // importer rejects their reserved ids, and a file holding them would fail to come back in.
  const mine = <T extends { id: string }>(entries: T[]) => entries.filter((e) => !isBuiltin(e));
  const theirs: Library = {
    ...lib,
    positions: Object.fromEntries(
      PARTS.map((p) => [p, mine(lib.positions[p])]),
    ) as unknown as Record<Part, StoredPosition[]>,
    poses: mine(lib.poses),
    moves: mine(lib.moves),
  };
  return `${JSON.stringify(theirs, null, 2)}\n`;
};

/**
 * A move step out of an exported file, pointed at the row it means.
 *
 * Files written before the built-ins moved into the database name a pose by its bare key
 * ("guard"); the same pose is a row called "builtin:pose:guard" now. Mapping the eight old keys
 * keeps those files importable — there is no ambiguity, because a saved pose's id has always
 * started with "user:".
 */
const poseRef = (key: string) =>
  BUILTIN_POSE_ORDER.includes(`builtin:pose:${key}`) ? `builtin:pose:${key}` : key;

export const countPositions = (lib: Library) =>
  PARTS.reduce((n, p) => n + lib.positions[p].length, 0) + lib.poses.length + lib.moves.length;

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Check untrusted data (an imported file, or later an LLM answer). Never throws.
 * Returns { library, errors, warnings }: `library` holds every VALID position; invalid ones are skipped
 * and described in `errors` with the exact path. Out-of-range values are clamped and listed in `warnings`.
 */
export function validateLibrary(
  data: unknown,
  { knownPoseIds = [] as string[] } = {},
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const library = emptyLibrary();
  const fail = (reason: string): ValidationResult => ({
    library,
    errors: [reason],
    warnings,
    fatal: true,
  });

  if (!isObj(data)) return fail('the file is not a JSON object');
  if (data['format'] !== FORMAT)
    return fail(`"format" should be "${FORMAT}" (found ${JSON.stringify(data['format'])})`);
  if (!Number.isInteger(data['version']) || (data['version'] as number) < 1)
    return fail('"version" must be a whole number ≥ 1');
  if ((data['version'] as number) > VERSION)
    return fail(`file version ${data['version']} is newer than this app understands (${VERSION})`);
  if (!isObj(data['positions']))
    return fail('"positions" must be an object with hand / arm / leg / torso lists');

  const positions = data['positions'];
  for (const key of Object.keys(positions)) {
    if (!(PARTS as readonly string[]).includes(key))
      errors.push(`positions.${key}: unknown body part (use ${PARTS.join(', ')})`);
  }

  const seenIds = new Set<string>();
  for (const part of PARTS) {
    const list = positions[part];
    if (list === undefined) continue;
    if (!Array.isArray(list)) {
      errors.push(`positions.${part}: must be a list`);
      continue;
    }
    const limits = limitsOf(part);
    list.forEach((p: unknown, i: number) => {
      const at = `positions.${part}[${i}]`;
      const problems: string[] = [];
      if (!isObj(p)) {
        errors.push(`${at}: must be an object`);
        return;
      }
      const name = cleanName(p['name']);
      if (!name) problems.push(`${at}.name: a non-empty text is required`);
      if (typeof p['name'] === 'string' && p['name'].trim().length > MAX_NAME)
        warnings.push(`${at}.name: shortened to ${MAX_NAME} characters`);
      if (p['description'] !== undefined && typeof p['description'] !== 'string')
        problems.push(`${at}.description: must be a text when present`);
      if (typeof p['description'] === 'string' && p['description'].trim().length > MAX_DESCRIPTION)
        warnings.push(`${at}.description: shortened to ${MAX_DESCRIPTION} characters`);
      const description = cleanDescription(p['description']);
      if (p['id'] !== undefined && (typeof p['id'] !== 'string' || !p['id']))
        problems.push(`${at}.id: must be a non-empty text when present`);
      if (typeof p['id'] === 'string' && p['id'].startsWith('builtin:'))
        problems.push(`${at}.id: "builtin:" ids are reserved`);
      if (!isObj(p['joints']))
        problems.push(`${at}.joints: must be an object like { "elbow": { "flex": 90 } }`);

      const joints: Record<string, ChannelValues> = {};
      const localWarnings: string[] = [];
      if (isObj(p['joints'])) {
        for (const [joint, channels] of Object.entries(p['joints'])) {
          const jl = limits.get(joint);
          if (!jl) {
            problems.push(
              `${at}.joints.${joint}: not a joint of the ${part} (valid: ${[...limits.keys()].join(', ')})`,
            );
            continue;
          }
          if (!isObj(channels)) {
            problems.push(`${at}.joints.${joint}: must be an object of channel values`);
            continue;
          }
          const out: ChannelValues = {};
          for (const [raw, v] of Object.entries(channels)) {
            const ch = jl.has(raw) ? raw : (LEGACY_CHANNELS[raw] ?? raw);
            if (ch !== raw)
              localWarnings.push(`${at}.joints.${joint}.${raw}: read as "${ch}", its name today`);
            const c = jl.get(ch);
            if (!c)
              problems.push(
                `${at}.joints.${joint}.${ch}: unknown channel (valid: ${[...jl.keys()].join(', ')})`,
              );
            else if (typeof v !== 'number' || !Number.isFinite(v))
              problems.push(
                `${at}.joints.${joint}.${ch}: must be a finite number of degrees (found ${JSON.stringify(v)})`,
              );
            else {
              const got = Math.min(c.max, Math.max(c.min, v));
              if (got !== v)
                localWarnings.push(
                  `${at}.joints.${joint}.${ch}: ${v}° is outside ${c.min}…${c.max}°, clamped to ${got}°`,
                );
              out[ch] = got;
            }
          }
          if (Object.keys(out).length) joints[joint] = out;
        }
      }

      if (problems.length) {
        errors.push(...problems);
        return;
      }
      warnings.push(...localWarnings);
      let id = (p['id'] as string | undefined) ?? makeId();
      if (seenIds.has(`${part}/${id}`)) {
        warnings.push(`${at}.id: "${id}" appears twice, the second one got a new id`);
        id = makeId();
      }
      seenIds.add(`${part}/${id}`);
      library.positions[part].push({ id, name, ...(description ? { description } : {}), joints });
    });
  }

  // ---- whole-body poses (real, sided joint names + root offset)
  if (data['poses'] !== undefined && !Array.isArray(data['poses']))
    errors.push('poses: must be a list');
  else {
    const limitsAll = new Map(
      JOINT_DEFS.filter((d) => d.kind === 'joint').map((d) => [
        d.name,
        new Map<string, ChannelDef>(d.dof.map((c) => [c.channel, c])),
      ]),
    );
    const ROOT_LIMITS: Record<string, [number, number]> = {
      x: [-10, 10],
      z: [-10, 10],
      lift: [0, 5],
    };
    ((data['poses'] as unknown[]) ?? []).forEach((p: unknown, i: number) => {
      const at = `poses[${i}]`;
      const problems: string[] = [];
      const localWarnings: string[] = [];
      if (!isObj(p)) {
        errors.push(`${at}: must be an object`);
        return;
      }
      const name = cleanName(p['name']);
      if (!name) problems.push(`${at}.name: a non-empty text is required`);
      if (p['id'] !== undefined && (typeof p['id'] !== 'string' || !p['id']))
        problems.push(`${at}.id: must be a non-empty text when present`);
      if (typeof p['id'] === 'string' && p['id'].startsWith('builtin:'))
        problems.push(`${at}.id: "builtin:" ids are reserved`);
      if (!isObj(p['joints']))
        problems.push(`${at}.joints: must be an object like { "elbow_L": { "flex": 90 } }`);

      const joints: Record<string, ChannelValues> = {};
      for (const [joint, channels] of Object.entries(isObj(p['joints']) ? p['joints'] : {})) {
        const jl = limitsAll.get(joint);
        if (!jl) {
          problems.push(
            `${at}.joints.${joint}: unknown joint (names look like elbow_L, index_pip_R, spine)`,
          );
          continue;
        }
        if (!isObj(channels)) {
          problems.push(`${at}.joints.${joint}: must be an object of channel values`);
          continue;
        }
        const out: ChannelValues = {};
        for (const [raw, v] of Object.entries(channels)) {
          const ch = jl.has(raw) ? raw : (LEGACY_CHANNELS[raw] ?? raw);
          if (ch !== raw)
            localWarnings.push(`${at}.joints.${joint}.${raw}: read as "${ch}", its name today`);
          const c = jl.get(ch);
          if (!c)
            problems.push(
              `${at}.joints.${joint}.${ch}: unknown channel (valid: ${[...jl.keys()].join(', ')})`,
            );
          else if (typeof v !== 'number' || !Number.isFinite(v))
            problems.push(
              `${at}.joints.${joint}.${ch}: must be a finite number of degrees (found ${JSON.stringify(v)})`,
            );
          else {
            const got = Math.min(c.max, Math.max(c.min, v));
            if (got !== v)
              localWarnings.push(
                `${at}.joints.${joint}.${ch}: ${v}° is outside ${c.min}…${c.max}°, clamped to ${got}°`,
              );
            out[ch] = got;
          }
        }
        if (Object.keys(out).length) joints[joint] = out;
      }

      const root: RootOffset = { x: 0, z: 0, lift: 0 };
      if (p['root'] !== undefined && !isObj(p['root']))
        problems.push(`${at}.root: must be an object like { "x": 0, "z": 0, "lift": 0 }`);
      for (const [k, v] of Object.entries(isObj(p['root']) ? p['root'] : {})) {
        if (!(k in ROOT_LIMITS))
          problems.push(`${at}.root.${k}: unknown (use x, z, lift — metres)`);
        else if (typeof v !== 'number' || !Number.isFinite(v))
          problems.push(
            `${at}.root.${k}: must be a finite number of metres (found ${JSON.stringify(v)})`,
          );
        else {
          const [lo, hi] = ROOT_LIMITS[k];
          const key = k as keyof RootOffset;
          root[key] = Math.min(hi, Math.max(lo, v));
          if (root[key] !== v)
            localWarnings.push(
              `${at}.root.${k}: ${v} m is outside ${lo}…${hi} m, clamped to ${root[key]} m`,
            );
        }
      }

      if (problems.length) {
        errors.push(...problems);
        return;
      }
      warnings.push(...localWarnings);
      let id = (p['id'] as string | undefined) ?? makeId();
      if (seenIds.has(`pose/${id}`)) {
        warnings.push(`${at}.id: "${id}" appears twice, the second one got a new id`);
        id = makeId();
      }
      seenIds.add(`pose/${id}`);
      library.poses.push({ id, name, joints, root });
    });
  }

  // ---- moves: ordered steps of poses
  if (data['moves'] !== undefined && !Array.isArray(data['moves']))
    errors.push('moves: must be a list');
  else {
    // The poses that ship with the app are rows now, so they are in library.poses like the rest
    // — but a file may be imported before one has loaded, and their ids are fixed, so the
    // built-in list is still accepted outright.
    const known = new Set([
      ...BUILTIN_POSE_ORDER,
      ...knownPoseIds,
      ...library.poses.map((p) => p.id),
    ]);
    ((data['moves'] as unknown[]) ?? []).forEach((m: unknown, i: number) => {
      const at = `moves[${i}]`;
      const problems: string[] = [];
      const localWarnings: string[] = [];
      if (!isObj(m)) {
        errors.push(`${at}: must be an object`);
        return;
      }
      const name = cleanName(m['name']);
      if (!name) problems.push(`${at}.name: a non-empty text is required`);
      if (m['id'] !== undefined && (typeof m['id'] !== 'string' || !m['id']))
        problems.push(`${at}.id: must be a non-empty text when present`);
      if (typeof m['id'] === 'string' && m['id'].startsWith('builtin:'))
        problems.push(`${at}.id: "builtin:" ids are reserved`);
      const steps: MoveStep[] = [];
      const rawSteps = m['steps'];
      if (!Array.isArray(rawSteps) || !rawSteps.length)
        problems.push(`${at}.steps: must be a non-empty list of { "pose", "duration" }`);
      else if (rawSteps.length > MAX_STEPS)
        problems.push(`${at}.steps: at most ${MAX_STEPS} steps (found ${rawSteps.length})`);
      else {
        rawSteps.forEach((s: unknown, j: number) => {
          const sat = `${at}.steps[${j}]`;
          if (!isObj(s)) {
            problems.push(`${sat}: must be an object like { "pose": "guard", "duration": 0.5 }`);
            return;
          }
          const ref = typeof s['pose'] === 'string' ? poseRef(s['pose']) : null;
          if (ref === null || !known.has(ref))
            problems.push(
              `${sat}.pose: unknown pose ${JSON.stringify(s['pose'])} (built-in: ${BUILTIN_POSE_ORDER.join(', ')}; or the id of a saved pose)`,
            );
          if (typeof s['duration'] !== 'number' || !Number.isFinite(s['duration']))
            problems.push(
              `${sat}.duration: must be a number of seconds (found ${JSON.stringify(s['duration'])})`,
            );
          else {
            const d = Math.min(DURATION.max, Math.max(DURATION.min, s['duration']));
            if (d !== s['duration'])
              localWarnings.push(
                `${sat}.duration: ${s['duration']} s is outside ${DURATION.min}…${DURATION.max} s, clamped to ${d} s`,
              );
            if (ref !== null) steps.push({ pose: ref, duration: d });
          }
        });
      }
      if (problems.length) {
        errors.push(...problems);
        return;
      }
      warnings.push(...localWarnings);
      let id = (m['id'] as string | undefined) ?? makeId();
      if (seenIds.has(`move/${id}`)) {
        warnings.push(`${at}.id: "${id}" appears twice, the second one got a new id`);
        id = makeId();
      }
      seenIds.add(`move/${id}`);
      library.moves.push({ id, name, steps });
    });
  }

  return { library, errors, warnings, fatal: false };
}

/** Parse + validate a file's text. `opts.knownPoseIds`: saved poses that exist outside the file (moves may use them). */
export function parseLibrary(text: string, opts?: { knownPoseIds?: string[] }): ValidationResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return {
      library: emptyLibrary(),
      errors: [`not valid JSON (${(e as Error).message})`],
      warnings: [],
      fatal: true,
    };
  }
  return validateLibrary(data, opts);
}

/** Merge validated `incoming` into `lib` (mutates lib). Same id in the same part = replaced; names stay unique. */
export function mergeLibrary(lib: Library, incoming: Library) {
  let added = 0;
  let replaced = 0;
  for (const part of PARTS) {
    for (const p of incoming.positions[part]) {
      const list = lib.positions[part];
      const i = list.findIndex((x) => x.id === p.id);
      if (i >= 0) {
        list[i] = {
          ...p,
          name: uniqueName(
            list.filter((_, k) => k !== i),
            p.name,
          ),
        };
        replaced++;
      } else {
        list.push({ ...p, name: uniqueName(list, p.name) });
        added++;
      }
    }
  }
  for (const key of ['poses', 'moves'] as const) {
    for (const p of incoming[key]) {
      const list = lib[key] as { id: string; name: string }[];
      const i = list.findIndex((x) => x.id === p.id);
      if (i >= 0) {
        list[i] = {
          ...p,
          name: uniqueName(
            list.filter((_, k) => k !== i),
            p.name,
          ),
        };
        replaced++;
      } else {
        list.push({ ...p, name: uniqueName(list, p.name) });
        added++;
      }
    }
  }
  return { added, replaced };
}

/** Load the stored library; anything invalid is dropped rather than crashing the app. */
export function loadLibrary(text: string | null): Library {
  if (!text) return emptyLibrary();
  const r = parseLibrary(text);
  return r.fatal ? emptyLibrary() : r.library;
}
