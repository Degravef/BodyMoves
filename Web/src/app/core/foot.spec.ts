import assert from 'node:assert/strict';
import { Stickboy } from './stickboy';
import { JOINT_DEFS, JOINT_BY_NAME, GROUND_CONTACTS, childrenOf } from './joint-defs';
import { applyPosition, capturePosition, partBaseNames } from './positions';
import { BUILTIN } from './builtins.fixture';

const TOES = ['bigtoe', 'toe2', 'toe3', 'toe4', 'toe5'];
const sb = new Stickboy();
const P = (n) => sb.worldPosition(n).clone();
const reset = () => sb.setPose({});

test('every foot has a heel, a midfoot (arch) and five toes with the right joints, all under the ankle', () => {
  for (const s of ['L', 'R']) {
    const foot = JOINT_DEFS.filter((d) => d.region === `${s === 'L' ? 'Left' : 'Right'} foot`);
    assert.equal(foot.length, 21, 'nodes per foot: heel + midfoot + big toe (3) + 4 toes x 4');
    assert.equal(
      foot.filter((d) => d.kind === 'joint').length,
      15,
      'articulated: midfoot + big toe (MTP, IP) + 4 x (MTP, PIP, DIP)',
    );
    assert.equal(foot.filter((d) => d.kind === 'end').length, 6, 'heel + 5 toe tips');
    assert.equal(JOINT_BY_NAME.get(`heel_${s}`).parent, `ankle_${s}`);
    assert.equal(JOINT_BY_NAME.get(`midfoot_${s}`).parent, `ankle_${s}`);
    assert.deepEqual(childrenOf(`ankle_${s}`).sort(), [`heel_${s}`, `midfoot_${s}`].sort());
    for (const t of TOES) {
      assert.equal(
        JOINT_BY_NAME.get(`${t}_mtp_${s}`).parent,
        `midfoot_${s}`,
        `${t} hangs off the midfoot`,
      );
      const chain = t === 'bigtoe' ? ['mtp', 'ip', 'tip'] : ['mtp', 'pip', 'dip', 'tip'];
      chain
        .slice(1)
        .forEach((n, i) =>
          assert.equal(
            JOINT_BY_NAME.get(`${t}_${n}_${s}`).parent,
            `${t}_${chain[i]}_${s}`,
            `${t}_${n} follows ${t}_${chain[i]}`,
          ),
        );
      assert.equal(JOINT_BY_NAME.get(`${t}_${chain.at(-1)}_${s}`).kind, 'end');
    }
  }
  assert.equal(
    JOINT_BY_NAME.has('toe_L') || JOINT_BY_NAME.has('toe_tip_L'),
    false,
    'the single "ball of foot" joint is gone',
  );
});

test('the old ankle → heel / ball / toe-tip landmarks are replaced by a proper foot, but the ankle keeps its channels', () => {
  assert.deepEqual(
    JOINT_BY_NAME.get('ankle_L').dof.map((d) => d.channel),
    ['twist', 'flex', 'inv'],
  );
  assert.deepEqual(
    JOINT_BY_NAME.get('midfoot_L').dof.map((d) => d.channel),
    ['flex'],
  );
  assert.deepEqual(
    JOINT_BY_NAME.get('bigtoe_mtp_L').dof.map((d) => d.channel),
    ['flex', 'spread'],
  );
  assert.deepEqual(
    JOINT_BY_NAME.get('toe3_pip_L').dof.map((d) => d.channel),
    ['flex'],
  );
  assert.deepEqual(
    JOINT_BY_NAME.get('bigtoe_ip_L').dof.map((d) => d.channel),
    ['flex'],
  );
  assert.equal(JOINT_BY_NAME.has('bigtoe_pip_L'), false, 'the big toe has only MTP and IP');
});

