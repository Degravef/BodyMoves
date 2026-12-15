import { Service, computed, inject, signal } from '@angular/core';
import {
  Library,
  ListKey,
  PARTS,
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
  mergeLibrary,
  movesUsing,
  isBuiltin,
  parseLibrary,
  partJointNames,
  removePosition,
  renamePosition,
  serialize,
  updateMove,
} from '../core/positions';
import { BUILTIN_MOVE_ORDER, BUILTIN_POSE_ORDER, MoveStep } from '../core/poses';
import { ChannelValues } from '../core/stickboy';
import { I18n } from '../i18n/i18n';
import { LibraryApi } from './library-api';
import { SkeletonStore } from './skeleton-store';

export const FILE_NAME = 'kungfu-positions.json';

export interface Status {
  text: string;
  details: string[];
}

/**
 * The user's saved positions, whole poses and moves: kept in Postgres behind the BodyMoves API
 * (`LibraryApi`), with built-ins staying read-only and client-side.
 *
 * The library is loaded once on start-up and then held in memory, so everything the views read stays
 * synchronous: a change is applied to the in-memory object by the pure functions in
 * core/positions.ts, `revision` is bumped so the templates re-render, and the matching request is
 * sent afterwards. If that request fails, `apiOk` goes false and the panel warns that the entry is
 * only on this page — the same contract the old localStorage version had when storage was blocked.
 */
@Service()
export class LibraryStore {
  private readonly skel = inject(SkeletonStore);
  private readonly i18n = inject(I18n);
  private readonly api = inject(LibraryApi);

