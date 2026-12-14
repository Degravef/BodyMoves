import { Component, computed, inject, signal } from '@angular/core';
import { ChannelDef, JointDef, childrenOf } from '../../core/joint-defs';
import { I18n } from '../../i18n/i18n';
import { CameraBus } from '../../services/camera-bus';
import { Layout } from '../../services/layout';
import { Playback } from '../../services/playback';
import { SkeletonStore } from '../../services/skeleton-store';
import { NaturalDescription } from '../natural-description/natural-description';

/** One slider of the selected joint. */
interface ChannelRow {
  def: ChannelDef;
  key: string;
  value: number;
  free: boolean;
  min: number;
  max: number;
  rangeText: string;
  lockTitle: string;
}

/** A joint shown as a link (breadcrumb or child chip). */
interface JointLink {
  name: string;
  text: string;
  title: string;
  current: boolean;
}

/**
 * Right panel: everything about the selected joint — where it sits in the skeleton,
 * what moves with it, one slider per rotation channel, and its world position.
 */
@Component({
  selector: 'app-inspector',
  imports: [NaturalDescription],
  templateUrl: './inspector.html',
})
export class Inspector {
  protected readonly i18n = inject(I18n);
  protected readonly layout = inject(Layout);
  protected readonly skeleton = inject(SkeletonStore);
  private readonly playback = inject(Playback);
  private readonly camera = inject(CameraBus);

  protected readonly selected = this.skeleton.selected;

  /** The joint region of the panel; the natural-description region folds on its own. */
  protected readonly jointOpen = signal(true);

  protected readonly def = computed<JointDef | null>(() => {
    const name = this.skeleton.selected();
    return name ? (this.skeleton.stickboy.nodes.get(name)?.def ?? null) : null;
  });

  protected readonly title = computed(() => {
    const def = this.def();
    return def ? this.i18n.jointText(def).label : '';
  });

  protected readonly badge = computed(() => {
    const def = this.def();
    if (!def) return '';
    return def.kind === 'joint'
      ? this.i18n.t(def.dof.length > 1 ? 'badge_channels_other' : 'badge_channels_one', {
          n: def.dof.length,
        })
      : this.i18n.t('badge_end');
  });

  /** pelvis › spine › chest › … › this joint. */
  protected readonly crumbs = computed<JointLink[]>(() => {
    const name = this.skeleton.selected();
    return name ? this.skeleton.stickboy.chain(name).map((n) => this.link(n, n === name)) : [];
  });

  /** The joints attached to this one — they follow when it rotates. */
  protected readonly children = computed<JointLink[]>(() => {
    const name = this.skeleton.selected();
    return name ? childrenOf(name).map((n) => this.link(n, false)) : [];
  });

  protected readonly channels = computed<ChannelRow[]>(() => {
    const def = this.def();
    const name = this.skeleton.selected();
    if (!def || !name) return [];
    this.skeleton.poseVersion(); // follow the figure
    const values = this.skeleton.stickboy.values.get(name) ?? {};
    return def.dof.map((d) => {
      const key = `${name}.${d.channel}`;
      const free = this.skeleton.isUnlocked(key);
      return {
        def: d,
        key,
        value: values[d.channel] ?? 0,
        free,
        // Locked = the joint's anatomical range; unlocked = the full −180…180.
        min: free ? -180 : d.min,
        max: free ? 180 : d.max,
        rangeText: free
          ? this.i18n.t('range_free')
          : this.i18n.t('range_locked', { min: d.min, max: d.max }),
        lockTitle: this.i18n.t(free ? 'lock_free_title' : 'lock_locked_title', {
          min: d.min,
          max: d.max,
        }),
      };
    });
  });

  /** Where the joint is in the world, in centimetres. */
  protected readonly readout = computed(() => {
    const name = this.skeleton.selected();
    if (!name) return null;
    this.skeleton.poseVersion();
    const p = this.skeleton.stickboy.worldPosition(name);
    const cm = (v: number) =>
      `${v >= 0 ? '+' : '−'}${this.i18n.formatNumber(Math.abs(v * 100))} cm`;
    return { x: cm(p.x), y: `${this.i18n.formatNumber(p.y * 100)} cm`, z: cm(p.z) };
  });

  protected readonly foldTitle = computed(() =>
    this.i18n.t(this.layout.isFolded('right') ? 'fold_show' : 'fold_hide', {
      name: this.i18n.t('fold_right'),
    }),
  );

  protected readonly jointTitle = computed(() =>
    this.i18n.t(this.jointOpen() ? 'fold_hide' : 'fold_show', { name: this.i18n.t('sec_joint') }),
  );

  private link(name: string, current: boolean): JointLink {
    const def = this.skeleton.stickboy.nodes.get(name)!.def;
    const j = this.i18n.jointText(def);
    return {
      name,
      text: def.side === 'C' ? j.short : `${j.short} (${this.i18n.sideLetter(def.side)})`,
      title: j.label,
      current,
    };
  }

  protected format(v: number) {
    return `${Math.round(v)}°`;
  }

  protected onSlide(row: ChannelRow, event: Event) {
    const name = this.skeleton.selected();
    if (!name) return;
    this.skeleton.setChannel(
      name,
      row.def.channel,
      +(event.target as HTMLInputElement).value,
      row.free,
    );
    this.playback.handEdited();
  }

  protected toggleLock(row: ChannelRow) {
    const name = this.skeleton.selected();
    if (!name) return;
    const wasFree = row.free;
    this.skeleton.toggleUnlocked(row.key);
    if (wasFree) {
      // back inside the limits: pull the current value in with it
      this.skeleton.setChannel(
        name,
        row.def.channel,
        this.skeleton.stickboy.values.get(name)![row.def.channel],
      );
      this.playback.handEdited();
    }
  }

  /** Double-clicking a channel row sends it back to 0. */
  protected resetChannel(row: ChannelRow, event: Event) {
    const name = this.skeleton.selected();
    if (!name || (event.target as HTMLElement).classList.contains('lock')) return;
    this.skeleton.setChannel(name, row.def.channel, 0, true);
    this.playback.handEdited();
  }

  protected resetJoint() {
    const name = this.skeleton.selected();
    if (!name) return;
    this.skeleton.resetJoint(name);
    this.playback.handEdited();
  }

  protected focusHere() {
    const name = this.skeleton.selected();
    if (name) this.camera.focus(name);
  }
}
