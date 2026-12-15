import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import assert from 'node:assert/strict';
import { seededWire } from '../../services/library-api.spec-data';
import { isBuiltin } from '../../core/positions';
import { LibraryStore } from '../../services/library-store';
import { SkeletonStore } from '../../services/skeleton-store';
import { PositionsPanel } from './positions-panel';

/** Create the panel and answer the start-up GET the store fires: the built-ins are rows now. */
async function render() {
  const fixture = TestBed.createComponent(PositionsPanel);
  TestBed.inject(HttpTestingController).expectOne('/api/library').flush(seededWire());
  await fixture.whenStable();
  return fixture;
}

const root = (fixture: { nativeElement: HTMLElement }) => fixture.nativeElement as HTMLElement;
const byText = (el: HTMLElement, selector: string, text: string) =>
  [...el.querySelectorAll<HTMLElement>(selector)].find((b) => b.textContent!.trim() === text)!;
const savedNames = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('.pos-list-saved .pos-name')].map((n) =>
    n.textContent!.trim(),
  );

describe('positions tab', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  // The panel saves optimistically: the request it fires afterwards is answered here, not awaited
  // by the assertions above.
  afterEach(() => {
    const http = TestBed.inject(HttpTestingController);
    for (const pending of http.match(() => true)) pending.flush({});
    http.verify();
  });

  it('offers the whole pose, moves and every body part', async () => {
    const fixture = await render();
    const parts = [...root(fixture).querySelectorAll('.seg button')].map((b) =>
      b.textContent!.trim(),
    );
    assert.deepEqual(parts.slice(0, 7), [
      'Whole pose',
      'Move',
      'Hand',
      'Arm',
      'Leg',
      'Foot',
      'Torso',
    ]);
  });

  it('lists the built-in positions of the chosen part', async () => {
    const fixture = await render();
    const el = root(fixture);
    const builtins = [...el.querySelectorAll('.pos-list')].pop()!;
    const names = [...builtins.querySelectorAll('.pos-name')].map((n) => n.textContent!.trim());
    assert.deepEqual(names, ['Relaxed hand', 'Fist', 'Open hand, fingers spread', 'Knife hand']);
  });

  it('saves the current hand, and applying it to the other side mirrors it', async () => {
    const fixture = await render();
    const el = root(fixture);
    const skeleton = TestBed.inject(SkeletonStore);
    const library = TestBed.inject(LibraryStore);

    skeleton.setChannel('index_mcp_L', 'flex', 60);
    const name = el.querySelector<HTMLInputElement>('.pos-name-input')!;
    name.value = 'Half curl';
    name.dispatchEvent(new Event('input'));
    byText(el, '.btn.primary', 'Save current position (hand)').click();
    await fixture.whenStable();

    // list() hands back the whole table, the entries that ship with the app included.
    assert.deepEqual(
      library
        .list('hand')
        .filter((p) => !isBuiltin(p))
        .map((p) => p.name),
      ['Half curl'],
    );
    assert.deepEqual(savedNames(el), ['Half curl']);

    // apply it to the right hand: the same channel value lands on the mirrored joint
    byText(el, '.pos-list .btn.mini', 'R').click();
    await fixture.whenStable();
    assert.equal(skeleton.stickboy.values.get('index_mcp_R')!['flex'], 60);
    assert.ok(el.querySelector('#pos-status p')!.textContent!.includes('Half curl'));
  });

  it('saves the whole pose, which then shows up as a saved pose', async () => {
    const fixture = await render();
    const el = root(fixture);
    const library = TestBed.inject(LibraryStore);
    TestBed.inject(SkeletonStore).setChannel('elbow_R', 'flex', 90);

    byText(el, '.seg button', 'Whole pose').click();
    await fixture.whenStable();

    const name = el.querySelector<HTMLInputElement>('.pos-name-input')!;
    name.value = 'My stance';
    name.dispatchEvent(new Event('input'));
    byText(el, '.btn.primary', 'Save current pose').click();
    await fixture.whenStable();

    // The library also holds the poses that ship with the app; only the user's is new here.
    const mine = library.poses().filter((p) => !isBuiltin(p));
    assert.deepEqual(
      mine.map((p) => p.name),
      ['My stance'],
    );
    assert.equal(mine[0].joints['elbow_R']['flex'], 90);
    assert.ok(byText(el, '.pos-list .btn.mini', 'Show'), 'a saved pose can be shown again');
  });

  it('builds a move out of poses and saves it', async () => {
    const fixture = await render();
    const el = root(fixture);
    const library = TestBed.inject(LibraryStore);

    byText(el, '.seg button', 'Move').click();
    await fixture.whenStable();

    const add = byText(el, '.mv-add .btn', 'Add step');
    const select = el.querySelector<HTMLSelectElement>('.mv-select')!;
    assert.deepEqual(
      [...select.options].slice(0, 2).map((o) => o.textContent!.trim()),
      ['Attention', 'Ready stance'],
    );
    add.click();
    await fixture.whenStable();
    select.value = 'builtin:pose:punch';
    select.dispatchEvent(new Event('change'));
    add.click();
    await fixture.whenStable();

    assert.deepEqual(
      [...el.querySelectorAll('.mv-step .mv-pose')].map((p) => p.textContent!.trim()),
      ['Ready stance', 'Straight punch'],
    );

    const name = el.querySelector<HTMLInputElement>('.pos-name-input')!;
    name.value = 'Jab';
    name.dispatchEvent(new Event('input'));
    byText(el, '.mv-actions .btn.primary', 'Save move').click();
    await fixture.whenStable();

    assert.deepEqual(
      library
        .moves()
        .filter((m) => !isBuiltin(m))
        .map((m) => m.name),
      ['Jab'],
    );
    assert.deepEqual(
      library.moves().filter((m) => !isBuiltin(m))[0].steps.map((s) => s.pose),
      ['builtin:pose:guard', 'builtin:pose:punch'],
    );
    assert.equal(el.querySelectorAll('.mv-step').length, 0, 'the draft is cleared after saving');
  });
});
