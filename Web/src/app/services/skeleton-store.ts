import { Service, signal } from '@angular/core';
import { Stickboy } from '../core/stickboy';

/**
 * The one Stickboy of the app, plus the state the UI shares around it:
 * which joint is selected / hovered and the view toggles.
 *
 * The figure itself is mutated imperatively (three.js objects); `poseVersion` is bumped
 * whenever its channel values change, so templates that read it re-render.
 */
@Service()
export class SkeletonStore {
  readonly stickboy = new Stickboy();

  readonly selected = signal<string | null>(null);
  readonly hovered = signal<string | null>(null);
  /** Bumped on every pose change — read it in a computed to follow the figure. */
  readonly poseVersion = signal(0);

  readonly showAllLabels = signal(false);
  readonly bones = signal(true);
  readonly autoGround = signal(true);

  /** 'joint.channel' keys whose slider runs the full −180…180 instead of the joint's limits. */
  readonly unlocked = signal<ReadonlySet<string>>(new Set());

  touch() {
    this.poseVersion.update((v) => v + 1);
  }

  select(name: string | null) {
    if (name && !this.stickboy.nodes.has(name)) return;
    this.selected.set(name);
    this.stickboy.setSelected(name);
  }

  hover(name: string | null) {
    if (name && !this.stickboy.nodes.has(name)) return;
    this.hovered.set(name);
    this.stickboy.setHover(name);
  }

  setShowAllLabels(on: boolean) {
    this.showAllLabels.set(on);
  }

  setBones(on: boolean) {
    this.bones.set(on);
    this.stickboy.setBonesVisible(on);
  }

  setAutoGround(on: boolean) {
    this.autoGround.set(on);
    this.stickboy.autoGround = on;
    this.stickboy.update();
    this.touch();
  }

  isUnlocked(key: string) {
    return this.unlocked().has(key);
  }

  toggleUnlocked(key: string) {
    const next = new Set(this.unlocked());
    if (!next.delete(key)) next.add(key);
    this.unlocked.set(next);
  }

  setChannel(name: string, channel: string, degrees: number, free = false) {
    this.stickboy.setChannel(name, channel, degrees, free);
    this.touch();
  }

  resetJoint(name: string) {
    this.stickboy.resetJoint(name);
    this.touch();
  }
}
