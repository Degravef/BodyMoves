import { Component, computed, inject } from '@angular/core';
import { isBuiltin } from '../../core/positions';
import { I18n } from '../../i18n/i18n';
import { Layout } from '../../services/layout';
import { LibraryStore } from '../../services/library-store';
import { Playback } from '../../services/playback';

interface BarButton {
  key: string;
  label: string;
  title: string;
  /** Saved by the user: drawn with a dashed border. */
  user: boolean;
}

/** Bottom bar: the built-in poses, the poses you saved (★) and the moves (▶). */
@Component({
  selector: 'app-pose-bar',
  imports: [],
  templateUrl: './pose-bar.html',
})
export class PoseBar {
  protected readonly i18n = inject(I18n);
  protected readonly layout = inject(Layout);
  protected readonly playback = inject(Playback);
  private readonly library = inject(LibraryStore);

  protected readonly poses = computed<BarButton[]>(() => [
    ...this.library.builtinPoses().map((p) => {
      const label = this.i18n.poseLabel(p.id, p.name);
      return { key: p.id, label, title: label, user: false };
    }),
    // Poses the user saved (Positions tab → Whole pose): ★ buttons next to the built-in ones.
    ...this.library
      .poses()
      .filter((p) => !isBuiltin(p))
      .map((p) => ({
        key: p.id,
        label: `★ ${p.name}`,
        title: this.i18n.t('user_pose_title', { name: p.name }),
        user: true,
      })),
  ]);

  protected readonly moves = computed<BarButton[]>(() => [
    ...this.library.builtinMoves().map((m) => {
      const label = this.i18n.moveLabel(m.id, m.name);
      return {
        key: m.id,
        label: `▶ ${label}`,
        title: this.i18n.t('mv_play_title', { name: label }),
        user: false,
      };
    }),
    // Moves the user saved (Positions tab → Move): dashed ▶ buttons after the built-in ones.
    ...this.library
      .moves()
      .filter((m) => !isBuiltin(m))
      .map((m) => ({
        key: m.id,
        label: `▶ ${m.name}`,
        title: this.i18n.t('user_move_title', { name: m.name }),
        user: true,
      })),
  ]);

  protected readonly foldTitle = computed(() =>
    this.i18n.t(this.layout.isFolded('posebar') ? 'fold_show' : 'fold_hide', {
      name: this.i18n.t('fold_posebar'),
    }),
  );
}
