import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { ListKey } from '../core/positions';

/** What the user describes: which part the text is about, and the text itself. */
export interface PoseDescription {
  /** 'pose' = the whole body, 'move' = a sequence, else a body part. */
  part: ListKey;
  description: string;
}

/**
 * Calls to the BodyMoves API.
 *
 * The API is not written yet: the request shape is `{ part, description }` and the answer is passed
 * back untouched, so the caller only has to care about "it went through" or "it didn't".
 */
@Service()
export class PoseApi {
  private readonly http = inject(HttpClient);

  /** POST {apiBaseUrl}/poses/generate — asks the API to turn a plain-text description into a pose. */
  generate(body: PoseDescription): Promise<unknown> {
    return firstValueFrom(
      this.http.post<unknown>(`${environment.apiBaseUrl}/poses/generate`, body),
    );
  }
}
