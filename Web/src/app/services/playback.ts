import { Service, inject, signal } from '@angular/core';
import { MoveStep, easeInOut, lerpPose } from '../core/poses';
import { DensePose, Pose } from '../core/stickboy';
import { I18n } from '../i18n/i18n';
import { LibraryStore } from './library-store';
import { SkeletonStore } from './skeleton-store';

interface Blend {
  from: DensePose;
  to: Pose;
  key: string;
  t: number;
  dur: number;
}

/** What the fullscreen ▶ button replays — a built-in move, a saved one, or a preview. */
export interface ActiveMove {
  label: () => string;
  play: () => void;
}

/**
 * Plays poses and moves: a pose is a timed blend from wherever the figure is, a move is a
 * queue of such blends. `advance(dt)` is driven by the viewport's animation frame.
 */
@Service()
export class Playback {
  private readonly skel = inject(SkeletonStore);
  private readonly lib = inject(LibraryStore);
  private readonly i18n = inject(I18n);

  readonly activePose = signal<string | null>(null);
  readonly activeMove = signal<string | null>(null);
  /** The move now on screen (null for a plain pose): fullscreen offers a ▶ button for it. */
  readonly fullscreenMove = signal<ActiveMove | null>(null);

  private anim: Blend | null = null;
  private queue: MoveStep[] = [];
  /** Last pose reached; null once the user edits the figure by hand. */
  private currentPoseKey: string | null = 'builtin:pose:attention';

  /**
   * Every pose is a row, the ones that ship with the app included — so there is one place to look
   * and a built-in key is just an id. Undefined when the library has not loaded yet, or when a
   * move names a pose that was deleted.
   */
  private resolvePose(key: string): Pose | undefined {
    return this.lib.poses().find((p) => p.id === key);
  }

  /** Show a pose at once, without a blend (the figure's starting state). */
  applyPose(p: Pose) {
    const clamped = this.skel.stickboy.setPose(p);
    if (clamped.length) console.warn('Pose values outside joint limits were clamped:', clamped);
    this.skel.touch();
  }

  private startStep({ pose, duration }: MoveStep) {
    const to = this.resolvePose(pose);
    if (!to) return; // e.g. a saved pose deleted in the meantime
    this.anim = { from: this.skel.stickboy.getPose(), to, key: pose, t: 0, dur: duration };
    this.activePose.set(pose);
  }

  playPose(key: string, duration = 0.9) {
    this.fullscreenMove.set(null); // a plain pose: nothing to replay in fullscreen
    this.queue = [];
    this.activeMove.set(null);
    this.startStep({ pose: key, duration });
  }

  /**
   * Play a move: its ordered steps, skipping any whose pose no longer exists.
   *
   * A built-in move used to settle into a starting pose first, and only when the figure was not
   * already there. The `moves` table has no column for that, so the seed folded it in as the
   * move's first step — it now runs every time, which costs half a second and nothing else.
   */
  playMove(key: string) {
    const move = this.lib.moves().find((m) => m.id === key);
    if (!move || !this.runSteps(move.steps)) return;
    this.activeMove.set(key);
    this.fullscreenMove.set({
      label: () => this.i18n.moveLabel(move.id, move.name),
      play: () => this.playMove(key),
    });
  }

  /** Queue steps (skipping missing poses) and start; false if nothing could play. */
  private runSteps(steps: MoveStep[]) {
    const playable = steps.filter((s) => this.resolvePose(s.pose));
    if (!playable.length) return false;
    this.queue = playable.slice(1);
    this.startStep(playable[0]);
    return true;
  }

  /** Preview an unsaved list of steps (the move builder's draft). */
  playSteps(steps: MoveStep[]) {
    this.activeMove.set(null);
    if (!this.runSteps(steps)) return;
    const copy = steps.map((s) => ({ ...s }));
    this.fullscreenMove.set({
      label: () => this.i18n.t('mv_preview'),
      play: () => this.playSteps(copy),
    });
  }

  /** The user changed the figure by hand (slider, saved position…): stop any running animation. */
  handEdited() {
    this.anim = null;
    this.queue = [];
    this.currentPoseKey = null;
    this.fullscreenMove.set(null);
    this.activePose.set(null);
    this.activeMove.set(null);
  }

  /** Advance the pose blend by `dt` seconds. */
  advance(dt: number) {
    if (!this.anim) return;
    this.anim.t = Math.min(1, this.anim.t + dt / this.anim.dur);
    this.applyPose(
      this.anim.t < 1
        ? lerpPose(this.anim.from, this.anim.to, easeInOut(this.anim.t))
        : this.anim.to,
    );
    if (this.anim.t < 1) return;
    this.currentPoseKey = this.anim.key;
    this.anim = null;
    if (this.queue.length) this.startStep(this.queue.shift()!);
    else this.activeMove.set(null);
  }
}
