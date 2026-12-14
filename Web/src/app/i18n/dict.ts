/**
 * Shape of a language dictionary. Only `ui` is required: everything else falls back
 * to the English source data (joint labels live in joint-defs.ts, pose labels in poses.ts).
 */
export interface Dict {
  ui: Record<string, string>;
  /** Built-in position names, keyed by their `builtin:part:key` id. */
  positionNames?: Record<string, string>;
  regions?: Record<string, string>;
  parts?: Record<string, string>;
  poses?: Record<string, string>;
  moves?: Record<string, string>;
  /** How a side is written. Nouns carry a grammatical gender (m / f) so "gauche/droit(e)" agrees. */
  side?: Record<'L' | 'R', { m: string; f: string }>;
  /** 'after' = "épaule gauche" · 'prefix' = "Linkerschouder". */
  sidePlacement?: 'prefix' | 'after';
  /** One-letter side marker used in compact links. */
  sideLetter?: Record<string, string>;
  /** Body joints: n = noun, g = gender, d = detail that stays at the end. */
  bases?: Record<string, { n: string; g?: 'm' | 'f'; d?: string }>;
  fingerGender?: 'm' | 'f';
  fingerJoints?: Record<string, string>;
  /** Rotation-channel descriptions, keyed by their English text. */
  channels?: Record<string, string>;
}