test('rest pose: a flat, human-sized foot; toes ordered medial → lateral, big toe longest', () => {
  reset();
  for (const s of ['L', 'R']) {
    const out = s === 'L' ? 1 : -1; // lateral direction
    const heel = P(`heel_${s}`);
    for (const t of TOES) {
      for (const j of t === 'bigtoe' ? ['mtp', 'ip', 'tip'] : ['mtp', 'pip', 'dip', 'tip']) {
        const y = P(`${t}_${j}_${s}`).y;
        assert.ok(Math.abs(y) < 1e-9, `${t}_${j}_${s} should lie on the floor at rest, y = ${y}`);
      }
    }
    const xs = TOES.map((t) => P(`${t}_mtp_${s}`).x * out);
    assert.deepEqual(
      [...xs].sort((a, b) => a - b),
      xs,
      'toe bases run from the big toe (medial) to the little toe (lateral)',
    );
    assert.ok(
      P(`bigtoe_mtp_${s}`).x * out < P(`ankle_${s}`).x * out,
      'the big toe is on the medial side',
    );
    const lengths = TOES.map((t) => P(`${t}_tip_${s}`).z - heel.z);
    assert.ok(lengths[0] === Math.max(...lengths), 'the big toe reaches furthest');
    assert.ok(lengths[4] === Math.min(...lengths), 'the little toe is shortest');
    const footLen = Math.max(...lengths);
    assert.ok(
      footLen > 0.2 && footLen < 0.3,
      `foot length heel → longest toe ${(footLen * 100).toFixed(1)} cm`,
    );
    const spacing = xs.slice(1).map((x, i) => x - xs[i]);
    assert.ok(
      spacing.every((d) => d > 0.012 && d < 0.03),
      `toe spacing ${spacing.map((d) => (d * 1000).toFixed(0))} mm`,
    );
  }
});

test('the left and right foot are exact mirror images at rest and under any toe pose', () => {
  const names = JOINT_DEFS.filter((d) => d.region.endsWith('foot') && d.side === 'L').map(
    (d) => d.name,
  );
  const a = new Stickboy();
  const b = new Stickboy();
  const poseOf = (side) => ({
    joints: Object.fromEntries(
      JOINT_DEFS.filter((d) => d.region.endsWith('foot') && d.side === 'L' && d.dof.length).map(
        (d) => [
          d.name.replace('_L', `_${side}`),
          Object.fromEntries(
            d.dof.map((c, i) => [c.channel, c.min + (c.max - c.min) * (0.3 + 0.2 * i)]),
          ),
        ],
      ),
    ),
  });
  a.setPose(poseOf('L'));
  b.setPose(poseOf('R'));
  for (const n of names) {
    const l = a.worldPosition(n);
    const r = b.worldPosition(n.replace('_L', '_R'));
    assert.ok(
      Math.abs(l.x + r.x) < 1e-9 && Math.abs(l.y - r.y) < 1e-9 && Math.abs(l.z - r.z) < 1e-9,
      `${n} is not mirrored`,
    );
  }
});

test('toe channels move the toes the way the labels say', () => {
  reset();
  const rest = Object.fromEntries(TOES.map((t) => [t, P(`${t}_tip_L`)]));
  // curling the base joint of each toe lowers its tip; extending raises it (auto-ground off: it would re-lift the body)
  sb.autoGround = false;
  try {
    for (const t of TOES) {
      sb.setPose({ joints: { [`${t}_mtp_L`]: { flex: 30 } } });
      assert.ok(P(`${t}_tip_L`).y < rest[t].y - 0.015, `${t}: MTP flex + curls the toe DOWN`);
      sb.setPose({ joints: { [`${t}_mtp_L`]: { flex: -30 } } });
      assert.ok(P(`${t}_tip_L`).y > rest[t].y + 0.015, `${t}: MTP flex − lifts the toe UP`);
    }
    sb.setPose({ joints: { midfoot_L: { flex: 20 } } });
    assert.ok(P('toe3_tip_L').y < rest.toe3.y - 0.02, 'arch flex + sends the toes DOWN');
    // spread: big toe leans medially (-X on the left foot), little toe laterally (+X)
    sb.setPose({ joints: { bigtoe_mtp_L: { spread: 20 }, toe5_mtp_L: { spread: 20 } } });
    assert.ok(P('bigtoe_tip_L').x < rest.bigtoe.x - 0.01, 'big toe spreads medially');
    assert.ok(P('toe5_tip_L').x > rest.toe5.x + 0.005, 'little toe spreads laterally');
  } finally {
    sb.autoGround = true;
    reset();
  }
});

test('every foot node can ground the body, so a pointed foot on its toes or a raised heel stays on the floor', () => {
  const foot = JOINT_DEFS.filter((d) => d.region.endsWith('foot')).map((d) => d.name);
  assert.deepEqual(
    foot.filter((n) => !GROUND_CONTACTS.includes(n)),
    [],
  );
  assert.ok(GROUND_CONTACTS.includes('ankle_L') && GROUND_CONTACTS.includes('ankle_R'));
  // standing on the ball of the foot: heel lifted, nothing below the floor, a toe node is the lowest
  const s = new Stickboy();
  s.setPose({ joints: { ankle_L: { flex: 40 }, ankle_R: { flex: 40 } } });
  const ys = JOINT_DEFS.map((d) => s.worldPosition(d.name).y);
  assert.ok(Math.min(...ys) > -1e-9, 'no node below the floor');
  assert.ok(s.worldPosition('heel_L').y > 0.05, 'the heel is lifted');
  assert.ok(
    Math.min(...GROUND_CONTACTS.map((n) => s.worldPosition(n).y)) < 1e-9,
    'something still touches the floor',
  );
});

