import { ChannelValues, Pose, RootOffset } from './stickboy';

/**
 * Named poses — plain data, the same shape an LLM will later be asked to produce:
 *
 *   { label, root?: { x, z, lift }, joints: { <joint>: { <channel>: degrees } } }
 *
 * Anything not mentioned stays at rest (0). A "move" is just a transition
 * between two of these (see lerpPose + the animation in the viewport).
 */

export interface NamedPose extends Pose {
  label: string;
  root: Partial<RootOffset>;
  joints: Record<string, ChannelValues>;
}

export interface MoveStep {
  pose: string;
  duration: number;
}

export interface Move {
  label: string;
  from: string;
  steps: MoveStep[];
}

/**
 * The entries that used to be declared here — the hand shapes, the eight named poses, their order
 * and the one move — are rows of the database since the SeedBuiltins migration. The app reads them
 * through `GET /api/library` with everything else; `Dal/Seed/builtins.json` is where their values
 * live now, and `core/builtins.fixture.ts` is the copy the geometry suites measure.
 *
 * What stays here is the shape of a pose and the blending between two of them, which is behaviour
 * and not data.
 */

/** Display order of the built-in poses in the pose bar and the move builder.
 *
 * Presentation, not data: the `poses` table has no order column, and inventing one to encode
 * "which button comes first" would put a layout decision in the database. Ids rather than keys,
 * because that is what a row is called. A pose the app does not list still plays — nothing looks
 * a step up in here.
 */
export const BUILTIN_POSE_ORDER = [
  'builtin:pose:attention',
  'builtin:pose:guard',
  'builtin:pose:punch',
  'builtin:pose:kick',
  'builtin:pose:knife',
  'builtin:pose:open',
  'builtin:pose:chamber',
  'builtin:pose:roundhouse',
];

/** Same, for the moves of the pose bar. */
export const BUILTIN_MOVE_ORDER = ['builtin:move:roundhouse'];

/* ---------------------------------------------------------------- blending */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Channel-wise blend of two poses (t = 0 → a, t = 1 → b). Missing channels count as 0. */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const root = { x: 0, z: 0, lift: 0 };
  for (const k of ['x', 'z', 'lift'] as const)
    root[k] = lerp(a.root?.[k] ?? 0, b.root?.[k] ?? 0, t);

  const joints: Record<string, ChannelValues> = {};
  const names = new Set([...Object.keys(a.joints ?? {}), ...Object.keys(b.joints ?? {})]);
  for (const n of names) {
    const ja = a.joints?.[n] ?? {};
    const jb = b.joints?.[n] ?? {};
    joints[n] = {};
    for (const c of new Set([...Object.keys(ja), ...Object.keys(jb)]))
      joints[n][c] = lerp(ja[c] ?? 0, jb[c] ?? 0, t);
  }
  return { root, joints };
}
