const assert = require('node:assert/strict');
const test = require('node:test');
const { normalize, progress, majorInterests } = require('../progress-model.js');

const validIds = ['math', 'human', 'making', 'game', 'bio', 'data', 'art'];

test('malformed stored values normalize to a usable empty profile', () => {
  for (const raw of [null, undefined, 42, 'corrupt', [], true]) {
    const state = normalize(raw, validIds);
    assert.equal(state.onboarded, false);
    assert.deepEqual(state.profile, { name: '', major: '', question: '', interests: [] });
    assert.deepEqual(state.visited, []);
    assert.deepEqual(state.notes, {});
    assert.equal(state.selected, 'math');
    assert.equal(state.origin, 'math');
    assert.deepEqual(state.trail, []);
    assert.equal(progress(state, [], validIds).xp, 0);
  }
});

test('first-time, explicitly created, and migrated profiles retain onboarding state', () => {
  assert.equal(normalize({}, validIds).onboarded, false);
  assert.equal(normalize({ profile: { name: '', interests: ['math'] } }, validIds).onboarded, false);

  const created = normalize({ onboarded: true, profile: { name: '', interests: ['math'] } }, validIds);
  assert.equal(created.onboarded, true);
  assert.equal(normalize(JSON.parse(JSON.stringify(created)), validIds).onboarded, true);

  const migrated = normalize({ profile: { name: '현준' } }, validIds);
  assert.equal(migrated.onboarded, true);
  assert.equal(migrated.profile.name, '현준');
  assert.equal(normalize({ onboarded: false, profile: { name: '탐색자' } }, validIds).onboarded, true);
});

test('truthy malformed onboarding fields and invalid names cannot skip onboarding', () => {
  for (const onboarded of [1, 'true', 'false', [], {}, 'yes']) {
    assert.equal(normalize({ onboarded }, validIds).onboarded, false);
  }
  for (const name of ['', '  \n\t ', 1, true, [], {}, null]) {
    assert.equal(normalize({ onboarded: 'true', profile: { name } }, validIds).onboarded, false);
  }
  assert.equal(normalize({ onboarded: true, profile: { name: {} } }, validIds).onboarded, true);
});

test('normalization rejects malformed nested records and stale graph IDs', () => {
  const state = normalize({
    profile: { name: { text: 'invalid' }, question: 123, interests: ['game', 'game', 'removed', null, 'human'] },
    visited: ['math', 'math', 'removed', 'bio', 3, {}],
    notes: { math: 'A useful observation', human: 7, making: '   ', removed: 'Old content' },
    selected: 'removed', origin: {}, trail: ['math', 'removed', 'bio'],
  }, validIds);
  assert.deepEqual(state.profile, { name: '', major: '', question: '', interests: ['game', 'human'] });
  assert.deepEqual(state.visited, ['math', 'bio']);
  assert.deepEqual(state.notes, { math: 'A useful observation' });
  assert.deepEqual(state.trail, ['math', 'bio']);
  assert.equal(state.selected, 'math');
  assert.equal(state.origin, 'math');
  assert.equal(progress(state, ['removed'], validIds).xp, 35);

  const malformed = normalize({ profile: [], visited: {}, notes: [], trail: 'math' }, validIds);
  assert.equal(progress(malformed, [], validIds).xp, 0);
});

test('normalization applies length limits without mutating stored input', () => {
  const raw = {
    profile: { name: '가'.repeat(30), question: '질'.repeat(700), interests: [...validIds] },
    visited: ['math', 'math'], notes: { game: '느'.repeat(900) },
    selected: 'game', origin: 'human',
    trail: ['math', 'human', 'making', 'game', 'bio', 'data', 'art'],
  };
  const before = structuredClone(raw);
  const state = normalize(raw, validIds);
  assert.equal(state.profile.name.length, 24);
  assert.equal(state.profile.question.length, 600);
  assert.equal(state.profile.interests.length, 5);
  assert.equal(state.notes.game.length, 800);
  assert.deepEqual(state.trail, ['making', 'game', 'bio', 'data', 'art']);
  assert.equal(state.selected, 'game');
  assert.equal(state.origin, 'human');
  assert.deepEqual(raw, before);
});

test('revisiting and repeated completion IDs cannot farm XP', () => {
  const state = normalize({ visited: ['math', 'game'], notes: { math: 'I want to try this.' } }, validIds);
  state.visited.push('game', 'math', 'removed');
  const once = progress(state, ['game'], validIds);
  const repeated = progress(state, ['game', 'game', 'removed'], validIds);
  assert.deepEqual(repeated, once);
  assert.deepEqual(once, {
    explored: 2, activities: 1, reflections: 1, xp: 65,
    level: 1, withinLevel: 65, nextLevel: 35,
  });
  assert.deepEqual(progress(state, new Set(['game']), validIds), once);
});

