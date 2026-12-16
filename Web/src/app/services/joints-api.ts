import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { JointsConfig, configureJoints } from '../core/joint-defs';

/**
 * The joint table, from `GET /api/joints`.
 *
 * What every joint may do — the axes its `flex` / `abd` / `twist` turn about, which way is
 * positive and how far each goes — is configuration, not code: the API reads it from
 * `Api/joints.json`, which `appsettings.json` and the environment can override. The SPA asks for
 * it once, before it bootstraps, so the skeleton is built from the same table the backend has.
 *
 * `core/joints.default.json` is bundled all the same, and `joint-defs.ts` applies it at import
 * time. That copy is what the Node suites measure, and what keeps a figure on screen when the API
 * cannot be reached — stale limits beat no skeleton, and `LibraryStore` already warns when the
 * backend is down.
 */
@Service()
export class JointsApi {
  private readonly http = inject(HttpClient);

  async load(): Promise<void> {
    try {
      const config = await firstValueFrom(
        this.http.get<JointsConfig>(`${environment.apiBaseUrl}/joints`),
      );
      // The pelvis is the root: a table without it is a misconfigured API, not a skeleton with
      // fewer joints, and applying it would leave nothing on screen to show the user why.
      if (!config?.['pelvis']) {
        console.error(
          'GET /api/joints answered no pelvis; keeping the table bundled with the app.',
        );
        return;
      }
      configureJoints(config);
    } catch (error) {
      console.error('GET /api/joints failed; keeping the table bundled with the app.', error);
    }
  }
}
