const assert = require('node:assert/strict');
const test = require('node:test');
const model = require('../roadmap-model.js');

function memoryStorage(initial = {}) {
  const items = new Map(Object.entries(initial));
  return { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)) };
}

test('malformed persisted values normalize without phantom goals or completion', () => {
  for (const raw of [null, undefined, [], 'bad', 1, true]) {
    assert.deepEqual(model.normalize(raw), { version: 1, currentSelf: '', goals: [] });
  }
  const state = model.normalize({ currentSelf: {}, goals: [null, {}, { title: '   ' }, {
    id: {}, title: 'A goal', completed: 'true', tasks: [null, {}, { title: 'Task', type: 'unknown', completed: 1 }],
  }] });
  assert.equal(state.goals.length, 1);
  assert.equal(state.goals[0].completed, false);
  assert.equal(state.goals[0].tasks[0].type, 'custom');
  assert.equal(state.goals[0].tasks[0].completed, false);
  assert.deepEqual(model.normalize(state), state);
});

test('duplicate and unsafe IDs are repaired without losing valid goals and tasks', () => {
  const raw = { goals: [
    { id: 'same', title: 'First', tasks: [{ id: 'same', title: 'Task A' }, { id: 'task-1-1', title: 'Task B' }] },
    { id: 'same', title: 'Second', tasks: [{ id: 'bad"id', title: 'Task C' }] },
  ] };
  const before = structuredClone(raw), state = model.normalize(raw);
  const ids = state.goals.flatMap(goal => [goal.id, ...goal.tasks.map(task => task.id)]);
  assert.equal(ids.length, 5);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every(id => /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(id)));
  assert.deepEqual(model.normalize(state), state);
  assert.deepEqual(raw, before);
});

test('safe links accept absolute HTTP(S), reject executable schemes and userinfo', () => {
  assert.equal(model.safeUrl(' https://example.org/lab?q=test#people '), 'https://example.org/lab?q=test#people');
  assert.equal(model.safeUrl('http://example.org'), 'http://example.org/');
  for (const value of ['javascript:alert(1)', 'data:text/html,hello', 'file:///etc/passwd', '//example.org', '/lab',
    'https://user:password@example.org', 'https://example.org/\npage', {}, 'https://']) {
    assert.equal(model.safeUrl(value), '');
  }
  const state = model.normalize({ goals: [{ title: 'Test', tasks: [{ title: 'Lab', url: 'javascript:alert(1)' }] }] });
  assert.equal(state.goals[0].tasks[0].url, '');
});

test('completion is explicit, gated by tasks, and reversed when a task becomes pending', () => {
  const storage = memoryStorage(), store = model.createStore({ storage });
  const goalId = store.addGoal({ title: 'Prepare a research project' }).goalId;
  const taskId = store.addTask(goalId, { title: 'Read requirements', type: 'requirement' }).taskId;
  const blocked = store.toggleGoal(goalId);
  assert.equal(blocked.ok, false);
  assert.equal(store.state().goals[0].completed, false);
  store.toggleTask(goalId, taskId);
  assert.equal(store.state().goals[0].completed, false);
  assert.equal(store.summary().readyGoals, 1);
  assert.equal(store.toggleGoal(goalId).ok, true);
  assert.equal(store.summary().completedGoals, 1);
  store.toggleTask(goalId, taskId);
  assert.equal(store.summary().completedGoals, 0);
  assert.equal(store.summary().completedTasks, 0);
  const reloaded = model.createStore({ storage });
  assert.deepEqual(reloaded.state(), store.state());
  assert.deepEqual(reloaded.summary(), store.summary());
});

test('persisted contradictory completion cannot survive normalization', () => {
  const state = model.normalize({ goals: [
    { title: 'Pending', completed: true, tasks: [{ title: 'Todo', completed: false }] },
    { title: 'Ready', completed: false, tasks: [{ title: 'Done', completed: true }] },
    { title: 'Complete', completed: true, tasks: [{ title: 'Done', completed: true }] },
    { title: 'Empty goal', completed: true, tasks: [] },
  ] });
  assert.deepEqual(state.goals.map(goal => goal.completed), [false, false, true, true]);
  assert.deepEqual(model.summary(state), { goalCount: 4, completedGoals: 2, taskCount: 3, completedTasks: 2, readyGoals: 1, percent: 67 });
});

test('invalid task updates are atomic and unsafe links do not enter saved state', () => {
  const store = model.createStore({ storage: memoryStorage() });
  const goalId = store.addGoal({ title: 'A goal' }).goalId;
  const taskId = store.addTask(goalId, { title: 'A lab', type: 'lab', url: 'https://example.org' }).taskId;
  const before = store.state();
  assert.equal(store.updateTask(goalId, taskId, { title: 'Changed', url: 'javascript:alert(1)' }).ok, false);
  assert.deepEqual(store.state(), before);
  assert.equal(store.updateGoal(goalId, { title: 'Changed', completed: true }).ok, false);
  assert.deepEqual(store.state(), before);
  const snapshot = store.state();
  snapshot.goals[0].tasks[0].title = 'External mutation';
  assert.deepEqual(store.state(), before);
});

test('read corruption and storage failures preserve usable in-memory state without success claims', () => {
  const corruptStorage = memoryStorage({ 'ginome-roadmap-v1': '{invalid' });
  const recovered = model.createStore({ storage: corruptStorage });
  assert.equal(recovered.storageStatus(), 'invalid');
  assert.deepEqual(recovered.state().goals, []);
  assert.equal(recovered.addGoal({ title: 'New goal' }).persisted, true);
  assert.equal(recovered.storageStatus(), 'available');
  const failingStorage = { getItem: () => null, setItem: () => { throw new Error('Quota'); } };
  const temporary = model.createStore({ storage: failingStorage });
  const result = temporary.addGoal({ title: 'Unsaved goal' });
  assert.equal(result.ok, true);
  assert.equal(result.persisted, false);
  assert.equal(temporary.state().goals[0].title, 'Unsaved goal');
  assert.equal(temporary.storageStatus(), 'unavailable');
  const unreadable = model.createStore({ storage: { getItem() { throw new Error('Blocked'); }, setItem() {} } });
  assert.equal(unreadable.storageStatus(), 'unavailable');
  assert.equal(unreadable.addGoal({ title: 'Temporary goal' }).persisted, false);
});

test('limits bound stored content and CRUD cannot exceed goal or task counts', () => {
  const store = model.createStore({ storage: memoryStorage() });
  store.setCurrentSelf('나'.repeat(1000));
  assert.equal(store.state().currentSelf.length, model.limits.currentSelf);
  const goalId = store.addGoal({ title: '가'.repeat(200), notes: '나'.repeat(2000) }).goalId;
  assert.equal(store.state().goals[0].title.length, model.limits.title);
  assert.equal(store.state().goals[0].notes.length, model.limits.notes);
  for (let i = 0; i < model.limits.tasks; i++) assert.equal(store.addTask(goalId, { title: `Task ${i}` }).ok, true);
  assert.equal(store.addTask(goalId, { title: 'Over limit' }).ok, false);
  for (let i = 1; i < model.limits.goals; i++) store.addGoal({ title: `Goal ${i}` });
  assert.equal(store.addGoal({ title: 'Over limit' }).ok, false);
  const taskId = store.state().goals[0].tasks[0].id;
  store.deleteTask(goalId, taskId);
  assert.equal(store.addTask(goalId, { title: 'Available slot' }).ok, true);
  store.deleteGoal(goalId);
  assert.equal(store.addGoal({ title: 'Available goal slot' }).ok, true);
});
