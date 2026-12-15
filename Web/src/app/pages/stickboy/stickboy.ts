import { Component, ElementRef, afterNextRender, effect, inject, viewChild } from '@angular/core';
import { LibraryStore } from '../../services/library-store';
import { Inspector } from '../../components/inspector/inspector';
import { JointTree } from '../../components/joint-tree/joint-tree';
import { PoseBar } from '../../components/pose-bar/pose-bar';
import { Toolbar } from '../../components/toolbar/toolbar';
import { Viewport } from '../../components/viewport/viewport';
import { Layout } from '../../services/layout';
import { Playback } from '../../services/playback';
import { SkeletonStore } from '../../services/skeleton-store';
import { Theme } from '../../services/theme';

/** The whole demo: joint list and positions on the left, the 3D stage, the inspector on the right. */
@Component({
  selector: 'app-stickboy-page',
  imports: [JointTree, Toolbar, Viewport, PoseBar, Inspector],
  templateUrl: './stickboy.html',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class StickboyPage {
  protected readonly layout = inject(Layout);
  private readonly skeleton = inject(SkeletonStore);
  private readonly playback = inject(Playback);
  private readonly library = inject(LibraryStore);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');

  constructor() {
    inject(Theme); // applies the saved (or the OS) theme to the page and to the figure
    afterNextRender(() => this.layout.setStage(this.stage().nativeElement));
    // The starting pose is a row now, so it cannot be applied before the library has answered.
    // The effect fires once, when it does; until then the figure sits at its rest angles, and if
    // the API never answers it stays there — the database is the only source since the built-ins
    // moved into it.
    const attention = 'builtin:pose:attention';
    let applied = false;
    effect(() => {
      if (applied) return;
      const pose = this.library.poses().find((p) => p.id === attention);
      if (!pose) return;
      applied = true;
      this.playback.applyPose(pose);
      this.playback.activePose.set(attention);
    });
  }

  /** Esc clears the selection — but not while a search field has the focus, nor in fullscreen. */
  protected onKeydown(e: KeyboardEvent) {
    const active = document.activeElement as HTMLInputElement | null;
    if (e.key === 'Escape' && !this.layout.isFullscreen() && active?.type !== 'search')
      this.skeleton.select(null);
  }
}
