const assert = require('node:assert/strict');
const test = require('node:test');
const { build, buildSpine, normalizeView, fit, zoomAt } = require('../roadmap-layout.js');

const goals = (count, tasksPerGoal) => Array.from({ length: count }, (_, goalIndex) => ({
  id: `g${goalIndex}`,
  tasks: Array.from({ length: typeof tasksPerGoal === 'function' ? tasksPerGoal(goalIndex) : tasksPerGoal }, (_, taskIndex) => ({ id: `g${goalIndex}-t${taskIndex}` })),
}));
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test('radial default positions do not overlap, including full branches and unequal branch sizes', () => {
  for (const input of [[], goals(1, 1), goals(1, 24), goals(2, 24), goals(4, 24), goals(12, 24), goals(12, index => index % 3 ? 1 : 24)]) {
    const result = build(input);
    for (let index = 0; index < result.nodes.length; index++) {
      const a = result.nodes[index];
      assert.ok([a.x, a.y, a.w, a.h].every(Number.isFinite));
      for (const b of result.nodes.slice(index + 1)) {
        const overlap = Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
        assert.equal(overlap, false, `${input.length} goals: ${a.id} overlaps ${b.id}`);
      }
    }
    assert.deepEqual(build(input), result, 'layout should be deterministic');
    assert.equal(result.nodes[0].x, 0);
    assert.equal(result.nodes[0].y, 0);
  }
});

test('edges preserve independent goals and task ownership; collapse leaves other branches fixed', () => {
  const input = goals(4, 6);
  const full = build(input);
  const collapsed = build(input, {}, ['goal:g1']);
  assert.equal(full.nodes.length, 29);
  assert.equal(full.edges.length, 28);
  for (const node of full.nodes.slice(1)) {
    const incoming = full.edges.filter(edge => edge.to === node.id);
    assert.deepEqual(incoming, [{ from: node.kind === 'goal' ? 'self' : `goal:${node.goalId}`, to: node.id }]);
  }
  assert.equal(collapsed.nodes.length, full.nodes.length - 6);
  assert.equal(collapsed.edges.length, full.edges.length - 6);
  assert.ok(!collapsed.nodes.some(node => node.kind === 'task' && node.goalId === 'g1'));
  for (const node of collapsed.nodes) assert.deepEqual(node, full.nodes.find(other => other.id === node.id));
  assert.deepEqual(build(input, {}, ['g1']), collapsed);
});

test('manual positions survive rebuild and all visible node rectangles stay inside bounds', () => {
  const input = goals(2, 2);
  const positions = { self: { x: -1000, y: 500 }, 'goal:g1': { x: 700, y: 1500 }, 'task:g0-t0': { x: -2000, y: -900 } };
  const result = build(input, positions);
  for (const node of result.nodes) {
    if (positions[node.id]) {
      assert.equal(node.x, positions[node.id].x);
      assert.equal(node.y, positions[node.id].y);
    }
    assert.ok(node.x - node.w / 2 >= result.bounds.minX);
    assert.ok(node.y - node.h / 2 >= result.bounds.minY);
    assert.ok(node.x + node.w / 2 <= result.bounds.maxX);
    assert.ok(node.y + node.h / 2 <= result.bounds.maxY);
  }
});

test('stored view migration prunes removed IDs and malformed data, retaining collapsed task positions', () => {
  const valid = ['self', 'goal:g1', 'task:t1'];
  const raw = {
    positions: { self: { x: 1e7, y: -1e7 }, 'goal:g1': { x: 22, y: 44 }, 'task:t1': { x: 8, y: 9 }, removed: { x: 1, y: 2 } },
    collapsed: ['goal:g1', 'goal:g1', 'task:t1', 'goal:removed', {}, null],
    camera: { x: 1e8, y: -1e8, scale: 90 },
  };
  const before = structuredClone(raw);
  const normalized = normalizeView(raw, valid);
  assert.deepEqual(normalized, {
    positions: { self: { x: 100000, y: -100000 }, 'goal:g1': { x: 22, y: 44 }, 'task:t1': { x: 8, y: 9 } },
    collapsed: ['goal:g1'], camera: { x: 100000, y: -100000, scale: 2 },
  });
  assert.deepEqual(raw, before);
  assert.deepEqual(normalizeView(JSON.parse(JSON.stringify(normalized)), new Set(valid)), normalized);
  assert.deepEqual(normalizeView({ positions: { self: { x: '4', y: 5 }, 'goal:g1': { x: Infinity, y: 0 } }, camera: { x: 0, y: NaN, scale: 1 } }, valid), { positions: {}, collapsed: [], camera: null });
  for (const raw of [undefined, null, [], 4, 'old view']) assert.deepEqual(normalizeView(raw, valid), { positions: {}, collapsed: [], camera: null });
  assert.equal(normalizeView({ camera: { x: 0, y: 0, scale: 0.01 } }, valid).camera.scale, 0.03);
  assert.equal(normalizeView({ camera: { x: 0, y: 0, scale: -2 } }, valid).camera, null);
});

