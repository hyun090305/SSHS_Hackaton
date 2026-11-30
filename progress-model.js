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
      profile: { name, major: text(profile.major, 80).trim(), question: text(profile.question, 600), interests: ids(profile.interests).slice(0, 5) },
      visited: ids(value.visited), notes,
      selected: valid.has(value.selected) ? value.selected : 'math',
      origin: valid.has(value.origin) ? value.origin : 'math', trail,
    };
  }
  // These are editable exploration starting points, not career recommendations.
  const majorSeeds = [
    [/컴퓨터|소프트웨어|전산|정보보호|인공지능|사이버|\b(?:cs|ai|computer|computing|software|informatics|cybersecurity|artificial intelligence)\b/, ['making', 'math', 'human']],
    [/수학|통계|데이터|\b(?:math(?:ematics)?|statistics?|data science)\b/, ['math', 'question']],
    [/의학|의예|치의|치과|한의|간호|약학|약대|보건|수의|\b(?:medicine|medical|nursing|pharmacy|pharmaceutical|dentistry|dental|veterinary|public health)\b/, ['bio', 'human', 'question']],
    [/생명|생물|바이오|\b(?:biology|biological|biochemistry|biotechnology|bioscience|life sciences?)\b/, ['bio', 'question']],
    [/환경|기후|지리|해양|농학|산림|\b(?:environmental|environment|climate|ecology|geography|marine|agriculture|forestry)\b/, ['climate', 'bio', 'question']],
    [/경영|경제|회계|금융|무역|\b(?:business|economics?|accounting|finance|commerce|management)\b/, ['human', 'math', 'question']],
    [/음악|작곡|성악|국악|\b(?:music|composition)\b/, ['music', 'making', 'question']],
    [/미술|디자인|예술|영상|영화|연극|\b(?:art|arts|design|film|cinema|theatre|theater)\b/, ['making', 'human', 'story']],
    [/교육|사범|\b(?:education|teaching|pedagogy)\b/, ['human', 'question', 'story']],
    [/심리|사회|정치|법학|법대|행정|복지|\b(?:psychology|sociology|politics|political|law|social work|public administration)\b/, ['human', 'question', 'story']],
    [/국어|국문|영어|영문|불어|독어|일어|중어|언어|어문|문학|철학|사학|역사|\b(?:literature|language|linguistics|history|philosophy|humanities|english)\b/, ['story', 'human', 'question']],
    [/공학|공과|기계|전기|전자|반도체|건축|도시|토목|항공|로봇|\b(?:engineering|mechanical|electrical|electronics|architecture|urban|robotics|aerospace)\b/, ['making', 'math', 'question']],
    [/물리|화학|재료|신소재|천문|지구|자연과학|\b(?:physics|chemistry|materials?|astronomy|geology|natural science)\b/, ['math', 'question', 'making']],
  ];
  function majorInterests(major) {
    const value = text(major, 80).normalize('NFKC').trim().toLowerCase();
    const match = majorSeeds.find(([pattern]) => pattern.test(value));
    return match ? [...match[1]] : ['question', 'making'];
  }
  function progress(state, completed, validIds) {
    const valid = new Set(validIds);
    const unique = list => new Set([...list].filter(id => valid.has(id))).size;
    const explored = unique(state.visited), activities = unique(completed);
    const reflections = Object.entries(state.notes).filter(([id,note])=>valid.has(id)&&note.trim()).length;
    const xp = explored * 10 + activities * 30 + reflections * 15;
    return { explored, activities, reflections, xp, level: Math.floor(xp / 100) + 1, withinLevel: xp % 100, nextLevel: 100 - xp % 100 };
  }
  return { normalize, progress, majorInterests };
});
