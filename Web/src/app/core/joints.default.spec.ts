import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CHANNELS, JOINT_DEFS, JOINT_BY_NAME } from './joint-defs';
import DEFAULTS from './joints.default.json';

/**
 * The joint table lives twice: `Api/joints.json` is what the app runs on, `joints.default.json`
 * is the copy bundled here so the Node suites have a skeleton and a cold start has one too. Two
 * files means they can drift, so this is the suite that says they have not.
 *
 * It also pins what the table is allowed to look like, because nothing downstream checks: the SPA
 * builds a figure out of whatever it is handed, and the API validates the SHAPE of a saved pose,
 * never its anatomy.
 */

const config: Record<string, Record<string, any>> = DEFAULTS;

/* ------------------------------------------------------------------ the two copies */

test('the bundled table is the one the API serves', () => {
  // Only reachable from a checkout — the Web container has /app and nothing above it.
  const api = ['../Api/joints.json', 'Api/joints.json']
    .map((p) => resolve(process.cwd(), p))
    .find(existsSync);
  if (!api) return;

  const served = JSON.parse(readFileSync(api, 'utf8')).Joints;
  assert.deepEqual(
    served,
    DEFAULTS,
    `${api} and joints.default.json have drifted apart — copy the "Joints" section of the first over the second`,
  );
});

/* ------------------------------------------------------------------ the table itself */

test('every joint declares flex, abd and twist, and nothing else', () => {
  for (const [name, joint] of Object.entries(config)) {
    const declared = Object.keys(joint).filter((k) => k !== 'order');
    assert.deepEqual(declared.sort(), [...CHANNELS].sort(), `${name}: channels`);
    for (const channel of CHANNELS) {
      const c = joint[channel];
      assert.ok(['x', 'y', 'z'].includes(c.axis), `${name}.${channel}.axis = ${c.axis}`);
      assert.ok([1, -1].includes(c.sign), `${name}.${channel}.sign = ${c.sign}`);
      assert.ok(c.min <= 0 && c.max >= 0, `${name}.${channel}: ${c.min}…${c.max} must contain 0`);
      assert.ok(typeof c.label === 'string' && c.label.length, `${name}.${channel}.label`);
    }
    // A locked channel still carries an axis and a sign, so opening it is a change to min and max
    // and nothing else — and the three must stay a permutation of x, y, z, or two of them would
    // turn about the same axis the moment one is opened.
    const axes = CHANNELS.map((c) => joint[c].axis);
    assert.deepEqual(
      new Set(axes).size,
      3,
      `${name}: axes ${axes.join(', ')} are not all different`,
    );
  }
});

test('an order, where given, lists the three channels once each', () => {
  for (const [name, joint] of Object.entries(config)) {
    if (!joint['order']) continue;
    assert.deepEqual([...joint['order']].sort(), [...CHANNELS].sort(), `${name}.order`);
  }
});

test('the table names every joint of the skeleton, and only those', () => {
  // Centre and left only: the right side is mirrored from it.
  const left = JOINT_DEFS.filter((d) => d.side !== 'R' && d.kind === 'joint').map((d) => d.name);
  assert.deepEqual(Object.keys(config).sort(), [...left].sort());
  for (const name of Object.keys(config))
    assert.ok(JOINT_BY_NAME.has(name), `${name} is not a joint`);
});

/* ------------------------------------------------------------------ what it produces */

test('a channel with min = max = 0 is not a degree of freedom at all', () => {
  for (const [name, joint] of Object.entries(config)) {
    const locked = CHANNELS.filter((c) => joint[c].min === 0 && joint[c].max === 0);
    const def = JOINT_BY_NAME.get(name)!;
    for (const channel of locked)
      assert.ok(
        !def.dof.some((d) => d.channel === channel),
        `${name}.${channel} is locked in the table but still a slider`,
      );
    assert.equal(def.dof.length, CHANNELS.length - locked.length, `${name}: channel count`);
  }
});

test('the knee bends and does nothing else', () => {
  for (const s of ['L', 'R'])
    assert.deepEqual(
      JOINT_BY_NAME.get(`knee_${s}`)!.dof.map((d) => d.channel),
      ['flex'],
    );
});

test('mirroring flips the y and z channels and leaves x alone', () => {
  for (const def of JOINT_DEFS.filter((d) => d.side === 'L' && d.kind === 'joint')) {
    const right = JOINT_BY_NAME.get(def.name.replace(/_L$/, '_R'))!;
    assert.deepEqual(
      right.dof.map((d) => d.channel),
      def.dof.map((d) => d.channel),
      `${def.name}: both sides have the same channels in the same order`,
    );
    for (const [i, d] of def.dof.entries())
      assert.equal(
        right.dof[i].sign,
        d.axis === 'x' ? d.sign : -d.sign,
        `${right.name}.${d.channel} (${d.axis}-axis) sign`,
      );
  }
});
