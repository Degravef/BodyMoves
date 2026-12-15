import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import assert from 'node:assert/strict';
import { I18n } from '../i18n/i18n';
import { Decomposition, PoseApi } from './pose-api';

const ANSWER: Decomposition = {
  parts: [
    {
      part: 'arm',
      side: 'right',
      description: 'Bras droit tendu vers l’avant.',
      // A part the library already covers: the generator reuses it instead of producing one.
      matches: [
        { id: 'user:a', part: 'arm', name: 'garde haute', description: 'Bras levé.', similarity: 0.82 },
      ],
    },
    // Empty matches is the answer that means "nothing saved resembles this".
    { part: 'torso', side: null, description: 'Buste de trois quarts.', matches: [] },
  ],
  constraints: ['Posture gong bu.', '70 % du poids sur la jambe arrière.'],
  // Only the arm matched, so only the arm is in the composed pose — and its joints come back
  // sided, which is what composing a side-less saved position does.
  pose: { positionIds: ['user:a'], joints: { elbow_R: { flex: 10 } } },
};

describe('the pose API', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  test('a description is posted to /api/decompose and the split comes back', async () => {
    const api = TestBed.inject(PoseApi);
    const http = TestBed.inject(HttpTestingController);

    const pending = api.decompose({ description: 'gong bu', language: 'fr' });
    const request = http.expectOne('/api/decompose');

    assert.equal(request.request.method, 'POST');
    assert.deepEqual(request.request.body, { description: 'gong bu', language: 'fr' });
    request.flush(ANSWER);

    const decomposition = await pending;
    assert.deepEqual(decomposition, ANSWER);
    // The two shapes the SPA reads: a side per part, null on the centre line.
    assert.equal(decomposition.parts[0].side, 'right');
    assert.equal(decomposition.parts[1].side, null);
  });

  test('a failure rejects, so the form can show the problem document', async () => {
    const api = TestBed.inject(PoseApi);
    const http = TestBed.inject(HttpTestingController);

    const pending = api.decompose({ description: 'gong bu', language: 'en' });
    http
      .expectOne('/api/decompose')
      .flush(
        { title: 'Pose decomposition', status: 504, detail: 'The pose service is unreachable.' },
        { status: 504, statusText: 'Gateway Timeout' },
      );

    await assert.rejects(pending, (error: { status: number; error: { detail: string } }) => {
      assert.equal(error.status, 504);
      assert.equal(error.error.detail, 'The pose service is unreachable.');
      return true;
    });
  });
});

describe('the language the API is asked to answer in', () => {
  test('is the bare code, not the regional one the SPA runs in', () => {
    const i18n = TestBed.inject(I18n);

    i18n.setLang('fr-BE');
    assert.equal(i18n.langCode(), 'fr');
    i18n.setLang('nl-BE');
    assert.equal(i18n.langCode(), 'nl');
    i18n.setLang('en');
    assert.equal(i18n.langCode(), 'en');
  });
});
