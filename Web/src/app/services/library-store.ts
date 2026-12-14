import { Service, computed, inject, signal } from '@angular/core';
import {
  Library,
  ListKey,
  Part,
  SIDED,
  StoredMove,
  StoredPose,
  StoredPosition,
  addMove,
  addPosition,
  addWholePose,
  allPositions,
  applyPosition,
  capturePosition,
  captureWholePose,
  countPositions,
  emptyLibrary,
  loadLibrary,
  mergeLibrary,
  movesUsing,
  parseLibrary,
  removePosition,
  renamePosition,
  serialize,
  updateMove,
} from '../core/positions';
import { MoveStep } from '../core/poses';
import { I18n } from '../i18n/i18n';
import { SkeletonStore } from './skeleton-store';

const STORAGE_KEY = 'kungfu.positions';
export const FILE_NAME = 'kungfu-positions.json';

export interface Status {
  text: string;
  details: string[];
}

/**
 * The user's saved positions, whole poses and moves: kept in localStorage, built-ins are read-only.
 *
 * The library is a plain object mutated by the pure functions in core/positions.ts; `revision`
 * is bumped after every change so the templates that read it re-render.
 */
@Service()
export class LibraryStore {
  private readonly skel = inject(SkeletonStore);
  private readonly i18n = inject(I18n);

  private lib: Library = emptyLibrary();
  private readonly revision = signal(0);
  readonly storageOk = signal(true);
  readonly status = signal<Status | null>(null);

  // The lists are copied on every revision: a computed that handed out the same array
  // again would compare equal, and the views reading it would never be told to re-render.
  readonly poses = computed<StoredPose[]>(() => {
    this.revision();
    return [...this.lib.poses];
  });

  readonly moves = computed<StoredMove[]>(() => {
    this.revision();
    return [...this.lib.moves];
  });

  constructor() {
    try {
      this.lib = loadLibrary(localStorage.getItem(STORAGE_KEY));
    } catch {
      this.storageOk.set(false);
    }
  }

  /** The raw library — for export and for validation that needs the known pose ids. */
  raw() {
    return this.lib;
  }

  /** Saved entries of a list, read reactively. */
  list(key: ListKey): (StoredPosition | StoredPose | StoredMove)[] {
    this.revision();
    return [
      ...(key === 'pose'
        ? this.lib.poses
        : key === 'move'
          ? this.lib.moves
          : this.lib.positions[key]),
    ];
  }

  /** Built-in + saved positions of a body part. */
  builtins(part: Part): StoredPosition[] {
    return allPositions(emptyLibrary(), part);
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, serialize(this.lib));
      this.storageOk.set(true);
    } catch {
      this.storageOk.set(false);
    }
  }

  private changed() {
    this.persist();
    this.revision.update((v) => v + 1);
  }

  say(text: string, details: string[] = []) {
    this.status.set({ text, details });
  }

  /* ----------------------------------------------------------------- actions */

  /** Apply a saved position to one side ('L' | 'R' | 'both'; ignored for the torso). */
  apply(part: Part, side: string | null, position: StoredPosition) {
    const clamped = applyPosition(this.skel.stickboy, part, side, position);
    this.skel.touch();
    const sideWord = side === 'both' ? this.i18n.t('side_both') : this.i18n.t(`side_${side}`);
    this.say(
      this.i18n.t('pos_applied', {
        name: this.i18n.positionName(position),
        side: SIDED[part] ? sideWord : this.i18n.t('part_torso'),
      }),
      clamped.length ? [this.i18n.t('pos_clamped', { n: clamped.length })] : [],
    );
  }

  /** Save the current position of a body part, read from `side`. */
  savePosition(part: Part, side: string, name: string) {
    const entry = addPosition(
      this.lib,
      part,
      name,
      capturePosition(this.skel.stickboy, part, side),
    );
    this.changed();
    this.say(this.i18n.t('pos_saved', { name: entry.name }));
  }

  /** Save the whole current pose (it also becomes a ★ button in the pose bar). */
  saveWholePose(name: string) {
    const entry = addWholePose(this.lib, name, captureWholePose(this.skel.stickboy));
    this.changed();
    this.say(this.i18n.t('pos_saved', { name: entry.name }));
  }

  saveMove(name: string, steps: MoveStep[]) {
    const entry = addMove(this.lib, name, steps);
    this.changed();
    this.say(this.i18n.t('mv_saved', { name: entry.name }));
    return entry;
  }

  updateMove(id: string, name: string, steps: MoveStep[]) {
    const entry = updateMove(this.lib, id, name, steps);
    this.changed();
    if (entry) this.say(this.i18n.t('mv_updated', { name: entry.name }));
    return entry;
  }

  remove(key: ListKey, id: string, name: string) {
    removePosition(this.lib, key, id);
    this.changed();
    this.say(this.i18n.t('pos_deleted', { name }));
  }

  rename(key: ListKey, id: string, name: string) {
    const ok = renamePosition(this.lib, key, id, name);
    if (ok) this.changed();
    return ok;
  }

  /** Names of the saved moves that use a pose (to warn before deleting it). */
  movesUsing(poseId: string) {
    return movesUsing(this.lib, poseId);
  }

  /* -------------------------------------------------------- export / import */

  exportFile() {
    const n = countPositions(this.lib);
    if (!n) {
      this.say(this.i18n.t('pos_export_none'));
      return;
    }
    const url = URL.createObjectURL(new Blob([serialize(this.lib)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: FILE_NAME });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.say(this.i18n.t('pos_exported', { n, file: FILE_NAME }));
  }

  /** Merge a file back in. Returns true when something was added or replaced. */
  async importFile(file: File | null | undefined) {
    if (!file) return false;
    const r = parseLibrary(await file.text(), { knownPoseIds: this.lib.poses.map((p) => p.id) });
    if (r.fatal) {
      this.say(this.i18n.t('pos_import_failed', { reason: r.errors[0] }));
      return false;
    }
    const { added, replaced } = mergeLibrary(this.lib, r.library);
    if (!added && !replaced) {
      this.say(
        r.errors.length
          ? this.i18n.t('pos_import_skipped', { n: r.errors.length })
          : this.i18n.t('pos_import_empty'),
        r.errors,
      );
      return false;
    }
    this.changed();
    const details: string[] = [];
    if (r.errors.length)
      details.push(this.i18n.t('pos_import_skipped', { n: r.errors.length }), ...r.errors);
    if (r.warnings.length)
      details.push(this.i18n.t('pos_import_clamped', { n: r.warnings.length }));
    this.say(this.i18n.t('pos_import_done', { added, replaced }), details);
    return true;
  }
}