  private lib: Library = emptyLibrary();
  private readonly revision = signal(0);
  /** False once a call to the API has failed: what is on screen is not in the database. */
  readonly apiOk = signal(true);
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
    void this.reload();
  }

  /** Read everything back from the API. Until it answers the lists are empty, which renders fine. */
  private async reload() {
    try {
      this.lib = await this.api.load();
      this.apiOk.set(true);
      this.revision.update((v) => v + 1);
    } catch {
      this.apiOk.set(false);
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
  /** The read-only entries of a part — rows like any other, told apart by their id. */
  builtins(part: Part): StoredPosition[] {
    this.revision();
    return this.lib.positions[part].filter(isBuiltin);
  }

  /** Built-in poses first, in the bar's order, then whatever the id order gives. */
  builtinPoses(): StoredPose[] {
    this.revision();
    return BUILTIN_POSE_ORDER.map((id) => this.lib.poses.find((p) => p.id === id)).filter(
      (p): p is StoredPose => !!p,
    );
  }

  builtinMoves(): StoredMove[] {
    this.revision();
    return BUILTIN_MOVE_ORDER.map((id) => this.lib.moves.find((m) => m.id === id)).filter(
      (m): m is StoredMove => !!m,
    );
  }

  /** Show a change at once, then send it. A rejected call only flips `apiOk`; nothing is rolled back. */
  private changed(request: Promise<unknown>) {
    this.revision.update((v) => v + 1);
    request.then(
      () => this.apiOk.set(true),
      () => this.apiOk.set(false),
    );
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

  /**
   * Apply a pose recomposed from saved positions — what `POST /api/decompose` assembled out of the
   * parts it found in the library.
   *
   * `covered` is the parts that contributed, so that every joint of each of them is reset before
   * the composed values land: a part is defined by the position chosen for it, not merged into
   * whatever the figure was already doing. The parts nobody matched are left untouched, which is
   * the honest reading of a pose that is still partial. A side the description never named counts
   * as both.
   */
  applyComposedPose(
    covered: { part: Part; side: string | null }[],
    joints: Record<string, ChannelValues>,
  ) {
    const names = covered.flatMap(({ part, side }) =>
      SIDED[part] && side === null
        ? [...partJointNames(part, 'L'), ...partJointNames(part, 'R')]
        : partJointNames(part, side),
    );
    const clamped = this.skel.stickboy.setPartial(names, joints);
    this.skel.touch();
    this.say(
      this.i18n.t('nd_pose_applied', { n: covered.length }),
      clamped.length ? [this.i18n.t('pos_clamped', { n: clamped.length })] : [],
    );
  }

  /**
   * Save the current position of a body part, read from `side`.
   *
   * `description` is what the position is in words; the API embeds it, so a position saved with
   * one can be found again by the pose generator instead of being re-created. Empty is allowed —
   * the match then falls back to the name alone, which is weaker but not broken.
   */
  savePosition(part: Part, side: string, name: string, description = '') {
    const entry = addPosition(
      this.lib,
      part,
      name,
      capturePosition(this.skel.stickboy, part, side),
      undefined,
      description,
    );
    this.changed(this.api.create(part, entry));
    this.say(this.i18n.t('pos_saved', { name: entry.name }));
  }

  /** Save the whole current pose (it also becomes a ★ button in the pose bar). */
  saveWholePose(name: string) {
    const entry = addWholePose(this.lib, name, captureWholePose(this.skel.stickboy));
    this.changed(this.api.create('pose', entry));
    this.say(this.i18n.t('pos_saved', { name: entry.name }));
  }

  saveMove(name: string, steps: MoveStep[]) {
    const entry = addMove(this.lib, name, steps);
    this.changed(this.api.create('move', entry));
    this.say(this.i18n.t('mv_saved', { name: entry.name }));
    return entry;
  }

  updateMove(id: string, name: string, steps: MoveStep[]) {
    const entry = updateMove(this.lib, id, name, steps);
    if (entry) {
      this.changed(this.api.update('move', entry));
      this.say(this.i18n.t('mv_updated', { name: entry.name }));
    }
    return entry;
  }

  remove(key: ListKey, id: string, name: string) {
    removePosition(this.lib, key, id);
    this.changed(this.api.remove(key, id));
    this.say(this.i18n.t('pos_deleted', { name }));
  }

  rename(key: ListKey, id: string, name: string) {
    const ok = renamePosition(this.lib, key, id, name);
    if (!ok) return false;
    const entry = this.list(key).find((e) => e.id === id)!;
    this.changed(this.api.update(key, entry));
    return true;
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

  /** Every saved entry with the list it belongs to — what import has to push to the API. */
  private entries(): { key: ListKey; entry: StoredPosition | StoredPose | StoredMove }[] {
    return [
      ...(Object.keys(this.lib.positions) as Part[]).flatMap((part) =>
        this.lib.positions[part].map((entry) => ({ key: part as ListKey, entry })),
      ),
      ...this.lib.poses.map((entry) => ({ key: 'pose' as ListKey, entry })),
      ...this.lib.moves.map((entry) => ({ key: 'move' as ListKey, entry })),
    ];
  }

  /** Merge a file back in. Returns true when something was added or replaced. */
  async importFile(file: File | null | undefined) {
    if (!file) return false;
    const r = parseLibrary(await file.text(), { knownPoseIds: this.lib.poses.map((p) => p.id) });
    if (r.fatal) {
      this.say(this.i18n.t('pos_import_failed', { reason: r.errors[0] }));
      return false;
    }

    // Which ids were already there decides POST (a new row) from PUT (same id, new contents).
    const before = new Set(this.entries().map(({ key, entry }) => `${key}/${entry.id}`));
    const incoming = new Set([
      ...PARTS.flatMap((part) => r.library.positions[part].map((e) => `${part}/${e.id}`)),
      ...r.library.poses.map((e) => `pose/${e.id}`),
      ...r.library.moves.map((e) => `move/${e.id}`),
    ]);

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

    this.changed(this.pushImported(incoming, before));

    const details: string[] = [];
    if (r.errors.length)
      details.push(this.i18n.t('pos_import_skipped', { n: r.errors.length }), ...r.errors);
    if (r.warnings.length)
      details.push(this.i18n.t('pos_import_clamped', { n: r.warnings.length }));
    this.say(this.i18n.t('pos_import_done', { added, replaced }), details);
    return true;
  }

  /**
   * Send the entries the file brought in: one whose id was already there is replaced, a new one is
   * created. Moves go last, because a step may point at a pose the same file introduced and the API
   * refuses a move that references a pose it does not know yet.
   */
  private async pushImported(incoming: Set<string>, before: Set<string>) {
    const ordered = this.entries()
      .filter(({ key, entry }) => incoming.has(`${key}/${entry.id}`))
      .sort((a, b) => Number(a.key === 'move') - Number(b.key === 'move'));

    for (const { key, entry } of ordered)
      await (before.has(`${key}/${entry.id}`)
        ? this.api.update(key, entry)
        : this.api.create(key, entry));
  }
}
