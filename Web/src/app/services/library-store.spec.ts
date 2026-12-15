import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import assert from 'node:assert/strict';
import { StoredPosition } from '../core/positions';
import { emptyWire } from './library-api.spec-data';
import { LibraryStore } from './library-store';
import { SkeletonStore } from './skeleton-store';

/** Let the promises a flushed request resolved run before asserting on what they changed. */
const settled = () => new Promise((resolve) => setTimeout(resolve));

/** Inject the store and answer the GET it fires on construction. */
async function start(library = emptyWire()) {
  const store = TestBed.inject(LibraryStore);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/library').flush(library);
  await settled();
  return { store, http };
}

describe('the saved library, through the API', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('loads every list from one call, the wire names matching the app’s', async () => {
    const wire = emptyWire();
    wire.positions.hand = [
      {
        id: 'user:a',
        part: 'hand',
        name: 'Tight fist',
        description: 'Every finger curled onto the palm.',
        joints: { index_mcp: { flex: 88 } },
      },
    ];
    wire.poses = [
      {
        id: 'user:b',
        name: 'My guard',
        joints: { elbow_L: { flex: 115 } },
        root: { x: 1, z: 0, lift: 0 },
      },
    ];
    wire.moves = [{ id: 'user:c', name: 'Jab', steps: [{ pose: 'guard', duration: 0.4 }] }];

    const { store } = await start(wire);

    assert.deepEqual(
      store.list('hand').map((p) => p.name),
      ['Tight fist'],
    );
    assert.deepEqual((store.list('hand')[0] as StoredPosition).joints, { index_mcp: { flex: 88 } });
    assert.equal(
      (store.list('hand')[0] as StoredPosition).description,
      'Every finger curled onto the palm.',
    );
    assert.deepEqual(store.poses()[0].root, { x: 1, z: 0, lift: 0 });
    assert.deepEqual(store.moves()[0].steps, [{ pose: 'guard', duration: 0.4 }]);
    assert.equal(store.apiOk(), true);
  });

  it('posts a saved body-part position to /api/positions with its body part', async () => {
    const { store, http } = await start();
    TestBed.inject(SkeletonStore).setChannel('index_mcp_L', 'flex', 60);

    store.savePosition('hand', 'L', 'Half curl', 'Fingers half closed, thumb resting.');

    const request = http.expectOne('/api/positions');
    assert.equal(request.request.method, 'POST');
    assert.deepEqual(request.request.body, {
      id: store.list('hand')[0].id,
      name: 'Half curl',
      part: 'hand',
      description: 'Fingers half closed, thumb resting.',
      joints: { index_mcp: { flex: 60 } },
    });
    request.flush({});
  });

  it('posts a whole pose to /api/poses, root offset included', async () => {
    const { store, http } = await start();
    TestBed.inject(SkeletonStore).setChannel('elbow_R', 'flex', 90);

    store.saveWholePose('My stance');

    const request = http.expectOne('/api/poses');
    assert.equal(request.request.method, 'POST');
    assert.equal(request.request.body.name, 'My stance');
    assert.deepEqual(request.request.body.joints['elbow_R'], { flex: 90 });
    assert.deepEqual(request.request.body.root, { x: 0, z: 0, lift: 0 });
    request.flush({});
  });

  it('posts a move to /api/moves and puts it back when it is edited', async () => {
    const { store, http } = await start();

    const move = store.saveMove('Jab', [{ pose: 'guard', duration: 0.4 }]);
    const created = http.expectOne('/api/moves');
    assert.equal(created.request.method, 'POST');
    assert.deepEqual(created.request.body.steps, [{ pose: 'guard', duration: 0.4 }]);
    created.flush({});

    store.updateMove(move.id, 'Jab-cross', [{ pose: 'punch', duration: 0.6 }]);
    const updated = http.expectOne(`/api/moves/${encodeURIComponent(move.id)}`);
    assert.equal(updated.request.method, 'PUT');
    assert.equal(updated.request.body.name, 'Jab-cross');
    updated.flush({});
  });

  it('renames with a PUT on the entry, and deletes with a DELETE', async () => {
    const wire = emptyWire();
    wire.positions.arm = [{ id: 'user:a', part: 'arm', name: 'Guard', description: '', joints: {} }];
    const { store, http } = await start(wire);

    store.rename('arm', 'user:a', 'Front guard');
    const renamed = http.expectOne('/api/positions/user%3Aa');
    assert.equal(renamed.request.method, 'PUT');
    assert.equal(renamed.request.body.name, 'Front guard');
    renamed.flush({});

    store.remove('arm', 'user:a', 'Front guard');
    const deleted = http.expectOne('/api/positions/user%3Aa');
    assert.equal(deleted.request.method, 'DELETE');
    deleted.flush({});
    assert.deepEqual(store.list('arm'), []);
  });

  it('warns that nothing is stored when the API does not answer', async () => {
    const store = TestBed.inject(LibraryStore);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/library').error(new ProgressEvent('offline'));
    await settled();

    assert.equal(store.apiOk(), false);
  });
});