test('fit centers the entire layout with padding when its size is within zoom limits', () => {
  const { bounds } = build(goals(4, 3));
  const width = 1400, height = 1000, padding = 80;
  const camera = fit(bounds, width, height, padding);
  near((bounds.minX + bounds.maxX) / 2 * camera.scale + camera.x, width / 2);
  near((bounds.minY + bounds.maxY) / 2 * camera.scale + camera.y, height / 2);
  assert.ok(bounds.minX * camera.scale + camera.x >= padding - 1e-8);
  assert.ok(bounds.maxX * camera.scale + camera.x <= width - padding + 1e-8);
  assert.ok(bounds.minY * camera.scale + camera.y >= padding - 1e-8);
  assert.ok(bounds.maxY * camera.scale + camera.y <= height - padding + 1e-8);
  for (const args of [[null, 0, 0], [{ minX: NaN, maxX: 0 }, -1, Infinity], [{ minX: 1, maxX: 1, minY: 2, maxY: 2 }, 1, 1, 100]]) {
    const result = fit(...args);
    assert.ok(Object.values(result).every(Number.isFinite));
    assert.ok(result.scale >= 0.03 && result.scale <= 2);
  }
});

test('zoom keeps the world point under the cursor anchored, including clamped zoom limits', () => {
  const camera = { x: 150, y: -45, scale: 0.8 };
  const point = { x: 450, y: 200 };
  const world = { x: (point.x - camera.x) / camera.scale, y: (point.y - camera.y) / camera.scale };
  for (const factor of [1.5, 0.5, 100, 0.00001]) {
    const result = zoomAt(camera, point, factor);
    near(world.x * result.scale + result.x, point.x);
    near(world.y * result.scale + result.y, point.y);
    assert.ok(result.scale >= 0.03 && result.scale <= 2);
  }
  for (const factor of [0, -1, '2', NaN, Infinity]) assert.deepEqual(zoomAt(camera, point, factor), camera);
  assert.deepEqual(zoomAt(camera, { x: NaN, y: 0 }, 2), camera);
  assert.deepEqual(zoomAt(null, point, 1), { x: 0, y: 0, scale: 1 });
});

test('malformed layout input cannot create duplicate nodes or dangling edges', () => {
  const result = build([null, { id: 'g', tasks: [null, { id: 't' }, { id: 't' }] }, { id: 'g', tasks: [{ id: 'ignored' }] }, { id: 'g2', tasks: [{ id: 't' }, { id: 't2' }] }]);
  const ids = result.nodes.map(node => node.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, ['self', 'goal:g', 'task:t', 'goal:g2', 'task:t2']);
  assert.ok(result.edges.every(edge => ids.includes(edge.from) && ids.includes(edge.to)));
  assert.equal(build(null).nodes.length, 1);
});

test('a full roadmap fits mobile viewports and a starter branch stays readable on desktop', () => {
  const full = build(goals(12, 24));
  for (const width of [320, 390, 768]) {
    const height = 640, camera = fit(full.bounds, width, height, 110);
    assert.ok(full.bounds.minX * camera.scale + camera.x >= 0);
    assert.ok(full.bounds.maxX * camera.scale + camera.x <= width);
    assert.ok(full.bounds.minY * camera.scale + camera.y >= 0);
    assert.ok(full.bounds.maxY * camera.scale + camera.y <= height);
    assert.deepEqual(normalizeView({ camera }, full.nodes.map(node => node.id)).camera, camera);
  }
  const starter = build(goals(1, 4));
  assert.ok(starter.bounds.maxY - starter.bounds.minY < 400, 'four tasks should form a compact fan');
  assert.ok(fit(starter.bounds, 1100, 700, 110).scale >= 1, 'first goal text should fit at normal size');
});