test('curling the toes past flat makes the toe tips the lowest point instead of sinking into the floor', () => {
  const s = new Stickboy();
  s.setPose({});
  const restPelvis = s.worldPosition('pelvis').y;
  s.setPose({ joints: Object.fromEntries(TOES.flatMap((t) => [[`${t}_mtp_L`, { flex: 40 }]])) });
  assert.ok(s.worldPosition('pelvis').y > restPelvis, 'the body rests on the curled toes');
  const lowest = Math.min(...JOINT_DEFS.map((d) => s.worldPosition(d.name).y));
  assert.ok(Math.abs(lowest) < 1e-9, 'and nothing is below the floor');
});

/* -------------------------------------------------- saved positions: the foot part */

test('foot positions: 15 joints, built-ins are valid, apply to either foot as a mirror image, and only touch the foot', () => {
  assert.equal(partBaseNames('foot').length, 15);
  assert.equal(partBaseNames('leg').length, 3, 'the leg part is hip, knee, ankle');
  assert.deepEqual(
    BUILTIN.foot.map((p) => p.id),
    ['builtin:foot:flat', 'builtin:foot:curled', 'builtin:foot:raised', 'builtin:foot:spread'],
  );
  const curled = BUILTIN.foot.find((p) => p.id.endsWith(':curled'));
  const x = new Stickboy();
  x.setPose({ joints: { knee_L: { flex: 40 }, ankle_R: { flex: 10 } } });
  const before = JSON.stringify(
    [...x.values].filter(([k]) => !k.includes('toe') && !k.startsWith('midfoot')),
  );
  assert.deepEqual(applyPosition(x, 'foot', 'L', curled), []);
  assert.equal(x.values.get('toe3_pip_L').flex, 50);
  assert.equal(x.values.get('toe3_pip_R').flex, 0, 'the right foot is untouched');
  assert.equal(
    JSON.stringify([...x.values].filter(([k]) => !k.includes('toe') && !k.startsWith('midfoot'))),
    before,
    'leg and body untouched',
  );
  applyPosition(x, 'foot', 'R', curled);
  assert.deepEqual(capturePosition(x, 'foot', 'L'), capturePosition(x, 'foot', 'R'));
  applyPosition(x, 'foot', 'both', BUILTIN.foot[0]); // flat foot resets both
  assert.deepEqual([capturePosition(x, 'foot', 'L'), capturePosition(x, 'foot', 'R')], [{}, {}]);
});

test('built-in foot positions do what their names say', () => {
  const run = (id) => {
    const s = new Stickboy();
    s.autoGround = false;
    s.setPose({});
    const rest = P2(s, 'toe3_tip_L');
    applyPosition(
      s,
      'foot',
      'L',
      BUILTIN.foot.find((p) => p.id === `builtin:foot:${id}`),
    );
    return { rest, now: P2(s, 'toe3_tip_L'), s };
  };
  const P2 = (s, n) => s.worldPosition(n).clone();
  assert.ok(run('curled').now.y < run('curled').rest.y - 0.02, 'curled: toes go down');
  assert.ok(run('raised').now.y > run('raised').rest.y + 0.02, 'raised: toes go up');
  const sp = run('spread');
  const gap = (s) => s.worldPosition('toe5_tip_L').distanceTo(s.worldPosition('bigtoe_tip_L'));
  const flat = new Stickboy();
  assert.ok(gap(sp.s) > gap(flat) + 0.01, 'spread: the toes fan apart');
});

/* ----------------------------------------------------------- joint list grouping */

test('each foot is grouped by toe, with heel and midfoot as plain rows', () => {
  const defs = JOINT_DEFS.filter((d) => d.region === 'Left foot');
  const plain = defs.filter((d) => !d.part).map((d) => d.name);
  assert.deepEqual(plain, ['heel_L', 'midfoot_L'], 'heel and midfoot belong to no toe group');
  const groups = [...new Set(defs.map((d) => d.part).filter(Boolean))];
  assert.deepEqual(groups, ['Big toe', '2nd toe', '3rd toe', '4th toe', 'Little toe']);
  assert.equal(defs.length, 21, 'the left foot has 21 nodes in the list');
});
