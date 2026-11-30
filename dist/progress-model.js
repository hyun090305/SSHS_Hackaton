(function (root, factory) {
  const model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.GyeolProgressModel = model;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const text = (value, limit) => typeof value === 'string' ? value.slice(0, limit) : '';
  function normalize(raw, validIds) {
    const value = record(raw), profile = record(value.profile), valid = new Set(validIds);
    const ids = list => Array.isArray(list) ? [...new Set(list.filter(id => valid.has(id)))] : [];
    const notes = {};
    for (const [id, note] of Object.entries(record(value.notes))) {
      if (valid.has(id) && typeof note === 'string' && note.trim()) notes[id] = note.slice(0, 800);
    }
    const trail = Array.isArray(value.trail) ? value.trail.filter(id => valid.has(id)).slice(-5) : [];
    const name = text(profile.name, 24);
    return {
      onboarded: value.onboarded === true || name.trim().length > 0,
      profile: { name, question: text(profile.question, 600), interests: ids(profile.interests).slice(0, 5) },
      visited: ids(value.visited), notes,
      selected: valid.has(value.selected) ? value.selected : 'math',
      origin: valid.has(value.origin) ? value.origin : 'math', trail,
    };
  }
  function progress(state, completed, validIds) {
    const valid = new Set(validIds);
    const unique = list => new Set([...list].filter(id => valid.has(id))).size;
    const explored = unique(state.visited), activities = unique(completed);
    const reflections = Object.entries(state.notes).filter(([id,note])=>valid.has(id)&&note.trim()).length;
    const xp = explored * 10 + activities * 30 + reflections * 15;
    return { explored, activities, reflections, xp, level: Math.floor(xp / 100) + 1, withinLevel: xp % 100, nextLevel: 100 - xp % 100 };
  }
  return { normalize, progress };
});
