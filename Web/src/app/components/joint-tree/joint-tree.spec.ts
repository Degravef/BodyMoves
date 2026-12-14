import { TestBed } from '@angular/core/testing';
import assert from 'node:assert/strict';
import { I18n } from '../../i18n/i18n';
import { SkeletonStore } from '../../services/skeleton-store';
import { JointTree } from './joint-tree';

async function render() {
  const fixture = TestBed.createComponent(JointTree);
  await fixture.whenStable();
  return fixture;
}

const el = (fixture: { nativeElement: HTMLElement }) => fixture.nativeElement;
const groups = (root: HTMLElement) => [...root.querySelectorAll('#tree-body > details')];
const summaryOf = (d: Element) =>
  d
    .querySelector(':scope > summary')!
    .textContent!.replace(/\s*\d+\s*$/, '')
    .trim();

describe('joint tree', () => {
  it('lists every body region, with hands and feet grouped by finger / toe', async () => {
    const fixture = await render();
    const root = el(fixture);
    const titles = groups(root).map(summaryOf);
    assert.deepEqual(titles, [
      'Body',
      'Left arm',
      'Left hand',
      'Right arm',
      'Right hand',
      'Left leg',
      'Left foot',
      'Right leg',
      'Right foot',
    ]);

    const foot = groups(root).find((d) => (d as HTMLElement).dataset['key'] === 'Left foot')!;
    const plain = [...foot.children]
      .filter((c) => c.classList.contains('row'))
      .map((r) => r.querySelector('code')!.textContent);
    assert.deepEqual(plain, ['heel_L', 'midfoot_L'], 'heel and midfoot are plain rows');
    const toes = [...foot.querySelectorAll(':scope > details > summary')].map((s) =>
      s.textContent!.trim(),
    );
    assert.deepEqual(toes, ['Big toe', '2nd toe', '3rd toe', '4th toe', 'Little toe']);
    assert.equal(foot.querySelectorAll('.row').length, 21);
  });

  it('search keeps only the matching rows, and says so when nothing matches', async () => {
    const fixture = await render();
    const root = el(fixture);
    const search = root.querySelector<HTMLInputElement>('#search')!;

    search.value = 'elbow';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    const names = [...root.querySelectorAll('#tree-body .row code')].map((c) => c.textContent);
    assert.deepEqual(names, ['elbow_L', 'elbow_R']);

    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    assert.equal(root.querySelectorAll('#tree-body .row').length, 0);
    assert.ok(root.querySelector('.no-match'), 'the "no match" note is shown');
  });

  it('clicking a row selects that joint, and the selection is marked as current', async () => {
    const fixture = await render();
    const root = el(fixture);
    const skeleton = TestBed.inject(SkeletonStore);

    const row = [...root.querySelectorAll<HTMLElement>('#tree-body .row')].find(
      (r) => r.dataset['joint'] === 'neck',
    )!;
    row.click();
    await fixture.whenStable();

    assert.equal(skeleton.selected(), 'neck');
    assert.equal(row.getAttribute('aria-current'), 'true');
  });

  it('follows the language: the rows are relabelled when it changes', async () => {
    const fixture = await render();
    const root = el(fixture);
    const i18n = TestBed.inject(I18n);
    const label = () =>
      root.querySelector<HTMLElement>('[data-joint="elbow_L"] .row-label')!.textContent!.trim();

    i18n.setLang('en');
    await fixture.whenStable();
    assert.equal(label(), 'Elbow');

    i18n.setLang('fr-BE');
    await fixture.whenStable();
    assert.equal(label(), 'Coude');

    i18n.setLang('en');
  });

  it('switches between the joints and the positions tab', async () => {
    const fixture = await render();
    const root = el(fixture);
    const [joints, positions] = root.querySelectorAll<HTMLButtonElement>('.tab');

    assert.equal(joints.getAttribute('aria-selected'), 'true');
    assert.ok(
      (root.querySelector('#positions') as HTMLElement).hidden,
      'the positions tab starts hidden',
    );

    positions.click();
    await fixture.whenStable();
    assert.equal(positions.getAttribute('aria-selected'), 'true');
    assert.ok((root.querySelector('#tree-body') as HTMLElement).hidden, 'the joint list is hidden');
    assert.ok(!(root.querySelector('#positions') as HTMLElement).hidden);
  });
});
