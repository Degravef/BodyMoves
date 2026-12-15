import { BUILTIN, MOVES, POSES } from '../core/builtins.fixture';
import { PARTS } from '../core/positions';

/** An empty `GET /api/library` answer, in the API's wire shape. */
export const emptyWire = () => ({
  format: 'kungfu-positions',
  version: 1,
  positions: Object.fromEntries(PARTS.map((p) => [p, []])),
  poses: [] as { id: string; name: string; joints: unknown; root: unknown }[],
  moves: [] as { id: string; name: string; steps: unknown }[],
});

/**
 * The same answer a real database gives: the entries that ship with the app, which are seeded
 * rows since the SeedBuiltins migration. A component that shows built-ins has to be handed them
 * the way the app gets them — through this call — because nothing carries them in its own source
 * any more.
 */
export const seededWire = () => ({
  ...emptyWire(),
  positions: Object.fromEntries(
    PARTS.map((p) => [
      p,
      (BUILTIN[p] ?? []).map(({ id, name, joints }) => ({ id, part: p, name, description: '', joints })),
    ]),
  ),
  poses: Object.entries(POSES).map(([key, pose]) => ({
    id: `builtin:pose:${key}`,
    name: pose.label,
    joints: pose.joints,
    root: { x: 0, z: 0, lift: 0, ...pose.root },
  })),
  moves: Object.entries(MOVES).map(([key, move]) => ({
    id: `builtin:move:${key}`,
    name: move.label,
    steps: [
      { pose: `builtin:pose:${move.from}`, duration: 0.45 },
      ...move.steps.map((s) => ({ pose: `builtin:pose:${s.pose}`, duration: s.duration })),
    ],
  })),
});