test('goal spine forms one ordered route and tasks branch from interior points between consecutive stages', () => {
  for (const orientation of ['horizontal', 'vertical']) {
    const result = buildSpine(goals(3, 3), { orientation });
    const mainIds = ['self', 'goal:g0', 'goal:g1', 'goal:g2', 'direction:current'];
    const spine = result.edges.filter(edge => edge.kind === 'spine');
    assert.equal(result.orientation, orientation);
    assert.deepEqual(spine.map(({ from, to }) => ({ from, to })), mainIds.slice(1).map((id, index) => ({ from: mainIds[index], to: id })));
    assert.equal(spine.at(-1).tentative, true);
    assert.equal(spine.at(-1).dashed, true);
    assert.ok(spine.slice(0, -1).every(edge => !edge.dashed));
    assert.equal(result.nodes.filter(node => node.kind === 'direction').length, 1);
    const terminal = result.nodes.find(node => node.id === 'direction:current');
    assert.equal(terminal.key, 'data');
    assert.equal(terminal.w, terminal.h);
    const branches = result.edges.filter(edge => edge.kind === 'branch');
    assert.equal(branches.length, 9);
    for (const edge of branches) {
      const task = result.nodes.find(node => node.id === edge.to);
      const stage = Number(task.goalId.slice(1));
      assert.equal(edge.from, `goal:${task.goalId}`);
      assert.equal(edge.junction.from, edge.from);
      assert.equal(edge.junction.to, mainIds[stage + 2]);
      assert.ok(edge.junction.t > 0 && edge.junction.t < 1);
      const a = result.nodes.find(node => node.id === edge.junction.from);
      const b = result.nodes.find(node => node.id === edge.junction.to);
      const axis = orientation === 'vertical' ? 'y' : 'x';
      const extent = orientation === 'vertical' ? 'h' : 'w';
      const junction = a[axis] + (b[axis] - a[axis]) * edge.junction.t;
      assert.ok(junction > a[axis] + a[extent] / 2 && junction < b[axis] - b[extent] / 2, 'branch origins must be visible between milestone edges');
      assert.ok(task[axis] > a[axis] && task[axis] < b[axis]);
      if (orientation === 'vertical') near(task[axis], junction);
    }
    assert.ok(!result.nodes.some(node => node.kind === 'junction'), 'junctions are positions on edges, not extra milestones');
  }
  const horizontal = buildSpine(goals(3, 3));
  const firstBranch = horizontal.edges.find(edge => edge.kind === 'branch');
  near(firstBranch.junction.t, 0.3);
  near(horizontal.nodes.find(node => node.id === firstBranch.to).x, 240 + 400 * 0.22);
});

test('spine rectangles never overlap in either orientation, including the previous direction and crowded stages', () => {
  for (const orientation of ['horizontal', 'vertical']) {
    for (const directionChanged of [false, true]) {
      for (const input of [[], goals(1, 1), goals(3, 2), goals(3, 3), goals(3, 24), goals(4, index => index + 1)]) {
        const result = buildSpine(input, { orientation, directionChanged });
        for (let index = 0; index < result.nodes.length; index++) {
          const a = result.nodes[index];
          for (const b of result.nodes.slice(index + 1)) {
            const overlaps = Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
            assert.equal(overlaps, false, `${orientation}, changed=${directionChanged}: ${a.id} overlaps ${b.id}`);
          }
          assert.ok(a.x - a.w / 2 >= result.bounds.minX && a.x + a.w / 2 <= result.bounds.maxX);
          assert.ok(a.y - a.h / 2 >= result.bounds.minY && a.y + a.h / 2 <= result.bounds.maxY);
        }
        const current = result.nodes.find(node => node.id === 'direction:current');
        assert.equal(current.key, directionChanged ? 'model' : 'data');
        const previous = result.nodes.find(node => node.id === 'direction:previous');
        assert.equal(Boolean(previous), directionChanged);
        if (previous) {
          assert.equal(previous.previous, true);
          assert.equal(previous.key, 'data');
          assert.ok(result.edges.some(edge => edge.kind === 'history' && edge.from === current.id && edge.to === previous.id));
        }
      }
    }
  }
  for (const directionChanged of [false, true]) {
    const { bounds } = buildSpine(goals(3, 3), { orientation: 'vertical', directionChanged });
    assert.ok(bounds.minX >= -220 && bounds.maxX <= 220, 'mobile spine stays in its 440px wide corridor');
  }
});

test('spine collapse preserves stage positions and valid manual positions while junctions retain live anchors', () => {
  const input = goals(3, 3), full = buildSpine(input);
  const collapsed = buildSpine(input, { collapsed: ['goal:g1'] });
  assert.equal(collapsed.nodes.length, full.nodes.length - 3);
  for (const node of collapsed.nodes) assert.deepEqual(node, full.nodes.find(other => other.id === node.id));
  assert.ok(!collapsed.edges.some(edge => edge.kind === 'branch' && edge.from === 'goal:g1'));
  const positions = { self: { x: -500, y: 60 }, 'goal:g0': { x: 300, y: 30 }, 'task:g0-t0': { x: 350, y: -200 }, 'goal:g2': { x: NaN, y: 0 } };
  const moved = buildSpine(input, { positions });
  for (const id of ['self', 'goal:g0', 'task:g0-t0']) {
    const node = moved.nodes.find(node => node.id === id);
    assert.equal(node.x, positions[id].x);
    assert.equal(node.y, positions[id].y);
  }
  assert.deepEqual(moved.nodes.find(node => node.id === 'goal:g2'), full.nodes.find(node => node.id === 'goal:g2'));
  assert.deepEqual(moved.edges, full.edges, 'renderer resolves unchanged anchor IDs against the moved nodes');
  assert.deepEqual(buildSpine(input, { directionChanged: 'true' }), full);
  assert.equal(buildSpine(null, null).nodes.length, 2);
});
