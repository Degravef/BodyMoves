import { Component, computed, inject, input, signal } from '@angular/core';
import { ListKey, PARTS, Part, SIDED, StoredPosition, isBuiltin } from '../../core/positions';
import { I18n } from '../../i18n/i18n';
import { LibraryStore } from '../../services/library-store';
import { Playback } from '../../services/playback';
import { MoveBuilder } from '../move-builder/move-builder';

/**
 * The "Positions" tab: save / apply / rename / delete the position of a body part, the whole pose
 * or a move, and export / import them as a file. User entries live in localStorage; built-ins are read-only.
 */
@Component({
  selector: 'app-positions-panel',
  imports: [MoveBuilder],
  templateUrl: './positions-panel.html',
})
export class PositionsPanel {
  /** The Joints tab is showing instead: keep the state, hide the markup. */
  readonly inactive = input(false);

  protected readonly i18n = inject(I18n);
  protected readonly library = inject(LibraryStore);
  private readonly playback = inject(Playback);

  /** 'pose' = whole-body poses, 'move' = an ordered list of poses, else a body part. */
  protected readonly part = signal<ListKey>('hand');
  /** Which side "save" reads from. */
  protected readonly takeSide = signal<'L' | 'R'>('L');
  protected readonly name = signal('');

  /** Only for a body-part position: poses and moves have no description column. */
  protected readonly description = signal('');

  protected readonly segments = computed(() =>
    (['pose', 'move', ...PARTS] as ListKey[]).map((key) => ({
      key,
      label: this.i18n.t(`part_${key}`),
    })),
  );

  protected readonly whole = computed(() => this.part() === 'pose');
  protected readonly isMove = computed(() => this.part() === 'move');
  protected readonly bodyPart = computed<Part | null>(() => {
    const p = this.part();
    return p === 'pose' || p === 'move' ? null : p;
  });
  protected readonly sided = computed(() => {
    const p = this.bodyPart();
    return !!p && SIDED[p];
  });

  protected readonly intro = computed(() =>
    this.i18n.t(this.isMove() ? 'pos_move_intro' : this.whole() ? 'pos_pose_intro' : 'pos_intro'),
  );

  protected readonly saveLabel = computed(() =>
    this.whole()
      ? this.i18n.t('pos_save_pose')
      : this.i18n.t('pos_save', { part: this.i18n.t(`part_${this.part()}`).toLowerCase() }),
  );

  protected readonly saved = computed(
    () => (this.library.list(this.part()) as StoredPosition[]).filter((p) => !isBuiltin(p)),
  );
  protected readonly builtins = computed(() => {
    const p = this.bodyPart();
    return p ? this.library.builtins(p) : [];
  });

  /** Only the first few details are listed, like the original status box. */
  protected readonly details = computed(() => {
    const status = this.library.status();
    if (!status) return [];
    const shown = status.details.slice(0, 8);
    return status.details.length > 8 ? [...shown, `… +${status.details.length - 8}`] : shown;
  });

  protected displayName(pos: StoredPosition) {
    return this.i18n.positionName(pos);
  }

  protected applyTitle(pos: StoredPosition, side: string) {
    return this.i18n.t('pos_apply_to', {
      name: this.displayName(pos),
      side: this.i18n.t(side === 'both' ? 'side_both' : `side_${side}`),
    });
  }

  protected torsoApplyTitle(pos: StoredPosition) {
    return this.i18n.t('pos_apply_to', {
      name: this.displayName(pos),
      side: this.i18n.t('part_torso'),
    });
  }

  /* --------------------------------------------------------------- actions */

  protected apply(pos: StoredPosition, side: string | null) {
    const part = this.bodyPart();
    if (!part) return;
    this.library.apply(part, side, pos);
    this.playback.handEdited();
  }

  protected save() {
    const name = this.name();
    if (this.whole()) this.library.saveWholePose(name);
    else {
      const part = this.bodyPart();
      if (!part) return;
      this.library.savePosition(part, this.takeSide(), name, this.description());
    }
    this.name.set('');
    this.description.set('');
  }

  /** Show a saved whole pose (smooth blend, same as the pose bar). */
  protected play(pos: StoredPosition) {
    this.playback.playPose(pos.id);
    this.library.say(this.i18n.t('pos_played', { name: pos.name }));
  }

  protected rename(pos: StoredPosition) {
    const next = window.prompt(this.i18n.t('pos_rename_prompt'), pos.name);
    if (next) this.library.rename(this.part(), pos.id, next);
  }

  protected remove(pos: StoredPosition) {
    const name = this.displayName(pos);
    const using = this.whole() ? this.library.movesUsing(pos.id) : [];
    const question = using.length
      ? this.i18n.t('pos_delete_confirm_used', { name, moves: using.join(', ') })
      : this.i18n.t('pos_delete_confirm', { name });
    if (!window.confirm(question)) return;
    this.library.remove(this.part(), pos.id, name);
  }

  protected onImport(event: Event) {
    const input = event.target as HTMLInputElement;
    void this.library.importFile(input.files?.[0]).finally(() => (input.value = ''));
  }

  protected onDescription(event: Event) {
    this.description.set((event.target as HTMLTextAreaElement).value);
  }

  protected onName(event: Event) {
    this.name.set((event.target as HTMLInputElement).value);
  }
}
