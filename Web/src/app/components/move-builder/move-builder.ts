import { Component, computed, inject, signal } from '@angular/core';
import { MoveStep } from '../../core/poses';
import { isBuiltin } from '../../core/positions';
import { DURATION, MAX_STEPS, StoredMove } from '../../core/positions';
import { I18n } from '../../i18n/i18n';
import { LibraryStore } from '../../services/library-store';
import { Playback } from '../../services/playback';

const DEFAULT_SECONDS = 0.5;

/**
 * The "Move" mode of the Positions tab: build an ordered list of poses (each with the seconds taken to
 * blend into it), preview it, save it, then edit / play / delete the moves you saved.
 */
@Component({
  selector: 'app-move-builder',
  imports: [],
  templateUrl: './move-builder.html',
})
export class MoveBuilder {
  protected readonly i18n = inject(I18n);
  protected readonly library = inject(LibraryStore);
  private readonly playback = inject(Playback);

  /** Set while editing a saved move. */
  private readonly editingId = signal<string | null>(null);
  protected readonly name = signal('');
  protected readonly steps = signal<MoveStep[]>([]);
  protected readonly addChoice = signal('builtin:pose:guard');

  protected readonly max = MAX_STEPS;
  protected readonly duration = DURATION;

  protected readonly options = computed(() => [
    ...this.library.builtinPoses().map((p) => ({ key: p.id, label: this.i18n.poseLabel(p.id, p.name) })),
    ...this.library
      .poses()
      .filter((p) => !isBuiltin(p))
      .map((p) => ({ key: p.id, label: `★ ${p.name}` })),
  ]);

  protected readonly editing = computed<StoredMove | null>(() => {
    const id = this.editingId();
    return id ? (this.library.moves().find((m) => m.id === id) ?? null) : null;
  });

  protected readonly saveLabel = computed(() => {
    const editing = this.editing();
    return editing ? this.i18n.t('mv_update', { name: editing.name }) : this.i18n.t('mv_save');
  });

  protected readonly canClear = computed(
    () => !!this.editingId() || !!this.steps().length || !!this.name(),
  );

  protected poseName(key: string) {
    const p = this.library.poses().find((x) => x.id === key);
    if (!p) return this.i18n.t('mv_missing');
    return isBuiltin(p) ? this.i18n.poseLabel(p.id, p.name) : `★ ${p.name}`;
  }

  protected missing(key: string) {
    return !this.library.poses().some((p) => p.id === key);
  }

  protected summary(move: StoredMove) {
    return move.steps.map((s) => this.poseName(s.pose)).join(' → ');
  }

  /* --------------------------------------------------------------- draft */

  protected add() {
    const choice = this.options().some((o) => o.key === this.addChoice())
      ? this.addChoice()
      : this.options()[0].key;
    this.steps.update((steps) => [
      ...steps,
      { pose: choice, duration: steps.length ? DEFAULT_SECONDS : 0.6 },
    ]);
  }

  protected move(index: number, by: -1 | 1) {
    this.steps.update((steps) => {
      const next = [...steps];
      [next[index + by], next[index]] = [next[index], next[index + by]];
      return next;
    });
  }

  protected removeStep(index: number) {
    this.steps.update((steps) => steps.filter((_, i) => i !== index));
  }

  protected setDuration(index: number, value: string) {
    if (value === '') return;
    const seconds = clamp(+value);
    this.steps.update((steps) =>
      steps.map((s, i) => (i === index ? { ...s, duration: seconds } : s)),
    );
  }

  protected onChoice(event: Event) {
    this.addChoice.set((event.target as HTMLSelectElement).value);
  }

  protected onName(event: Event) {
    this.name.set((event.target as HTMLInputElement).value);
  }

  protected reset() {
    this.editingId.set(null);
    this.name.set('');
    this.steps.set([]);
  }

  /* -------------------------------------------------------------- actions */

  protected preview() {
    this.playback.playSteps(this.steps());
  }

  protected play(move: StoredMove) {
    this.playback.playMove(move.id);
  }

  protected edit(move: StoredMove) {
    this.editingId.set(move.id);
    this.name.set(move.name);
    this.steps.set(move.steps.map((s) => ({ ...s })));
  }

  protected save() {
    if (!this.steps().length) {
      this.library.say(this.i18n.t('mv_need_steps'));
      return;
    }
    const id = this.editingId();
    if (id) this.library.updateMove(id, this.name(), this.steps());
    else this.library.saveMove(this.name(), this.steps());
    this.reset();
  }

  protected remove(move: StoredMove) {
    if (!window.confirm(this.i18n.t('pos_delete_confirm', { name: move.name }))) return;
    this.library.remove('move', move.id, move.name);
    if (this.editingId() === move.id) this.reset();
  }
}

const clamp = (v: number) =>
  Math.min(DURATION.max, Math.max(DURATION.min, Number.isFinite(v) ? v : DEFAULT_SECONDS));
