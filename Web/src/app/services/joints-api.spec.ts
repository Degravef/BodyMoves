import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import assert from 'node:assert/strict';
import { JOINT_BY_NAME, configureJoints } from '../core/joint-defs';
import DEFAULTS from '../core/joints.default.json';
import { JointsApi } from './joints-api';

/** Whatever a test did to the skeleton, the next suite gets the bundled table back. */
const restore = () => configureJoints(DEFAULTS as never);

const limits = (joint: string, channel: string) =>
  JOINT_BY_NAME.get(joint)!.dof.find((d) => d.channel === channel);

/** The bundled table with one joint replaced. */
const tableWith = (joint: string, entry: unknown) => ({ ...DEFAULTS, [joint]: entry });

describe('the joint table, through the API', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    restore();
  });

  /** Inject the service, let it fire its GET, and answer it. */
  async function load(answer: unknown) {
    const loading = TestBed.inject(JointsApi).load();
    const request = TestBed.inject(HttpTestingController).expectOne('/api/joints');
    if (answer instanceof Error) request.error(new ProgressEvent('error'), { status: 502 });
    else request.flush(answer);
    await loading;
  }

  it('applies what the API answers, so a configured limit is the one the app clamps to', async () => {
    assert.equal(limits('knee_L', 'flex')!.max, 150);
    await load(
      tableWith('knee_L', {
        ...DEFAULTS['knee_L'],
        flex: { ...DEFAULTS['knee_L'].flex, max: 120 },
      }),
    );
    assert.equal(limits('knee_L', 'flex')!.max, 120);
    // …and on the side nobody configured, because the right is mirrored from the left.
    assert.equal(limits('knee_R', 'flex')!.max, 120);
  });

  it('opening a locked channel takes min and max, because the axis is already configured', async () => {
    assert.equal(limits('knee_L', 'twist'), undefined);
    await load(
      tableWith('knee_L', {
        ...DEFAULTS['knee_L'],
        twist: { ...DEFAULTS['knee_L'].twist, min: -15, max: 15 },
      }),
    );
    const twist = limits('knee_L', 'twist');
    assert.deepEqual([twist!.min, twist!.max, twist!.axis], [-15, 15, 'y']);
    // y is not mirror-invariant: the right knee turns the other way for the same value.
    assert.equal(limits('knee_R', 'twist')!.sign, -twist!.sign);
  });

  it('a channel configured to 0…0 leaves the joint with nothing to touch', async () => {
    assert.ok(limits('elbow_L', 'twist'));
    await load(
      tableWith('elbow_L', {
        ...DEFAULTS['elbow_L'],
        twist: { ...DEFAULTS['elbow_L'].twist, min: 0, max: 0 },
      }),
    );
    assert.equal(limits('elbow_L', 'twist'), undefined);
    assert.deepEqual(
      JOINT_BY_NAME.get('elbow_L')!.dof.map((d) => d.channel),
      ['flex'],
    );
  });

  it('keeps the bundled table when the API cannot be reached', async () => {
    await load(new Error('unreachable'));
    assert.equal(limits('knee_L', 'flex')!.max, 150);
  });

  it('keeps it too when the answer has no pelvis — a table without a root is not a skeleton', async () => {
    await load({ knee_L: DEFAULTS['knee_L'] });
    assert.equal(limits('knee_L', 'flex')!.max, 150);
    assert.ok(JOINT_BY_NAME.get('pelvis')!.dof.length);
  });
});