test('editing a note gives no extra XP; deleting and undoing reverse their contributions', () => {
  const state = normalize({ visited: ['math', 'game'], notes: { game: 'First reflection' } }, validIds);
  const initial = progress(state, ['game'], validIds);
  state.notes.game = 'A more thoughtful reflection';
  assert.equal(progress(state, ['game'], validIds).xp, initial.xp);
  delete state.notes.game;
  assert.equal(progress(state, ['game'], validIds).xp, initial.xp - 15);
  assert.equal(progress(state, [], validIds).xp, initial.xp - 45);
  assert.equal(progress(state, ['game'], validIds).xp, initial.xp - 15);
  state.notes.game = 'Restored reflection';
  assert.equal(progress(state, ['game'], validIds).xp, initial.xp);
});

test('level progress remains consistent at exact thresholds and after reload', () => {
  const state = normalize({ visited: ['math'], notes: {} }, validIds);
  const completed = ['math', 'game', 'bio'];
  const result = progress(state, completed, validIds);
  assert.equal(result.xp, 100);
  assert.equal(result.level, 2);
  assert.equal(result.withinLevel, 0);
  assert.equal(result.nextLevel, 100);
  const reloaded = normalize(JSON.parse(JSON.stringify(state)), validIds);
  assert.deepEqual(progress(reloaded, completed, validIds), result);
  const undone = progress(reloaded, completed.slice(0, 2), validIds);
  assert.equal(undone.xp, 70);
  assert.equal(undone.level, 1);
  assert.equal(undone.nextLevel, 30);
});

test('major persists through profile creation and migration without overriding chosen interests', () => {
  const oldProfile = normalize({ profile: { name: '현준', interests: ['human'] } }, validIds);
  assert.equal(oldProfile.profile.major, '');
  assert.equal(oldProfile.onboarded, true);

  const created = normalize({ onboarded: true, profile: { name: '현준', major: '  컴퓨터공학과  ', interests: ['human'] } }, validIds);
  assert.equal(created.profile.major, '컴퓨터공학과');
  assert.deepEqual(created.profile.interests, ['human']);
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(created)), validIds), created);
  assert.equal(normalize({ profile: { major: '학'.repeat(100) } }, validIds).profile.major.length, 80);
  for (const major of [null, 1, true, [], {}]) {
    const state = normalize({ profile: { major } }, validIds);
    assert.equal(state.profile.major, '');
    assert.equal(state.onboarded, false);
  }
});

test('major starting points recognize Korean and English names and remain valid graph IDs', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve('../data.js'), 'utf8'), context);
  const graphIds = new Set(context.window.GYEOL_DATA.nodes.map(node => node.id));
  const cases = [
    ['컴퓨터공학과', ['making', 'math', 'human']],
    ['Computer Science', ['making', 'math', 'human']],
    ['  ＣＳ  ', ['making', 'math', 'human']],
    ['인공지능학부', ['making', 'math', 'human']],
    ['수학과', ['math', 'question']],
    ['Statistics', ['math', 'question']],
    ['생명과학과', ['bio', 'question']],
    ['Biochemistry', ['bio', 'question']],
    ['간호학과', ['bio', 'human', 'question']],
    ['Medicine', ['bio', 'human', 'question']],
    ['환경공학과', ['climate', 'bio', 'question']],
    ['Business Administration', ['human', 'math', 'question']],
    ['기계공학과', ['making', 'math', 'question']],
    ['Electrical Engineering', ['making', 'math', 'question']],
    ['Physics', ['math', 'question', 'making']],
    ['국어국문학과', ['story', 'human', 'question']],
    ['심리학과', ['human', 'question', 'story']],
    ['음악대학', ['music', 'making', 'question']],
    ['시각디자인과', ['making', 'human', 'story']],
    ['교육학과', ['human', 'question', 'story']],
    ['미정', ['question', 'making']],
  ];
  for (const [major, expected] of cases) {
    const result = majorInterests(major);
    assert.deepEqual(result, expected, major);
    assert.equal(new Set(result).size, result.length, major);
    assert.ok(result.length > 0 && result.length <= 3, major);
    assert.ok(result.every(id => graphIds.has(id)), major);
  }
  for (const malformed of [null, undefined, false, 9, [], {}]) {
    assert.deepEqual(majorInterests(malformed), ['question', 'making']);
  }
  const mutated = majorInterests('수학');
  mutated.push('removed');
  assert.deepEqual(majorInterests('수학'), ['math', 'question']);
});
