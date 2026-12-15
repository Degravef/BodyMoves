/**
 * Translations: every language offers the same ids, every piece of skeleton data is translated,
 * and the composition rules (side agreement, word order, placeholders) hold.
 *
 * Ported from the original site's `node --test` suite; the id scan now reads the Angular templates.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { JOINT_DEFS, REGIONS } from '../core/joint-defs';
import { POSES, POSE_ORDER } from '../core/builtins.fixture';
import { PARTS } from '../core/positions';
import { en } from './en';
import { fr } from './fr';
import { nl } from './nl';
import { I18n, LANGS, detectLang } from './i18n';

const OTHERS = { 'fr-BE': fr, 'nl-BE': nl };
const placeholders = (s: string) =>
  [...s.matchAll(/\{(\w+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join(',');

const i18n = () => TestBed.inject(I18n);

/** Every .ts / .html file of the app. */
function sources(dir = join(process.cwd(), 'src/app')): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|html)$/.test(entry) && !entry.endsWith('.spec.ts') ? [path] : [];
  });
}

test('every language offers the same interface ids, with the same {placeholders}', () => {
  for (const [code, d] of Object.entries(OTHERS)) {
    assert.deepEqual(
      Object.keys(d.ui).sort(),
      Object.keys(en.ui).sort(),
      `${code}: ui ids differ from en.ts`,
    );
    for (const id of Object.keys(en.ui)) {
      assert.ok(d.ui[id].trim(), `${code}.${id} is empty`);
      assert.equal(
        placeholders(d.ui[id]),
        placeholders(en.ui[id]),
        `${code}.${id}: placeholders differ`,
      );
    }
  }
});

test('every t("…") id used in a component or template exists in en.ts', () => {
  const ids: string[] = [];
  for (const file of sources()) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/\bt\(\s*'(\w+)'/g)) ids.push(m[1]);
  }
  // ids built at run time ("view_" + key) are checked by the next test instead
  const missing = [...new Set(ids)].filter((id) => !id.endsWith('_') && !(id in en.ui));
  assert.deepEqual(missing, [], `ids used but not defined in en.ts: ${missing}`);
});

test('the ids built at run time (views, body parts, sides) all exist', () => {
  const dynamic = [
    ...['body', 'head', 'handL', 'handR', 'footL', 'footR', 'feet'].map((v) => `view_${v}`),
    ...['pose', 'move', ...PARTS].map((p) => `part_${p}`),
    ...['L', 'R', 'both'].map((s) => `side_${s}`),
  ];
  assert.deepEqual(
    dynamic.filter((id) => !(id in en.ui)),
    [],
  );
});

test('every channel description, region, finger part and pose is translated', () => {
  const labels = new Set(JOINT_DEFS.flatMap((d) => d.dof.map((c) => c.label)));
  for (const [code, d] of Object.entries(OTHERS)) {
    const miss = [...labels].filter((l) => !d.channels![l]);
    assert.deepEqual(miss, [], `${code}: untranslated channel labels`);
    const stale = Object.keys(d.channels!).filter((l) => !labels.has(l));
    assert.deepEqual(stale, [], `${code}: translations for labels that no longer exist`);
    for (const r of REGIONS) assert.ok(d.regions![r], `${code}: region ${r}`);
    for (const p of new Set(JOINT_DEFS.map((j) => j.part).filter(Boolean)))
      assert.ok(d.parts![p!], `${code}: part ${p}`);
    for (const k of POSE_ORDER) assert.ok(d.poses![k], `${code}: pose ${k}`);
    // ±(+)/(−) direction hints must survive translation
    for (const [src, tr] of Object.entries(d.channels!)) {
      assert.equal(/\(\+\)/.test(tr), /\(\+\)/.test(src), `${code}: (+) hint lost in "${tr}"`);
      assert.equal(/\(−\)/.test(tr), /\(−\)/.test(src), `${code}: (−) hint lost in "${tr}"`);
    }
  }
});

