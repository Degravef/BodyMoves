/**
 * Where the app talks to the outside world.
 *
 * `apiBaseUrl` is the root of the BodyMoves API. The `/Api/` project does not exist yet, so the
 * default is a same-origin `/api` prefix — point it at the real host (or proxy it in `ng serve`)
 * once the backend lands.
 */
export const environment = {
  apiBaseUrl: '/api',
};
