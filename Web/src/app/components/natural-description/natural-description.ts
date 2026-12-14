import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ListKey, PARTS } from '../../core/positions';
import { I18n } from '../../i18n/i18n';
import { PoseApi } from '../../services/pose-api';

/** Outcome of the last submit, shown in the status line. */
interface Status {
  text: string;
  failed: boolean;
}

/**
 * Second foldable region of the inspector, next to "Selected joint": describe a pose — or one body
 * part of it — in plain words and send that description to the API, which answers with a pose.
 */
@Component({
  selector: 'app-natural-description',
  imports: [],
  templateUrl: './natural-description.html',
})
export class NaturalDescription {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(PoseApi);

  /** Folded by default: the joint region is what the panel is usually opened for. */
  protected readonly open = signal(false);

  /** Same list as the Positions tab: whole pose, move, then every body part. */
  protected readonly part = signal<ListKey>('pose');
  protected readonly description = signal('');
  protected readonly busy = signal(false);
  protected readonly status = signal<Status | null>(null);

  protected readonly options = computed(() =>
    (['pose', 'move', ...PARTS] as ListKey[]).map((key) => ({
      key,
      label: this.i18n.t(`part_${key}`),
    })),
  );

  protected readonly canSubmit = computed(() => !this.busy() && !!this.description().trim());

  protected readonly foldTitle = computed(() =>
    this.i18n.t(this.open() ? 'fold_hide' : 'fold_show', { name: this.i18n.t('nd_title') }),
  );

  protected onPart(event: Event) {
    this.part.set((event.target as HTMLSelectElement).value as ListKey);
  }

  protected onDescription(event: Event) {
    this.description.set((event.target as HTMLTextAreaElement).value);
  }

  protected async submit() {
    const description = this.description().trim();
    if (!this.canSubmit() || !description) return;
    const part = this.part();
    this.busy.set(true);
    this.status.set(null);
    try {
      await this.api.generate({ part, description });
      this.status.set({
        text: this.i18n.t('nd_sent', { part: this.i18n.t(`part_${part}`).toLowerCase() }),
        failed: false,
      });
      this.description.set('');
    } catch (error) {
      this.status.set({ text: this.i18n.t('nd_failed', { error: message(error) }), failed: true });
    } finally {
      this.busy.set(false);
    }
  }
}

/** Something short enough for the status line, whatever the request failed on. */
function message(error: unknown): string {
  if (error instanceof HttpErrorResponse) return `${error.status} ${error.statusText}`.trim();
  return error instanceof Error ? error.message : String(error);
}
