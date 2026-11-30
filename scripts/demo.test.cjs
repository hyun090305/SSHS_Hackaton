const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { normalize: normalizeRoadmap } = require('../roadmap-model.js');

function harness() {
  const listeners = new Map(), elements = new Map(), emitted = [], writes = [];
  const legacy = JSON.stringify({ onboarded: true, profile: { name: '기존 사용자', major: '생명과학', interests: ['bio'] }, visited: ['bio'], notes: { bio: '기존 기록' } });
  function element() {
    return {
      innerHTML: '', hidden: false, children: [], className: '',
      classList: { add() {}, remove() {} },
      addEventListener() {}, setAttribute() {}, focus() {},
      appendChild(child) { this.children.push(child); },
      querySelector(selector) { return this.children.find(child => `.${child.className}` === selector) || null; },
    };
  }
  for (const id of ['profile-view', 'map-view', 'saved-view', 'profile-form', 'close-profile', 'cancel-profile']) elements.set(`#${id}`, element());
  const document = {
    body: element(),
    addEventListener(type, callback) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(callback); },
    dispatchEvent(event) {
      if (event.type.startsWith('ginome:')) emitted.push(JSON.parse(JSON.stringify({ type: event.type, detail: event.detail })));
      for (const listener of listeners.get(event.type) || []) listener(event);
      return true;
    },
    querySelector(selector) { return elements.get(selector) || null; },
    querySelectorAll() { return []; },
    createElement: element,
  };
  const context = vm.createContext({
    window: {}, document,
    CustomEvent: class { constructor(type, options = {}) { this.type = type; this.detail = options.detail; } },
    localStorage: { getItem: () => legacy, setItem: (...args) => writes.push(args) },
  });
  function run(file) { vm.runInContext(fs.readFileSync(require.resolve(`../${file}`), 'utf8'), context, { filename: file }); }
  run('data.js'); run('demo.js');
  function action(name) {
    const trigger = { dataset: { demoAction: name }, closest: selector => selector === '[data-demo-action]' ? trigger : null };
    document.dispatchEvent({ type: 'click', target: trigger });
  }
  return { demo: context.window.GinomeDemo, data: context.window.GYEOL_DATA, context, elements, emitted, writes, run, action };
}

test('fixed math persona and the whole guided path refer to existing graph nodes', () => {
  const { demo, data, emitted } = harness();
  const ids = new Set(data.nodes.map(node => node.id));
  assert.equal(demo.active, true);
  assert.equal(demo.profile.major, '수학과');
  assert.ok(demo.profile.interests.every(id => ids.has(id)));
  demo.start();
  for (let step = 0; step < 5; step++) demo.next();
  const path = emitted.filter(event => event.type === 'ginome:demo-navigate').map(event => event.detail);
  assert.deepEqual(path, [
    { tab: 'map', node: 'math' }, { tab: 'map', node: 'making' },
    { tab: 'map', node: 'robot' }, { tab: 'map', node: 'data' },
    { tab: 'saved' }, { tab: 'roadmap' },
  ]);
  assert.ok(path.filter(item => item.node).every(item => ids.has(item.node)));
  const normalized = normalizeRoadmap(JSON.parse(JSON.stringify(demo.roadmap)));
  assert.equal(normalized.goals.length, 3);
  assert.equal(normalized.goals.flatMap(goal => goal.tasks).length, 9);
  assert.ok(normalized.goals.every(goal => goal.notes && goal.tasks.every(task => task.notes && !task.completed)));
  assert.equal(demo.step, 5);
  demo.next();
  assert.equal(demo.step, 5, 'next cannot go beyond the sixth scene');
});

