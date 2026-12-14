import { TestBed } from '@angular/core/testing';
import assert from 'node:assert/strict';
import { LibraryStore } from '../../services/library-store';
import { Playback } from '../../services/playback';
import { SkeletonStore } from '../../services/skeleton-store';
import { PoseBar } from './pose-bar';

async function render() {
  const fixture = TestBed.createComponent(PoseBar);
  await fixture.whenStable();
  return fixture;
}

const labels = (el: HTMLElement, selector: string) =>
  [...el.querySelectorAll<HTMLElement>(selector)].map((b) => b.textContent!.trim());

describe('pose bar', () => {
  beforeEach(() => localStorage.clear());

  it('shows the built-in poses, then the moves', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    assert.deepEqual(labels(el, '#posebar .btn:not(.move)'), [
      'Attention',
      'Ready stance',
      'Straight punch',
      'Front kick',
      'Knife-hand block',
      'Open hands (T-pose)',
      'Roundhouse chamber',
      'Roundhouse kick',
    ]);
    assert.deepEqual(labels(el, '#posebar .btn.move'), ['▶ Roundhouse kick']);
  });

  it('adds a ★ button for a saved pose and a dashed ▶ button for a saved move', async () => {
    const library = TestBed.inject(LibraryStore);
    library.saveWholePose('My stance');
    library.saveMove('Jab', [{ pose: 'guard', duration: 0.5 }]);

    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    assert.ok(labels(el, '#posebar .btn.user:not(.move)').includes('★ My stance'));
    assert.ok(labels(el, '#posebar .btn.move.user').includes('▶ Jab'));
  });

  it('follows the library: a pose saved while the bar is on screen shows up at once', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    const before = el.querySelectorAll('#posebar .btn').length;

    TestBed.inject(LibraryStore).saveWholePose('Later');
    await fixture.whenStable();

    assert.equal(el.querySelectorAll('#posebar .btn').length, before + 1);
    assert.ok(labels(el, '#posebar .btn.user').includes('★ Later'));
  });

  it('clicking a pose plays it and marks the button as pressed', async () => {
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    const playback = TestBed.inject(Playback);

    const punch = [...el.querySelectorAll<HTMLButtonElement>('#posebar .btn')].find(
      (b) => b.textContent!.trim() === 'Straight punch',
    )!;
    punch.click();
    await fixture.whenStable();

    assert.equal(playback.activePose(), 'punch');
    assert.equal(punch.getAttribute('aria-pressed'), 'true');

    // the blend is driven by the 3D view's animation frame; one second of it lands on the pose
    playback.advance(1);
    assert.equal(TestBed.inject(SkeletonStore).stickboy.values.get('elbow_R')!['twist'], -90);
  });
});