test('all joints get a distinct, non-empty translated name in every language', () => {
  const t = i18n();
  for (const code of ['fr-BE', 'nl-BE']) {
    t.setLang(code);
    const seen = new Map<string, string>();
    for (const def of JOINT_DEFS) {
      const { label, short, detail } = t.jointText(def);
      assert.ok(label && short && detail, `${code}/${def.name}: empty text`);
      assert.ok(
        !/\b(Left|Right|knuckle|Thumb|fingertip|Shoulder|Elbow)\b/.test(label),
        `${code}/${def.name}: English leaked: ${label}`,
      );
      assert.ok(
        !seen.has(label),
        `${code}: "${label}" used by both ${seen.get(label)} and ${def.name}`,
      );
      seen.set(label, def.name);
    }
    assert.equal(seen.size, JOINT_DEFS.length);
  }
  t.setLang('en');
});

test('side agreement and word order', () => {
  const t = i18n();
  const byName = (n: string) => JOINT_DEFS.find((d) => d.name === n)!;
  t.setLang('fr-BE');
  assert.equal(t.jointText(byName('shoulder_L')).label, 'Épaule gauche');
  assert.equal(t.jointText(byName('shoulder_R')).label, 'Épaule droite'); // féminin
  assert.equal(t.jointText(byName('elbow_R')).label, 'Coude droit'); // masculin
  assert.equal(
    t.jointText(byName('index_pip_R')).label,
    'Index droit · articulation médiane (PIP)',
  );
  t.setLang('nl-BE');
  assert.equal(t.jointText(byName('elbow_L')).label, 'Linkerelleboog');
  assert.equal(t.jointText(byName('wrist_R')).label, 'Rechterpols');
  assert.equal(t.jointText(byName('thumb_tip_L')).label, 'Linkerduim · top');
  t.setLang('en');
  assert.equal(t.jointText(byName('elbow_L')).label, 'Left elbow');
});

test('t() fills placeholders, falls back to English / the id, and numbers follow the locale', () => {
  const i = i18n();
  i.setLang('fr-BE');
  assert.equal(i.t('badge_channels_other', { n: 3 }), '3 canaux');
  assert.equal(i.t('definitely_not_an_id'), 'definitely_not_an_id');
  assert.equal(i.formatNumber(12.34), '12,3');
  i.setLang('nl-BE');
  assert.equal(i.formatNumber(12.34), '12,3');
  assert.equal(i.channelLabel('not a known label'), 'not a known label');
  assert.equal(i.poseLabel('nope', 'Fallback'), 'Fallback');
  i.setLang('en');
  assert.equal(i.formatNumber(12.34), '12.3');
  assert.equal(i.regionName('Left hand'), 'Left hand');
  assert.equal(i.partName('Pinky'), 'Pinky');
  assert.equal(i.poseLabel('guard', POSES['guard'].label), 'Ready stance');
});

test('language detection: saved choice wins, fr/nl map to the Belgian variants, otherwise English', () => {
  assert.equal(detectLang('nl-BE', ['fr-FR']), 'nl-BE');
  assert.equal(detectLang(null, ['fr-FR', 'en']), 'fr-BE');
  assert.equal(detectLang(null, ['fr-CH']), 'fr-BE');
  assert.equal(detectLang(null, ['nl']), 'nl-BE');
  assert.equal(detectLang('xx', ['de-DE']), 'en');
  assert.equal(detectLang(null, []), 'en');
  assert.deepEqual(
    LANGS.map((l) => l.code),
    ['en', 'fr-BE', 'nl-BE'],
  );
});

test('compact side letters: G/D in French, L/R otherwise', () => {
  const i = i18n();
  i.setLang('fr-BE');
  assert.deepEqual([i.sideLetter('L'), i.sideLetter('R')], ['G', 'D']);
  i.setLang('nl-BE');
  assert.deepEqual([i.sideLetter('L'), i.sideLetter('R')], ['L', 'R']);
  i.setLang('en');
  assert.deepEqual([i.sideLetter('L'), i.sideLetter('R')], ['L', 'R']);
});
