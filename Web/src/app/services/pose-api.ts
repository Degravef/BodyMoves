import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Part } from '../core/positions';
import { ChannelValues } from '../core/stickboy';

/** Which side a part description is about; `null` for the torso and when the text never says one. */
export type Side = 'left' | 'right';

/** A saved position that already looks like a part description — `PositionMatchDto`. */
export interface PositionMatch {
  id: string;
  part: Part;
  /** The label of the saved entry — what to show. */
  name: string;
  /** The prose the match was actually made on; empty on an entry saved without one. */
  description: string;
  /** Cosine similarity in [-1, 1], 1 being identical. The API only sends those above its threshold. */
  similarity: number;
}

/**
 * What one description says about one body part, with what the library already holds for it —
 * the wire shape of `PartMatchesDto`.
 *
 * `matches` is ordered best first and is empty when nothing saved resembles the description, which
 * is the answer that means "this part has to be generated".
 */
export interface PartDescription {
  part: Part;
  side: Side | null;
  description: string;
  matches: PositionMatch[];
}

/**
 * The parts that were found, assembled into one pose — the wire shape of `ComposedPoseDto`.
 *
 * `joints` uses sided names (`elbow_L`), the shape a saved whole pose has; a position's own joints
 * are side-less because one entry serves both sides, and composing puts the side back on. It only
 * covers the parts the library had something for, so the pose is partial until every part matches
 * — this step assembles, it does not generate.
 */
export interface ComposedPose {
  /** The saved positions that went into it, in the order the parts came. */
  positionIds: string[];
  joints: Record<string, ChannelValues>;
}

/**
 * A description split in two: what each body part does, and what holds for the whole body.
 * `constraints` is everything that belongs to no part in particular — weight distribution, facing,
 * overall height, the name of the stance.
 */
export interface Decomposition {
  parts: PartDescription[];
  constraints: string[];
  pose: ComposedPose;
}

/** A description on its way out. `language` is the bare code the API takes — 'fr', not 'fr-BE'. */
export interface DescriptionRequest {
  description: string;
  language: string;
}

/**
 * The pose-generation half of the BodyMoves API — the part that reads plain words rather than
 * joint angles.
 */
@Service()
export class PoseApi {
  private readonly http = inject(HttpClient);

  /**
   * POST {apiBaseUrl}/decompose — the first step of pose generation: the text the user typed,
   * split into per-part descriptions and whole-body constraints.
   *
   * The model call happens in the Python app of `Ai/`; the .NET API is its front door, so the SPA
   * talks to one host and the credentials stay backend-side.
   */
  decompose(body: DescriptionRequest): Promise<Decomposition> {
    return firstValueFrom(
      this.http.post<Decomposition>(`${environment.apiBaseUrl}/decompose`, body),
    );
  }
}
