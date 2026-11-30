(() => {
  'use strict';
  const KEY = 'gyeol-explorer-v1';
  const { nodes } = window.GYEOL_DATA;
  const byId = new Map(nodes.map(node => [node.id, node]));
  const ids = [...byId.keys()];
  const $ = selector => document.querySelector(selector);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  let state = window.GyeolProgressModel.normalize(raw, ids);
  let saved = [], completed = [], storageAvailable = true;
  const drafts = new Map();
  const announce = text => document.dispatchEvent(new CustomEvent('gyeol:toast', { detail: text }));
  function saveState() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageAvailable = true; return true; }
    catch { storageAvailable = false; announce('현재 브라우저에 기록을 저장할 수 없어요. 이 화면을 닫으면 새 기록이 사라질 수 있어요.'); return false; }
  }
  const roadmapSummary = () => window.GinomeRoadmap?.summary() || {goals:0,totalTasks:0,completedTasks:0,completedGoals:0,nextTask:null,firstGoal:null};
  const stats = () => {
    const p = window.GyeolProgressModel.progress(state, completed, ids);
    const xp = p.xp + roadmapSummary().completedTasks * 30;
    return {...p, xp, level: Math.floor(xp / 100) + 1, withinLevel: xp % 100, nextLevel: 100 - xp % 100};
  };
  function updateMini() {
    const progress = stats();
    const name = state.profile.name || '나의 탐색';
    $('#profile-avatar').textContent = state.profile.name ? [...state.profile.name][0] : '나';
    $('#explorer-mini').innerHTML = `<span class="mini-emblem" aria-hidden="true">✳</span><span class="mini-copy"><strong>${escape(name)}</strong><small>LV. ${progress.level} · ${progress.xp} XP</small></span><span class="mini-open" aria-hidden="true">+</span>`;
  }
  function character(level) {
    return `<svg viewBox="0 0 240 220" class="home-character" aria-hidden="true"><ellipse cx="120" cy="193" rx="67" ry="12" fill="#dfe8d5"/><path d="M78 124Q63 124 65 151L71 165H86" fill="#d3bc94" stroke="#657657" stroke-width="3"/><path d="M91 165V186Q91 194 103 194H112V164M130 164V186Q130 194 143 194H151V166" fill="#54674b"/><path d="M84 121Q120 105 153 121L165 159Q167 171 154 174H86Q73 170 77 158Z" fill="#a9c78e" stroke="#657657" stroke-width="3"/><path d="M91 129 103 173M144 126 136 173" stroke="#e5eddb" stroke-width="7"/><rect x="102" y="150" width="35" height="24" rx="7" fill="#e2ccaa" stroke="#657657" stroke-width="3"/><path d="M83 80Q83 43 120 43Q159 43 159 81V102Q157 132 121 133Q84 132 83 102Z" fill="#f5e8ce" stroke="#657657" stroke-width="3"/><path d="M81 88Q71 54 98 40Q130 22 151 46Q170 55 159 88L147 73Q117 87 94 72Z" fill="#526a49"/><circle cx="105" cy="102" r="3.5" fill="#43583b"/><circle cx="138" cy="102" r="3.5" fill="#43583b"/><path d="M115 113Q121 118 127 113" fill="none" stroke="#647a52" stroke-width="2.5" stroke-linecap="round"/><path d="M120 39V23" stroke="#6c8a50" stroke-width="3"/><path d="M120 30Q98 29 103 14Q120 11 120 30M121 25Q123 5 141 9Q144 24 121 25" fill="#a3c67b" stroke="#6c8a50" stroke-width="2"/>${level > 1 ? '<path d="m185 57 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#b5c795"/><circle cx="56" cy="96" r="4" fill="#cbb88d"/>' : ''}</svg>`;
  }
  function draw() {
    if(window.GinomeDemo?.active){window.GinomeDemo.drawHome(character);return;}
    const p = stats(), road = roadmapSummary();
    const name = state.profile.name || '탐색자';
    const major = state.profile.major || '내 전공';
    const notes = Object.entries(state.notes).reverse();
    const recordCount = completed.length + notes.length + road.completedTasks;
    const historyOpen = $('#home-history')?.open || false;
    const next = road.nextTask;
    $('#profile-view').innerHTML = `
      <div class="home-shell">
        <div class="home-heading"><div><span class="home-eyebrow">BEFORE CAMPUS · ${escape(major)}</span><h2>입학 전, 나의 다음 한 걸음.</h2></div><button class="text-button" data-edit-profile>내 정보 수정</button></div>
        <div class="home-board">
          <section class="character-card" aria-label="내 캐릭터">
            <div class="character-stage">${character(p.level)}<span class="character-class">${p.level > 1 ? '자라는 탐색자' : '새싹 탐색자'}</span></div>
            <div class="character-identity"><h3>${escape(name)}</h3><span class="level-badge">LV. ${p.level}</span></div>
            <div class="character-xp"><span>경험치</span><span>${p.withinLevel} / 100</span></div><div class="character-track" role="progressbar" aria-label="다음 레벨까지 경험치" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.withinLevel}"><span style="width:${p.withinLevel}%"></span></div>
            <div class="character-interests">${state.profile.interests.length ? state.profile.interests.map(id=>`<button data-node="${id}">${byId.get(id).title}</button>`).join('') : '<button data-edit-profile>+ 관심 채우기</button>'}</div>
          </section>
          <section class="next-step-card ${road.goals ? 'has-goal' : ''}" aria-label="다음 한 걸음">
            <span class="home-eyebrow">MY NEXT STEP</span>
            ${road.goals ? `<h3>${next ? '지금 해볼 한 가지.' : road.completedGoals === road.goals ? '한 걸음을 해냈어요.' : '목표를 향해, 한 걸음.'}</h3><p class="next-goal-label">${escape(next?.goalTitle || road.firstGoal?.title || '나의 목표')}</p><div class="next-task"><span aria-hidden="true">${next ? '↗' : '✓'}</span><strong>${escape(next?.title || (road.completedGoals === road.goals ? '다음 목표를 이어 볼까요?' : road.totalTasks > 0 && road.completedTasks === road.totalTasks ? '준비를 마쳤어요. 목표 완료를 확인해 보세요.' : '목표에 필요한 실행 가지를 붙여보세요.'))}</strong></div><button class="home-primary" ${next ? `data-home-task="${escape(next.taskId)}" data-home-goal="${escape(next.goalId)}"` : 'data-home-roadmap'}>${next ? '이 한 걸음 열기' : '내 로드맵 열기'} <span aria-hidden="true">↗</span></button>${next ? '<button class="home-quiet" data-home-roadmap>전체 로드맵 보기</button>' : ''}` : `<h3>전공에서 뭘 해볼까?</h3><p>공부, 프로젝트, 연구실, 활동 중 골라보세요.</p><button class="empty-goal-slot" data-home-roadmap><span class="empty-goal-plus" aria-hidden="true">+</span><strong>첫 목표 찾아보기</strong><small>해보고 싶은 것을 내 로드맵에 담아요.</small></button><button class="home-quiet" data-back-to-map>전공과 이어지는 가능성 탐색하기 ↗</button>`}
          </section>
        </div>
        <button class="home-question" data-edit-profile><span>나의 한 문장</span><strong>${state.profile.question ? escape(state.profile.question) : '지금 궁금한 것, 해보고 싶은 것을 채워보세요.'}</strong><span aria-hidden="true">${state.profile.question ? '↗' : '+'}</span></button>
        <details class="home-history" id="home-history" ${historyOpen?'open':''}><summary><span>내가 쌓은 기록 <small>${recordCount}</small></span><span class="history-toggle" aria-hidden="true">+</span></summary><div class="home-history-body">
          ${recordCount ? `<p class="history-counts">해본 활동 ${p.activities + road.completedTasks} · 남긴 생각 ${p.reflections}</p>${notes.map(([id,note])=>`<article class="reflection-card"><button data-node="${id}">${byId.get(id).title}</button><p>${escape(note)}</p></article>`).join('')}${completed.length ? `<div class="visited-chips">${completed.map(id=>`<button data-node="${id}">✓ ${byId.get(id).experiment[0]}</button>`).join('')}</div>` : ''}${road.completedTasks ? '<button class="text-button" data-home-roadmap>완료한 실행 가지 보기 ↗</button>' : ''}` : '<p class="history-empty">직접 해본 일과 남긴 생각이 이곳에 쌓여요.</p>'}
          <p class="history-xp-note">새로운 관심 탐색 +10 · 활동 완료 +30 · 생각 기록 +15 XP<br>반복 클릭은 점수를 더하지 않아요. 경험치는 앱 안의 활동 기록이에요.</p>
        </div></details>
        ${storageAvailable ? '' : '<p class="storage-warning" role="status">브라우저 저장이 제한되어 있어요. 새 기록은 이 화면에서만 유지됩니다.</p>'}
      </div>`;
  }
  function sync(snapshot) {
    if(window.GinomeDemo?.active){if(!$('#profile-view').hidden)draw();return;}
    saved = snapshot.saved.filter(id=>byId.has(id)); completed = snapshot.done.filter(id=>byId.has(id));
    const before = JSON.stringify(state);
    state.selected = snapshot.selected; state.origin = snapshot.origin; state.trail = snapshot.trail;
    if (snapshot.trackVisit !== false && !state.visited.includes(snapshot.selected)) state.visited.push(snapshot.selected);
    if (JSON.stringify(state) !== before) saveState();
    updateMini(); if (!$('#profile-view').hidden) draw();
  }
  function openEditor() {
    const form = $('#profile-form');
    form.elements.nickname.value = state.profile.name;
    form.elements.major.value = state.profile.major || '';
    form.elements.question.value = state.profile.question;
    $('#interest-options').innerHTML = nodes.filter(n=>n.kind==='interest'||state.profile.interests.includes(n.id)).map(n=>`<label class="interest-option"><input type="checkbox" name="interest" value="${n.id}" ${state.profile.interests.includes(n.id)?'checked':''}><span>${n.glyph} ${n.title}</span></label>`).join('');
    $('#profile-error').textContent = '';
    $('#profile-dialog').showModal();
  }
  function noteHTML(id) {
    return `<section class="reflection-editor detail-section"><h3>탐색하며 든 생각</h3><label class="note-label" for="reflection-input">끌렸던 점, 궁금한 점, 직접 해본 느낌</label><textarea id="reflection-input" maxlength="800" rows="4" placeholder="내가 이 가능성에 끌린 이유는…">${escape(drafts.has(id) ? drafts.get(id) : state.notes[id] || '')}</textarea><div class="note-actions"><span id="reflection-status" role="status">${drafts.has(id)?'수정 중 · 아직 저장하지 않았어요':state.notes[id]?'저장된 기록':'나만의 생각을 남겨보세요'}</span><button id="save-reflection" class="secondary-button">기록 저장</button></div></section>`;
  }
  function bindNote(id) {
    $('#reflection-input').addEventListener('input',()=>{drafts.set(id,$('#reflection-input').value);$('#reflection-status').textContent='수정 중 · 아직 저장하지 않았어요';});
    $('#save-reflection').addEventListener('click',()=>{
      const note = $('#reflection-input').value.trim();
      if (note) state.notes[id]=note; else delete state.notes[id];
      drafts.delete(id);
      const success=saveState(); updateMini();
      $('#reflection-status').textContent=success?(note?'기록을 저장했어요':'기록을 비웠어요'):'저장되지 않았어요';
      if(success)announce(note?'생각을 기록했어요. 내 탐색에서 다시 볼 수 있어요.':'이 가능성의 기록을 비웠어요.');
    });
  }
  $('#profile-form').addEventListener('submit',event=>{
    event.preventDefault(); const form=event.currentTarget;
    const interests=[...form.querySelectorAll('input[name="interest"]:checked')].map(el=>el.value);
    if(!form.elements.nickname.value.trim()||!form.elements.major.value.trim()){$('#profile-error').textContent='이름과 진학 예정 학과를 입력해 주세요.';return;}
    if(interests.length>5){$('#profile-error').textContent='관심사는 최대 5개까지 선택할 수 있어요.';return;}
    state.profile={name:form.elements.nickname.value.trim().slice(0,24),major:form.elements.major.value.trim().slice(0,80),question:form.elements.question.value.trim().slice(0,600),interests};
    const success=saveState();updateMini();draw();$('#profile-dialog').close();
    document.dispatchEvent(new CustomEvent('gyeol:profile-updated'));
    if(success)announce('내 정보와 관심사를 저장했어요.');
  });
  $('#close-profile').addEventListener('click',()=>$('#profile-dialog').close());
  $('#cancel-profile').addEventListener('click',()=>$('#profile-dialog').close());
  document.addEventListener('ginome:roadmap-updated',()=>{updateMini();if(!$('#profile-view').hidden)draw();});
  document.addEventListener('click',event=>{
    const add=event.target.closest('[data-home-add-goal]'), task=event.target.closest('[data-home-task]');
    if(add || task || event.target.closest('[data-home-roadmap]')){
      document.dispatchEvent(new CustomEvent('gyeol:navigate',{detail:'roadmap'}));
      if(add)window.GinomeRoadmap.openGoalEditor();
      if(task)window.GinomeRoadmap.openTask(task.dataset.homeGoal,task.dataset.homeTask);
    }
    if(event.target.closest('[data-edit-profile]'))openEditor();if(event.target.closest('[data-back-to-map]'))document.dispatchEvent(new CustomEvent('gyeol:navigate',{detail:'map'}));});
  window.GyeolProgress = {
    sync, draw, noteHTML, bindNote, openEditor,
    profile: () => window.GinomeDemo?.active ? {...window.GinomeDemo.profile,interests:[...window.GinomeDemo.profile.interests]} : ({...state.profile,interests:[...state.profile.interests]}),
    hasProfile: () => window.GinomeDemo?.active || state.onboarded,
    createProfile: profile => {
      state = window.GyeolProgressModel.normalize({...state,profile,onboarded:true},ids);
      const first=state.profile.interests[0]||'math';
      state.selected=first;state.origin=first;state.trail=[first];
      const success=saveState();updateMini();draw();return success;
    },
    resume: () => window.GinomeDemo?.active ? {selected:'math',origin:'math',trail:['math']} : ({ selected:state.selected,origin:state.origin,trail:state.trail.length?state.trail:[state.selected] }),
    starts: () => window.GinomeDemo?.active ? window.GinomeDemo.profile.interests : state.profile.interests.length ? state.profile.interests.slice(0,3) : ['math','human','making'],
  };
})();
