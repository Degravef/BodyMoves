import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { JOINT_DEFS, JointDef, REGIONS } from '../../core/joint-defs';
import { I18n } from '../../i18n/i18n';
import { Layout } from '../../services/layout';
import { SkeletonStore } from '../../services/skeleton-store';
import { PositionsPanel } from '../positions-panel/positions-panel';

interface Row {
  def: JointDef;
  /** What the row shows: the short name, or just the joint part inside a finger / toe group. */
  text: string;
  title: string;
  /** Lower-cased text the search runs against. */
  haystack: string;
}

interface Group {
  key: string;
  label: string;
  rows: Row[];
  parts: Group[];
  /** Number of joints in the region, shown next to its name (never filtered). */
  count: number | null;
}

/**
 * Left panel: the two tabs (joints / positions), the search field and the joint tree —
 * one foldable group per body region, fingers and toes in groups of their own.
 */
@Component({
  selector: 'app-joint-tree',
  imports: [NgTemplateOutlet, PositionsPanel],
  templateUrl: './joint-tree.html',
})
export class JointTree {
  protected readonly i18n = inject(I18n);
  protected readonly layout = inject(Layout);
  protected readonly skeleton = inject(SkeletonStore);

  protected readonly tab = signal<'joints' | 'positions'>('joints');
  protected readonly search = signal('');
  private readonly open = signal<ReadonlySet<string>>(new Set(['Body']));

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly head = viewChild.required<ElementRef<HTMLElement>>('head');

  /** Every region with its rows — rebuilt when the language changes. */
  private readonly tree = computed<Group[]>(() =>
    REGIONS.map((region) => {
      const defs = JOINT_DEFS.filter((d) => d.region === region);
      // hands and feet are grouped by finger / toe; what belongs to no part stays above the groups
      const isGrouped = region.endsWith('hand') || region.endsWith('foot');
      const parts = isGrouped
        ? [...new Set(defs.map((d) => d.part).filter((p): p is string => !!p))]
        : [];
      return {
        key: region,
        label: this.i18n.regionName(region),
        count: defs.length,
        rows: defs.filter((d) => !isGrouped || !d.part).map((d) => this.row(d, false)),
        parts: parts.map((part) => ({
          key: `${region}/${part}`,
          label: this.i18n.partName(part),
          count: null,
          rows: defs.filter((d) => d.part === part).map((d) => this.row(d, true)),
          parts: [],
        })),
      };
    }),
  );

  /** The tree with the search applied: empty groups drop out. */
  protected readonly filtered = computed<Group[]>(() => {
    const q = this.search().trim().toLowerCase();
    if (!q) return this.tree();
    const keep = (g: Group): Group | null => {
      const rows = g.rows.filter((r) => r.haystack.includes(q));
      const parts = g.parts.map(keep).filter((p): p is Group => !!p);
      return rows.length || parts.length ? { ...g, rows, parts } : null;
    };
    return this.tree()
      .map(keep)
      .filter((g): g is Group => !!g);
  });

  protected readonly noMatch = computed(() => !!this.search().trim() && !this.filtered().length);

  protected readonly foldTitle = computed(() =>
    this.i18n.t(this.layout.isFolded('left') ? 'fold_show' : 'fold_hide', {
      name: this.i18n.t('fold_left'),
    }),
  );

  constructor() {
    // Selecting a joint anywhere opens the groups it sits in…
    effect(() => {
      const name = this.skeleton.selected();
      if (!name) return;
      const def = JOINT_DEFS.find((d) => d.name === name);
      if (!def) return;
      // `update` rather than set(new Set(this.open())): reading `open` here would make the effect
      // depend on what it writes, and re-run for ever.
      this.open.update((prev) => {
        const next = new Set(prev);
        next.add(def.region);
        if (def.part) next.add(`${def.region}/${def.part}`);
        return next;
      });
    });
    // …and scrolls its row into view once the DOM has caught up.
    afterRenderEffect(() => {
      const name = this.skeleton.selected();
      if (name && this.tab() === 'joints') this.scrollRowIntoView(name);
    });
  }

  private row(def: JointDef, inPartGroup: boolean): Row {
    const j = this.i18n.jointText(def);
    const part = def.part ? this.i18n.partName(def.part) : '';
    return {
      def,
      text: inPartGroup ? j.detail : j.short,
      title: j.label,
      haystack: `${j.label} ${def.name} ${this.i18n.regionName(def.region)} ${part}`.toLowerCase(),
    };
  }

  protected isOpen(key: string) {
    return !!this.search().trim() || this.open().has(key);
  }

  protected onToggle(key: string, event: Event) {
    const open = (event.target as HTMLDetailsElement).open;
    this.open.update((prev) => {
      const next = new Set(prev);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  protected onSearch(event: Event) {
    this.search.set((event.target as HTMLInputElement).value);
  }

  /** Scroll the joint list (not the page) just enough to show the row, clear of the sticky header. */
  private scrollRowIntoView(name: string) {
    const panel = this.panel().nativeElement;
    const row = panel.querySelector<HTMLElement>(`[data-joint="${name}"]`);
    if (!row) return;
    const head = this.head().nativeElement;
    const stuck = getComputedStyle(head).position === 'sticky' ? head.offsetHeight : 0;
    const r = row.getBoundingClientRect();
    const c = panel.getBoundingClientRect();
    if (r.top < c.top + stuck) panel.scrollTop -= c.top + stuck - r.top + 8;
    else if (r.bottom > c.bottom) panel.scrollTop += r.bottom - c.bottom + 8;
  }
}
