import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Library,
  ListKey,
  PARTS,
  Part,
  StoredMove,
  StoredPose,
  StoredPosition,
  emptyLibrary,
  isBuiltin,
} from '../core/positions';
import { ChannelValues, RootOffset } from '../core/stickboy';
import { MoveStep } from '../core/poses';

/**
 * The saved entries of the Positions tab, in the BodyMoves API.
 *
 * The API stores each kind in its own table (`positions` carries the body part, `poses` the root
 * offset, `moves` the steps) and uses the same field names the app does, so the wire shapes and
 * the `Library` the app works with differ in nothing but their types. A position also carries a
 * `description` — prose about what the position is, which the API embeds so the pose generator can
 * find it again; `name` stays the short label the list shows.
 */

interface PositionWire {
  id: string;
  part: Part;
  name: string;
  description: string;
  joints: Record<string, ChannelValues>;
}
interface PoseWire {
  id: string;
  name: string;
  joints: Record<string, ChannelValues>;
  root: RootOffset;
}
interface MoveWire {
  id: string;
  name: string;
  steps: MoveStep[];
}
interface LibraryWire {
  format: string;
  version: number;
  positions: Record<Part, PositionWire[]>;
  poses: PoseWire[];
  moves: MoveWire[];
}

/** Which endpoint a list lives behind. */
const PATH: Record<ListKey, string> = {
  hand: 'positions',
  arm: 'positions',
  leg: 'positions',
  foot: 'positions',
  torso: 'positions',
  pose: 'poses',
  move: 'moves',
};

@Service()
export class LibraryApi {
  private readonly http = inject(HttpClient);

  private url(path: string) {
    return `${environment.apiBaseUrl}/${path}`;
  }

  /** The body to send for an entry of `key` — the shape its table expects. */
  private body(key: ListKey, entry: StoredPosition | StoredPose | StoredMove) {
    const common = { id: entry.id, name: entry.name };
    if (key === 'move') return { ...common, steps: (entry as StoredMove).steps };
    if (key === 'pose')
      return {
        ...common,
        joints: (entry as StoredPose).joints,
        root: (entry as StoredPose).root,
      };
    return {
      ...common,
      part: key,
      description: (entry as StoredPosition).description ?? '',
      joints: (entry as StoredPosition).joints,
    };
  }

  /** Everything at once — what the store loads on start-up. */
  async load(): Promise<Library> {
    const wire = await firstValueFrom(this.http.get<LibraryWire>(this.url('library')));
    const lib = emptyLibrary();
    lib.format = wire.format;
    lib.version = wire.version;
    // The entries that ship with the app arrive here with everything else — they are rows since
    // the SeedBuiltins migration. `builtin` is derived rather than sent: the id already says it,
    // and a second field saying the same thing is a second field that can disagree.
    for (const part of PARTS)
      lib.positions[part] = (wire.positions?.[part] ?? []).map(
        ({ id, name, description, joints }): StoredPosition => ({
          id,
          name,
          description,
          joints,
          ...(isBuiltin({ id }) ? { builtin: true } : {}),
        }),
      );
    lib.poses = (wire.poses ?? []).map(({ id, name, joints, root }): StoredPose => ({
      id,
      name,
      joints,
      root,
      ...(isBuiltin({ id }) ? { builtin: true } : {}),
    }));
    lib.moves = (wire.moves ?? []).map(({ id, name, steps }): StoredMove => ({ id, name, steps }));
    return lib;
  }

  create(key: ListKey, entry: StoredPosition | StoredPose | StoredMove): Promise<unknown> {
    return firstValueFrom(this.http.post(this.url(PATH[key]), this.body(key, entry)));
  }

  update(key: ListKey, entry: StoredPosition | StoredPose | StoredMove): Promise<unknown> {
    return firstValueFrom(
      this.http.put(
        `${this.url(PATH[key])}/${encodeURIComponent(entry.id)}`,
        this.body(key, entry),
      ),
    );
  }

  remove(key: ListKey, id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${this.url(PATH[key])}/${encodeURIComponent(id)}`));
  }
}
