import { Service, computed, signal } from '@angular/core';
import { JointDef } from '../core/joint-defs';
import { StoredPosition } from '../core/positions';
import { Dict } from './dict';
import { en } from './en';
import { fr } from './fr';
import { nl } from './nl';

/**
 * Tiny i18n layer.
 *
 * - English is the source: UI strings are ids in en.ts; joint names / channel texts
 *   / pose labels stay in the data files and are translated by lookup or composition.
 * - Anything missing in a language falls back to English, so a gap never shows a blank.
 * - The current language is a signal: every template that calls `t()` re-renders when it changes.
 */

export const LANGS = [
  { code: 'en', name: 'English' },
  { code: 'fr-BE', name: 'Français (Belgique)' },
  { code: 'nl-BE', name: 'Nederlands (België)' },
];

const DICTS: Record<string, Dict> = { en, 'fr-BE': fr, 'nl-BE': nl };
const STORAGE_KEY = 'lang';

const fill = (s: string, vars?: Record<string, string | number>) =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Pick a supported language from a saved choice, then the browser's preferences, else English. */
export function detectLang(saved: string | null, preferred: readonly string[] = []): string {
  if (saved && DICTS[saved]) return saved;
  for (const p of preferred) {
    const base = String(p).toLowerCase().split('-')[0];
    if (base === 'fr') return 'fr-BE';
    if (base === 'nl') return 'nl-BE';
    if (base === 'en') return 'en';
  }
  return 'en';
}

/** Translated texts of a joint: full label, label without the side, and the finger-group detail. */
export interface JointText {
  /** Full name incl. side ("Épaule gauche", "Linkerschouder"). */
  label: string;
  /** Name without the side ("Épaule", "Schouder"). */
  short: string;
  /** For finger joints, just the joint part ("articulation de base (MCP)") — used inside a finger group. */
  detail: string;
}

@Service()
export class I18n {
  readonly langs = LANGS;

  private readonly _lang = signal(
    detectLang(read(STORAGE_KEY), navigator.languages ?? [navigator.language]),
  );
  readonly lang = this._lang.asReadonly();

  /**
   * The bare two-letter code the API's `language` field takes. The SPA's own codes carry a region
   * (`fr-BE`, `nl-BE`) because that is what the browser offers; the API wants a language.
   */
  readonly langCode = computed(() => this._lang().split('-')[0]);

  private readonly dict = computed(() => DICTS[this._lang()]);

  setLang(code: string) {
    if (!DICTS[code] || code === this._lang()) return;
    this._lang.set(code);
    write(STORAGE_KEY, code);
  }

  /** Interface string by id, with {placeholders}. */
  t = (id: string, vars?: Record<string, string | number>): string =>
    fill(this.dict().ui?.[id] ?? en.ui[id] ?? id, vars);

  /** Locale-aware number (fr-BE / nl-BE use a decimal comma). */
  formatNumber(n: number, digits = 1): string {
    return new Intl.NumberFormat(this._lang(), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(n);
  }

  /** Compact side marker for links: L/R in English and Dutch, G/D in French. */
  sideLetter = (side: string): string => this.dict().sideLetter?.[side] ?? side;

  channelLabel = (englishLabel: string): string =>
    this.dict().channels?.[englishLabel] ?? englishLabel;
  regionName = (region: string): string => this.dict().regions?.[region] ?? region;
  partName = (part: string): string => this.dict().parts?.[part] ?? part;
  /** Display name of a saved position: built-ins are translated by id, user names are shown as typed. */
  positionName = (pos: StoredPosition): string =>
    pos.builtin ? (this.dict().positionNames?.[pos.id] ?? pos.name) : pos.name;
  // Built-in entries are rows now, so what reaches these is an id ("builtin:pose:guard") where
  // it used to be a bare key. The dictionaries keep the bare keys — a translation is about the
  // pose, not about where the row lives — so the prefix is dropped on the way in.
  private static readonly bare = (key: string) => key.replace(/^builtin:(pose|move):/, '');

  moveLabel = (key: string, fallback: string): string =>
    this.dict().moves?.[I18n.bare(key)] ?? fallback;
  poseLabel = (key: string, fallback: string): string =>
    this.dict().poses?.[I18n.bare(key)] ?? fallback;

  /** Translated { label, short, detail } for a joint definition. */
  jointText = (def: JointDef): JointText => {
    const d = this.dict();
    if (d === en)
      return { label: def.label, short: def.short, detail: def.short.split(' · ')[1] ?? def.short };

    const base = def.name.replace(/_[LR]$/, '');
    const prefix = d.sidePlacement === 'prefix';
    const sideWord = (gender?: 'm' | 'f') =>
      def.side === 'C' || !d.side ? '' : d.side[def.side][gender ?? 'm'];

    // Fingers: "<finger> <side> · <joint part>"
    if (def.part) {
      const [id, suffix] = base.split('_');
      // thumb and big toe have their own joint set; the other fingers / toes share one
      const jointKey =
        id === 'thumb' || id === 'bigtoe'
          ? base
          : id.startsWith('toe')
            ? `toe_${suffix}`
            : `finger_${suffix}`;
      const finger = (d.parts?.[def.part] ?? def.part).toLowerCase();
      const part = d.fingerJoints?.[jointKey] ?? def.short;
      const side = sideWord(d.fingerGender);
      // a compound ("Linkerwijsvinger") for one-word names, a phrase ("linker grote teen") otherwise
      const who = prefix
        ? finger.includes(' ')
          ? `${side} ${finger}`
          : `${side}${finger}`
        : [finger, side].filter(Boolean).join(' ');
      return { label: `${cap(who)} · ${part}`, short: `${cap(finger)} · ${part}`, detail: part };
    }

    const b = d.bases?.[base];
    if (!b) return { label: def.label, short: def.short, detail: def.short };
    const side = sideWord(b.g);
    const name = prefix ? `${side}${b.n}` : [b.n, side].filter(Boolean).join(' ');
    const label = cap([name, b.d].filter(Boolean).join(' '));
    const short = cap([b.n, b.d].filter(Boolean).join(' '));
    return { label, short, detail: short };
  };
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage blocked: just don't remember it
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: just don't remember it */
  }
}
