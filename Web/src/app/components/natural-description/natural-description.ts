import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ListKey, PARTS } from '../../core/positions';
import { I18n } from '../../i18n/i18n';
import { LibraryStore } from '../../services/library-store';
import { Decomposition, PartDescription, PoseApi } from '../../services/pose-api';

/**
 * Outcome of the last submit, shown in the status line.
 *
 * The route behind it does three things — split the description, look each part up in the saved
 * library, assemble what it found — so a failure says the whole thing failed rather than naming
 * the first step. Which one actually broke is in the sentence the API sends back.
 */
interface Status {
  text: string;
  failed: boolean;
}

/**
 * Second foldable region of the inspector, next to "Selected joint": describe a pose — or one body
 * part of it — in plain words and send that description to the API.
 *
 * What comes back is a decomposition, not a pose: the description split into what each body part
 * does and what holds for the whole body (`POST /api/decompose`, the first step of pose
 * generation), each part carrying the saved positions that already match it — the second step,
 * and the one that decides how much of the pose has to be generated at all. The part selector is
 * the list the generated pose will eventually be saved to; the decomposition finds the parts on
 * its own, so it is not part of the request.
 */
@Component({
  selector: 'app-natural-description',
  imports: [],
  templateUrl: './natural-description.html',
})
export class NaturalDescription {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(PoseApi);
  private readonly library = inject(LibraryStore);

  /** Folded by default: the joint region is what the panel is usually opened for. */
  protected readonly open = signal(false);

  /** Same list as the Positions tab: whole pose, move, then every body part. */
  protected readonly part = signal<ListKey>('pose');
  protected readonly description = signal('');
  protected readonly busy = signal(false);
  protected readonly status = signal<Status | null>(null);

  /** The last answer, kept next to the text that produced it so the two can be compared. */
  protected readonly result = signal<Decomposition | null>(null);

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

  /**
   * Put the recomposed pose on the figure.
   *
   * Only the parts the library had something for are covered — the rest of the figure is left as
   * it is, because this step assembles what exists and does not yet generate what does not.
   */
  protected applyPose() {
    const decomposition = this.result();
    if (!decomposition) return;

    const covered = decomposition.parts
      .filter((p) => p.matches.length)
      .map((p) => ({ part: p.part, side: p.side === 'left' ? 'L' : p.side === 'right' ? 'R' : null }));

    this.library.applyComposedPose(covered, decomposition.pose.joints);
  }

  /**
   * A similarity as a whole percentage. It is shown rather than hidden behind a yes/no because
   * the threshold that separates "this is the same position" from "this merely sounds alike" is
   * read off these numbers — set `Matching:MinSimilarity` to 0 for a run and they all come back.
   */
  protected percent(similarity: number): number {
    return Math.round(similarity * 100);
  }

  /** "Arm · Right", or just "Torso" when the description never named a side. */
  protected partLabel(description: PartDescription): string {
    const part = this.i18n.t(`part_${description.part}`);
    if (!description.side) return part;
    return `${part} · ${this.i18n.t(description.side === 'left' ? 'side_L' : 'side_R')}`;
  }

  protected async submit() {
    const description = this.description().trim();
    if (!this.canSubmit() || !description) return;
    this.busy.set(true);
    this.status.set(null);
    this.result.set(null);
    try {
      // The description stays in the textarea: the answer is shown next to it, and refining the
      // wording is what the user does with it.
      const decomposition = await this.api.decompose({
        description,
        language: this.i18n.langCode(),
      });
      this.result.set(decomposition);
      this.status.set({
        text: this.i18n.t('nd_done', {
          parts: decomposition.parts.length,
          constraints: decomposition.constraints.length,
        }),
        failed: false,
      });
    } catch (error) {
      const detail = message(error);
      this.status.set({
        text: detail ? this.i18n.t('nd_failed', { error: detail }) : this.i18n.t('nd_unreachable'),
        failed: true,
      });
    } finally {
      this.busy.set(false);
    }
  }
}

/** Something short enough for the status line, whatever the request failed on. */
function message(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    // Status 0 is not a status: the request never reached anything, so there is no answer to
    // read and the status text is the browser's "Unknown Error". Showing that tells a reader
    // nothing; what happened is that the API did not answer — it is restarting, or not running.
    if (error.status === 0) return '';

    // The API answers a failure with a problem document whose `detail` is one readable sentence.
    const detail = (error.error as { detail?: unknown } | null)?.detail;
    if (typeof detail === 'string' && detail) return detail;
    return `${error.status} ${error.statusText}`.trim();
  }
  return error instanceof Error ? error.message : String(error);
}
