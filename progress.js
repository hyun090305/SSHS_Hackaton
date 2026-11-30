(() => {
  'use strict';
  const KEY = 'gyeol-explorer-v1';
  const { nodes, edges } = window.GYEOL_DATA;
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
  const stats = () => window.GyeolProgressModel.progress(state, completed, ids);
  function updateMini() {
    const progress = stats();
    const name = state.profile.name || '나의 탐색';
    $('#profile-avatar').textContent = state.profile.name ? [...state.profile.name][0] : '나';
    $('#explorer-mini').innerHTML = `<span class="mini-emblem" aria-hidden="true">✳</span><span class="mini-copy"><strong>${escape(name)}</strong><small>LV. ${progress.level} · ${progress.xp} XP</small></span><span class="mini-open" aria-hidden="true">+</span>`;
  }
  function suggestions() {
    const seeds = state.profile.interests.length ? state.profile.interests : saved.length ? saved.slice(-3) : [state.origin];
    const related = [];
    for (const seed of seeds) for (const [a,b,reason] of edges) {
      const target = a === seed ? b : b === seed ? a : null;
      if (target && !seeds.includes(target) && !state.visited.includes(target) && !related.some(item=>item.id===target)) related.push({ id: target, source: seed, reason });
    }
    return related.slice(0, 3);
  }
  function draw() {
    const p = stats(), picks = suggestions();
    const name = state.profile.name || '탐색자';
    const notes = Object.entries(state.notes).reverse();
    const todo = [...new Set([...saved, ...state.profile.interests, state.selected])].filter(id=>!completed.includes(id)).slice(0, 3);
    $('#profile-view').innerHTML = `
      <div class="profile-heading"><div><div class="map-eyebrow">YOUR EXPLORER LOG</div><h2>안녕, ${escape(name)}.</h2><p>${p.explored ? '지난 발견에서, 다음 가능성으로 이어가 볼까요?' : '내 관심에서 시작해 나만의 지도를 만들어 보세요.'}</p></div><button class="secondary-button" data-edit-profile>내 정보 편집</button></div>
      <section class="explorer-card" aria-label="탐색 진행도"><div><span class="explorer-kicker">EXPLORER LEVEL ${p.level}</span><h3>${state.profile.question ? escape(state.profile.question) : p.explored ? '내가 쌓아가는 가능성.' : '나의 첫 탐색을 시작해 볼까요?'}</h3><p>${state.profile.question ? '요즘 내가 품고 있는 질문 · 탐색하며 언제든 바꿀 수 있어요.' : '관심을 따라 탐색하고, 직접 해보고, 나의 생각을 기록하세요.'}</p><div class="home-actions"><button data-node="${state.selected}">${byId.get(state.selected).title} ${p.explored?'이어서 탐색':'탐색하기'}</button><button data-edit-profile>내 질문 바꾸기</button></div><div class="xp-row"><strong>${p.xp} XP</strong><span>다음 레벨까지 ${p.nextLevel} XP</span></div><div class="xp-track" role="progressbar" aria-label="다음 탐색 레벨 진행도" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.withinLevel}"><span style="width:${p.withinLevel}%"></span></div></div><span class="explorer-orbit" aria-hidden="true"><i></i><b>${p.level}</b></span></section>
      <p class="xp-explanation">처음 탐색한 가능성 +10 XP · 직접 해본 활동 +30 XP · 생각 기록 +15 XP<br>반복 클릭에는 추가 점수가 없어요. 점수는 탐색 기록이며, 능력이나 진로 적합도를 뜻하지 않아요.</p>
      <div class="explorer-stats"><div><strong>${p.explored}<small> / ${nodes.length}</small></strong><span>탐색한 가능성</span></div><div><strong>${saved.length}</strong><span>저장한 관심</span></div><div><strong>${p.activities}</strong><span>해본 활동</span></div><div><strong>${p.reflections}</strong><span>생각 기록</span></div></div>
      <div class="profile-columns"><section class="log-card"><div class="log-section-heading"><h3>지금의 나</h3><button class="text-button" data-edit-profile>수정</button></div><p class="log-label">요즘 끌리는 것</p><div class="interest-chips">${state.profile.interests.length ? state.profile.interests.map(id=>`<button data-node="${id}">${byId.get(id).glyph} ${byId.get(id).title}</button>`).join('') : '<button data-edit-profile>관심사 선택하기 +</button>'}</div><p class="log-label">내가 탐색하고 싶은 질문</p><p class="personal-question">${state.profile.question ? escape(state.profile.question) : '어떤 일을 해볼 때 즐거운지, 어떤 삶을 살고 싶은지 적어보세요.'}</p><span class="local-note">프로필과 기록은 현재 브라우저에 저장돼요.</span></section>
      <section class="log-card"><div class="log-section-heading"><h3>이어서 해볼 작은 실험</h3><span class="log-pill">${todo.length}개</span></div>${todo.length ? todo.map(id=>{const n=byId.get(id);return `<button class="quest-item" data-node="${id}" data-experiment-link><span class="quest-check" aria-hidden="true">+</span><span><strong>${n.experiment[0]}</strong><small>${n.title} · ${n.experiment[2]}</small></span></button>`;}).join('') : '<p class="log-empty">골라둔 활동을 모두 해봤어요. 지도에서 다음 관심을 찾아보세요.</p>'}<button class="text-button" data-back-to-map>지도로 돌아가기</button></section></div>
      <section class="log-card"><div class="log-section-heading"><div><h3>아직 만나지 않은 연결</h3><p class="section-description">선택한 관심사와 연결된 가능성에서 골랐어요.</p></div></div><div class="suggestion-grid">${picks.length ? picks.map(({id,source,reason})=>`<button class="suggestion-card" data-node="${id}"><span class="suggestion-glyph">${byId.get(id).glyph}</span><strong>${byId.get(id).title}</strong><small>${byId.get(source).title}에서 이어져요</small><p>${reason}</p></button>`).join('') : '<p class="log-empty">주변 연결을 모두 둘러봤어요. 관심사를 추가하거나 기록해 둔 가능성을 다시 살펴보세요.</p>'}</div></section>
      <section class="log-card"><div class="log-section-heading"><h3>탐색하며 남긴 생각</h3><span class="log-pill">${notes.length}개</span></div>${notes.length ? notes.map(([id,note])=>`<article class="reflection-card"><button data-node="${id}">${byId.get(id).glyph} ${byId.get(id).title}</button><p>${escape(note)}</p></article>`).join('') : '<p class="log-empty">가능성의 상세 화면에서 끌렸던 점이나 직접 해본 느낌을 남겨보세요. 다음 탐색의 출발점이 될 거예요.</p>'}</section>
      <section class="log-card"><div class="log-section-heading"><h3>내가 발견한 가능성</h3></div><div class="visited-chips">${[...state.visited].reverse().map(id=>`<button data-node="${id}">${completed.includes(id)?'✓ ':''}${byId.get(id).title}</button>`).join('')}</div></section>
      ${storageAvailable ? '' : '<p class="storage-warning" role="status">브라우저 저장이 제한되어 있어요. 새 기록은 이 화면에서만 유지됩니다.</p>'}`;
  }
  function sync(snapshot) {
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
    form.elements.question.value = state.profile.question;
    $('#interest-options').innerHTML = nodes.filter(n=>n.kind==='interest').map(n=>`<label class="interest-option"><input type="checkbox" name="interest" value="${n.id}" ${state.profile.interests.includes(n.id)?'checked':''}><span>${n.glyph} ${n.title}</span></label>`).join('');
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
    if(interests.length>5){$('#profile-error').textContent='관심사는 최대 5개까지 선택할 수 있어요.';return;}
    state.profile={name:form.elements.nickname.value.trim().slice(0,24),question:form.elements.question.value.trim().slice(0,600),interests};
    const success=saveState();updateMini();draw();$('#profile-dialog').close();
    document.dispatchEvent(new CustomEvent('gyeol:profile-updated'));
    if(success)announce('내 정보와 관심사를 저장했어요.');
  });
  $('#close-profile').addEventListener('click',()=>$('#profile-dialog').close());
  $('#cancel-profile').addEventListener('click',()=>$('#profile-dialog').close());
  document.addEventListener('click',event=>{if(event.target.closest('[data-edit-profile]'))openEditor();if(event.target.closest('[data-back-to-map]'))document.dispatchEvent(new CustomEvent('gyeol:navigate',{detail:'map'}));});
  window.GyeolProgress = {
    sync, draw, noteHTML, bindNote, openEditor,
    hasProfile: () => state.onboarded,
    createProfile: profile => {
      state = window.GyeolProgressModel.normalize({...state,profile,onboarded:true},ids);
      const first=state.profile.interests[0]||'math';
      state.selected=first;state.origin=first;state.trail=[first];
      const success=saveState();updateMini();draw();return success;
    },
    resume: () => ({ selected:state.selected,origin:state.origin,trail:state.trail.length?state.trail:[state.selected] }),
    starts: () => state.profile.interests.length ? state.profile.interests.slice(0,3) : ['math','human','making'],
  };
})();
