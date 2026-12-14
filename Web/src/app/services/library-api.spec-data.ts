import { PARTS } from '../core/positions';

/** An empty `GET /api/library` answer, in the API's wire shape. */
export const emptyWire = () => ({
  format: 'kungfu-positions',
  version: 1,
  positions: Object.fromEntries(PARTS.map((p) => [p, []])),
  poses: [],
  moves: [],
});