test('back navigation and resetting the changed direction restore the story without changing content', () => {
  const { demo, emitted, action } = harness();
  const original = JSON.stringify(demo.roadmap);
  action('roadmap');
  assert.equal(demo.step, 5);
  demo.back();
  assert.equal(demo.step, 4);
  assert.deepEqual(emitted.at(-1).detail, { tab: 'saved' });
  demo.back();
  assert.equal(demo.step, 3);
  assert.deepEqual(emitted.at(-1).detail, { tab: 'map', node: 'data' });
  assert.equal(demo.toggleDirection(), true);
  assert.equal(demo.directionChanged, true);
  demo.reset();
  assert.equal(demo.step, 0);
  assert.equal(demo.started, false);
  assert.equal(demo.directionChanged, false);
  assert.deepEqual(emitted.at(-1), { type: 'ginome:demo-navigate', detail: { tab: 'profile' } });
  assert.ok(emitted.some(event => event.type === 'ginome:demo-direction' && event.detail.directionChanged === false));
  assert.ok(emitted.some(event => event.type === 'ginome:demo-reset'), 'canvas receives reset independently of direction changes');
  assert.equal(JSON.stringify(demo.roadmap), original);
  demo.back();
  assert.equal(demo.step, 0);
  action('start');
  assert.equal(demo.started, true);
  assert.deepEqual(emitted.at(-1).detail, { tab: 'map', node: 'math' });
});

test('direct tab navigation keeps next and back aligned with the displayed narrative scene', () => {
  const { demo, emitted } = harness();
  demo.goTo('saved');
  assert.equal(demo.step, 4);
  assert.deepEqual(emitted.at(-1).detail, { tab: 'saved' });
  demo.back();
  assert.equal(demo.step, 3);
  assert.deepEqual(emitted.at(-1).detail, { tab: 'map', node: 'data' });

  demo.goTo('roadmap');
  assert.equal(demo.step, 5);
  demo.goTo('map');
  assert.equal(demo.step, 3);
  assert.deepEqual(emitted.at(-1).detail, { tab: 'map', node: 'data' });
  demo.next();
  assert.equal(demo.step, 4, 'the guide promising senior paths must actually show senior paths');
  assert.deepEqual(emitted.at(-1).detail, { tab: 'saved' });

  demo.goTo('profile');
  assert.equal(demo.step, 4, 'visiting home keeps the resume position');
  assert.equal(demo.started, true);
  assert.deepEqual(emitted.at(-1).detail, { tab: 'profile' });
  demo.reset();
  demo.goTo('map');
  assert.equal(demo.step, 0);
  assert.deepEqual(emitted.at(-1).detail, { tab: 'map', node: 'math' });
});

test('all three senior paths disclose fictional status and demo scenes need no form input', () => {
  const { demo, elements } = harness();
  demo.drawHome(); demo.drawGuide(); demo.drawSeniors();
  const home = elements.get('#profile-view').innerHTML;
  const guide = elements.get('#map-view').children[0].innerHTML;
  const seniors = elements.get('#saved-view').innerHTML;
  assert.equal((seniors.match(/<article class="demo-senior-path">/g) || []).length, 3);
  assert.equal((seniors.match(/<span class="demo-example-label">가상 선배 경로<\/span>/g) || []).length, 4);
  assert.match(seniors, /시연을 위해 만든 가상 사례/);
  for (const content of [home, guide, seniors]) assert.doesNotMatch(content, /<(?:input|textarea|select|form)\b/i);
  assert.match(home, /0 \/ 6/);
  demo.start();
  for (let step = 0; step < 5; step++) demo.next();
  demo.drawHome();
  assert.match(elements.get('#profile-view').innerHTML, /6 \/ 6/);
});

test('demo progress integration exposes the demo persona and never overwrites existing profile data', () => {
  const setup = harness();
  setup.run('progress-model.js'); setup.run('progress.js');
  const progress = setup.context.window.GyeolProgress;
  assert.equal(progress.profile().name, setup.demo.profile.name);
  assert.equal(progress.profile().major, '수학과');
  assert.equal(progress.hasProfile(), true);
  assert.equal(progress.resume().selected, 'math');
  progress.sync({ selected: 'math', origin: 'math', trail: ['math'], saved: [], done: [] });
  setup.demo.start(); setup.demo.next(); setup.demo.reset();
  assert.deepEqual(setup.writes, [], 'guided demo must not write legacy profile storage');
  const detached = progress.profile();
  detached.interests.push('not-a-node');
  assert.ok(!setup.demo.profile.interests.includes('not-a-node'));
});
