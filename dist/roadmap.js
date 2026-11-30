(() => {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const types = {
    professor: { label: '교수 연락', glyph: '✉', title: '교수님 이름 · 연락할 일', placeholder: '연락할 교수님과 문의할 내용을 적어 주세요' },
    lab: { label: '연구실', glyph: '⌘', title: '연구실 이름 · 확인할 일', placeholder: '관심 연구실과 확인할 내용을 적어 주세요' },
    requirement: { label: '조건·자격', glyph: '✓', title: '자격 · 준비 조건', placeholder: '확인하거나 갖춰야 할 조건을 적어 주세요' },
    activity: { label: '활동', glyph: '✳', title: '활동 이름', placeholder: '직접 해볼 활동을 적어 주세요' },
    custom: { label: '직접 추가', glyph: '+', title: '준비할 일', placeholder: '이 목표를 위해 해볼 일을 적어 주세요' },
  };
  const presets = {
    major: { label: '전공 미리 맛보기', title: '전공 미리 맛보기', tasks: [
      { type: 'requirement', title: '첫 학기 교과과정과 준비 과목 확인하기', notes: '진학할 학교와 학과의 공식 교과과정에서 첫 학기 과목과 필요한 준비를 확인해 보세요.' },
      { type: 'activity', title: '관심 있는 입문 자료 하나 골라 보기', notes: '학교 공개 강의, 도서관 책, 공식 교육 자료 중 하나를 골라 짧게 살펴보세요.' },
      { type: 'custom', title: '더 알아보고 싶은 세부 주제 기록하기', notes: '재미있던 주제와 막혔던 부분을 적고, 다음에 해보고 싶은 활동으로 연결해 보세요.' },
    ] },
    research: { label: '연구·연구실 탐색', title: '관심 있는 연구실에 문의하기', tasks: [
      { type: 'professor', title: '연락할 교수님과 문의할 내용 정리하기', notes: '관심 주제와 관련된 교수님을 직접 찾고, 소속의 공식 페이지에서 이름과 연락 정보를 확인해 보세요.' },
      { type: 'lab', title: '관심 연구실의 연구 주제 확인하기', notes: '연구실의 공식 소개와 최근 연구를 읽고, 궁금한 점을 기록해 보세요.' },
      { type: 'requirement', title: '참여 조건과 필요한 준비 확인하기', notes: '공식 모집 안내나 담당자 답변으로 대상, 일정, 준비할 자료를 확인해 보세요.' },
      { type: 'activity', title: '문의 메일 초안 작성하기', notes: '나의 관심과 경험, 문의 목적을 짧고 구체적으로 정리해 보세요. 실제 전송은 직접 진행하세요.' },
    ] },
    project: { label: '프로젝트 만들기', title: '작은 프로젝트 완성하기', tasks: [
      { type: 'requirement', title: '필요한 기술과 도구 정리하기', notes: '이미 할 수 있는 것과 새로 배워야 할 것을 나눠 적어 보세요.' },
      { type: 'activity', title: '작동하는 첫 버전 만들기', notes: '이번에 확인하고 싶은 핵심 기능 하나를 골라 작은 버전으로 만들어 보세요.' },
      { type: 'activity', title: '사용자에게 보여주고 피드백 받기', notes: '직접 쓰는 모습을 관찰하고, 다음에 고칠 점을 기록해 보세요.' },
    ] },
    activity: { label: '새로운 활동 시도', title: '새로운 활동에 참여하기', tasks: [
      { type: 'activity', title: '참여할 활동과 일정 조사하기', notes: '공식 안내에서 일정과 운영 내용을 확인하고 링크를 남겨 보세요.' },
      { type: 'requirement', title: '지원 조건과 준비물 확인하기', notes: '대상, 신청 방법, 비용, 필요한 준비물을 확인해 보세요.' },
      { type: 'custom', title: '활동 후 배운 점 기록하기', notes: '즐거웠던 점, 예상과 달랐던 점, 다음에 더 알아보고 싶은 것을 정리해 보세요.' },
    ] },
  };
  let store;
  let activeGoalId = null;
  let dialog;
  let lastFocus;
  let focusSelector = '';
  function rememberFocus(element = document.activeElement) {
    lastFocus = element;
    const target = element?.closest?.('[data-rm-action]');
    if (target) {
      focusSelector = `[data-rm-action="${CSS.escape(target.dataset.rmAction)}"]`;
      if (target.dataset.rmGoal) focusSelector += `[data-rm-goal="${CSS.escape(target.dataset.rmGoal)}"]`;
      if (target.dataset.rmTask) focusSelector += `[data-rm-task="${CSS.escape(target.dataset.rmTask)}"]`;
    } else focusSelector = element?.id ? `#${CSS.escape(element.id)}` : '';
  }
  function restoreFocus() {
    const target = lastFocus?.isConnected && lastFocus.getClientRects().length ? lastFocus : focusSelector && document.querySelector(focusSelector);
    const fallback = document.querySelector('.rm-goal-row.selected .rm-goal-select') || document.querySelector('[data-rm-action="add-goal"]');
    const visible = target?.getClientRects().length ? target : fallback;
    if (visible?.getClientRects().length) visible.focus({ preventScroll: true });
  }
  const announce = text => document.dispatchEvent(new CustomEvent('gyeol:toast', { detail: text }));
  function getStore() {
    if (!store) store = window.GinomeRoadmapModel.createStore();
    return store;
  }
  const state = () => getStore().state();
  const findGoal = id => state().goals.find(goal => goal.id === id);
  const findTask = (goalId, taskId) => findGoal(goalId)?.tasks.find(task => task.id === taskId);
  const icon = type => types[type] || types.custom;
  const profileValue = () => window.GyeolProgress?.profile?.() || { name: '나', major: '', interests: [], question: '' };
  function starterTitle(presetId) {
    const major = profileValue().major?.trim() || '관심 전공';
    return ({ major: `${major} 미리 맛보기`, research: `${major} 연구 분야 알아보기`, project: `${major} 관련 작은 프로젝트 해보기`, activity: '입학 전 공모전·활동 찾아보기' })[presetId] || '';
  }

  function summary() {
    const goals = state().goals;
    let nextTask = null;
    let totalTasks = 0;
    let completedTasks = 0;
    for (const goal of goals) {
      totalTasks += goal.tasks.length;
      completedTasks += goal.tasks.filter(task => task.completed).length;
      const pending = goal.tasks.find(task => !task.completed);
      if (!nextTask && pending) nextTask = { title: pending.title, goalTitle: goal.title, goalId: goal.id, taskId: pending.id };
    }
    const first = goals.find(goal => !goal.completed);
    return { goals: goals.length, totalTasks, completedTasks, completedGoals: goals.filter(goal => goal.completed).length, nextTask, firstGoal: first ? { id: first.id, title: first.title } : null };
  }

  function change(result, message, close = true) {
    if (!result.ok) {
      const error = dialog?.open && dialog.querySelector('[data-rm-error]');
      if (error) error.textContent = result.error;
      else announce(result.error);
      return false;
    }
    if (close) closeDialog();
    draw();
    document.dispatchEvent(new CustomEvent('ginome:roadmap-updated'));
    announce(result.persisted ? message : `${message} 브라우저 저장이 제한되어 현재 화면에서만 유지돼요.`);
    return true;
  }

  function draw() {
    const container = document.querySelector('#roadmap-view');
    if (!container || !window.GinomeRoadmapModel) return;
    const current = state();
    const profile = profileValue();
    if (!current.goals.some(goal => goal.id === activeGoalId)) activeGoalId = current.goals[0]?.id || null;
    const interestNames = (profile.interests || []).map(id => window.GYEOL_DATA?.nodes.find(node => node.id === id)?.title).filter(Boolean).slice(0, 3);
    const count = summary();
    const storageLabel = getStore().storageStatus() === 'available' ? '이 브라우저에 저장' : '현재 화면에서만 유지';
    container.innerHTML = `<div class="rm-page"><header class="rm-page-heading"><div><span class="rm-kicker">MY PERSONAL ROADMAP</span><h2>나의 목표 지도</h2><p>지금의 나에서 단기 목표로. 필요한 준비를 가지로 연결해 보세요.</p></div>${current.goals.length ? '<button type="button" class="rm-primary" data-rm-action="add-goal"><span aria-hidden="true">+</span> 목표 추가</button>' : ''}</header><div class="rm-map"><div class="rm-start-row"><button type="button" class="rm-self-card" data-rm-action="edit-self" aria-label="지금의 나 기록 수정"><span class="rm-self-avatar" aria-hidden="true">${escape(profile.name?.trim().slice(0, 1) || '나')}</span><div><span class="rm-small-label">지금의 나</span><h3>${escape(profile.name?.trim() || '나')}</h3><div class="rm-major-line"><span>${escape(profile.major?.trim() || '전공을 입력해 보세요')}</span><span>입학 전</span></div><p>${escape(current.currentSelf || '입학 전에 해보고 싶은 것과 지금까지의 경험을 기록해 보세요.')}</p>${interestNames.length ? `<div class="rm-self-interests">${interestNames.map(name => `<span>${escape(name)}</span>`).join('')}</div>` : ''}</div><span class="rm-edit-hint">수정</span></button><div class="rm-map-caption"><span class="rm-caption-line" aria-hidden="true"></span><p>목표는 바뀌어도 괜찮아요.<br>지금 해볼 수 있는 다음 단계를 적어 보세요.</p></div></div>${current.goals.length ? `<ol class="rm-goal-list">${current.goals.map((goal, index) => goalHTML(goal, index)).join('')}</ol><div class="rm-add-row"><button type="button" class="rm-add-goal" data-rm-action="add-goal"><span aria-hidden="true">+</span> 다음 단기 목표 연결하기</button></div>` : `<div class="rm-empty-layout"><div class="rm-empty-spine"><button type="button" class="rm-first-goal" data-rm-action="add-goal"><span class="rm-empty-plus" aria-hidden="true">+</span><strong>직접 목표 만들기</strong><span>하고 싶은 일이 있다면 여기서 시작해요.</span></button></div><div class="rm-empty-copy"><span class="rm-small-label">${escape(profile.major?.trim() || '나의 전공')}에서 시작하기</span><h3>입학 전, 무엇부터 해볼까?</h3><p>궁금한 방향을 고르면 목표와 준비 항목을 제안해요.</p><div class="rm-starter-grid">${[['major','전공 미리 맛보기','과목·입문 자료 살펴보기'],['research','연구실 알아보기','연구 주제·교수님 찾아보기'],['project','작은 프로젝트','아이디어 직접 만들어 보기'],['activity','공모전·활동','입학 전 해볼 경험 찾기']].map(([key,title,description])=>`<button type="button" data-rm-action="starter" data-rm-preset="${key}"><strong>${title}</strong><small>${description}</small></button>`).join('')}</div><p class="rm-starter-note">원하는 항목만 골라 바꿀 수 있어요.</p></div></div>`}<footer class="rm-map-footer"><span>${current.goals.length ? `목표 ${count.goals}개 · 준비 ${count.completedTasks}/${count.totalTasks}개 완료` : '목표와 준비 항목은 직접 추가할 수 있어요.'}</span><span>${storageLabel}</span></footer></div></div>`;
  }

  function goalHTML(goal, index) {
    const selected = activeGoalId === goal.id;
    const complete = goal.tasks.filter(task => task.completed).length;
    const ready = complete === goal.tasks.length;
    return `<li class="rm-goal-row ${selected ? 'selected' : ''}"><div class="rm-goal-spine"><article class="rm-goal-card ${goal.completed ? 'completed' : ''}"><button type="button" class="rm-goal-select" data-rm-action="select-goal" data-rm-goal="${escape(goal.id)}" aria-expanded="${selected}" aria-controls="rm-branches-${escape(goal.id)}"><span class="rm-goal-label"><span class="rm-goal-dot" aria-hidden="true">${goal.completed ? '✓' : ''}</span>단기 목표 ${index + 1}<span>${goal.completed ? '완료' : selected ? '선택됨' : ''}</span></span><h3>${escape(goal.title)}</h3>${goal.notes ? `<p>${escape(goal.notes)}</p>` : ''}<span class="rm-goal-progress">${goal.tasks.length ? `연결된 준비 ${complete}/${goal.tasks.length} 완료` : '필요한 준비를 연결해 보세요.'}</span></button><div class="rm-goal-actions"><button type="button" class="rm-complete-goal ${goal.completed ? 'done' : ''}" data-rm-action="toggle-goal" data-rm-goal="${escape(goal.id)}" ${!ready && !goal.completed ? 'disabled title="준비 항목을 모두 완료한 뒤 체크할 수 있어요"' : ''} aria-pressed="${goal.completed}"><span aria-hidden="true">${goal.completed ? '✓' : '○'}</span>${goal.completed ? '목표 완료 취소' : '목표 완료'}</button><button type="button" data-rm-action="edit-goal" data-rm-goal="${escape(goal.id)}">수정</button></div></article></div><section class="rm-branches ${selected ? '' : 'rm-branches-collapsed'}" id="rm-branches-${escape(goal.id)}" aria-label="${escape(goal.title)}의 준비 항목">${selected ? `<div class="rm-branch-heading"><h4>이 목표를 위한 준비</h4><button type="button" class="rm-text-button" data-rm-action="add-task" data-rm-goal="${escape(goal.id)}">+ 가지 추가</button></div>${goal.tasks.length ? `<ul class="rm-task-list">${goal.tasks.map(task => `<li><button type="button" class="rm-task-card ${task.completed ? 'done' : ''}" data-rm-action="open-task" data-rm-goal="${escape(goal.id)}" data-rm-task="${escape(task.id)}"><span class="rm-task-glyph rm-type-${escape(task.type)}" aria-hidden="true">${icon(task.type).glyph}</span><span class="rm-task-copy"><small>${icon(task.type).label}</small><strong>${escape(task.title)}</strong></span><span class="rm-task-status" aria-label="${task.completed ? '완료됨' : '진행 전'}">${task.completed ? '✓' : '○'}</span></button></li>`).join('')}</ul>` : `<button type="button" class="rm-empty-branch" data-rm-action="add-task" data-rm-goal="${escape(goal.id)}"><span aria-hidden="true">+</span><strong>준비할 일 하나 연결하기</strong><span>교수 연락 · 연구실 · 조건·자격 · 활동</span></button>`}` : `<button type="button" class="rm-expand-branches" data-rm-action="select-goal" data-rm-goal="${escape(goal.id)}">${goal.tasks.length ? `준비 항목 ${goal.tasks.length}개 펼치기` : '준비할 일 연결하기'}</button>`}</section></li>`;
  }

  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'rm-dialog';
    dialog.id = 'rm-dialog';
    document.body.append(dialog);
    dialog.addEventListener('close', () => queueMicrotask(restoreFocus));
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog();
    });
    return dialog;
  }
  function closeDialog() { if (dialog?.open) dialog.close(); }
  function showDialog(title, body, kind = '') {
    ensureDialog();
    if (!dialog.open) rememberFocus();
    dialog.className = `rm-dialog ${kind}`;
    dialog.innerHTML = `<div class="rm-dialog-header"><h2 id="rm-dialog-title">${escape(title)}</h2><button type="button" class="rm-dialog-close" data-rm-action="close-dialog" aria-label="닫기">×</button></div>${body}`;
    dialog.setAttribute('aria-labelledby', 'rm-dialog-title');
    if (!dialog.open) dialog.showModal();
    const initial = dialog.querySelector('input:not([type=hidden]),textarea,select,[data-rm-initial-focus]');
    initial?.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }
  const errorHTML = '<p class="rm-form-error" data-rm-error role="alert"></p>';
  const actionsHTML = label => `<div class="rm-form-actions"><button type="button" class="rm-secondary" data-rm-action="close-dialog">취소</button><button type="submit" class="rm-primary">${label}</button></div>`;

  function openGoalEditor(id, presetId) {
    const goal = id ? findGoal(id) : null;
    if (id && !goal) { announce('목표를 찾을 수 없어요.'); return; }
    const preset = presets[presetId];
    showDialog(goal ? '단기 목표 수정' : '다음 단기 목표', `<form id="rm-goal-form" novalidate><p class="rm-dialog-intro">지금의 관심에서 이어지는, 구체적인 목표 하나를 적어 보세요.</p><label class="rm-field-label" for="rm-goal-title">목표 이름 <span>필수</span></label><input id="rm-goal-title" name="title" maxlength="120" value="${escape(goal?.title || (preset ? starterTitle(presetId) : ''))}" placeholder="예: 관심 있는 연구실에 문의하기" required><label class="rm-field-label" for="rm-goal-notes">이 목표를 해보고 싶은 이유 <span>선택</span></label><textarea id="rm-goal-notes" name="notes" rows="3" maxlength="1200" placeholder="왜 궁금한지, 어디까지 해보고 싶은지 적어 보세요.">${escape(goal?.notes || '')}</textarea>${goal ? '' : `<label class="rm-field-label" for="rm-goal-preset">준비 항목 예시 추가 <span>선택</span></label><select id="rm-goal-preset" name="preset"><option value="">직접 하나씩 추가할게요</option>${Object.entries(presets).map(([key, value]) => `<option value="${key}" ${key === presetId ? 'selected' : ''}>${value.label} · 준비 ${value.tasks.length}개</option>`).join('')}</select><p class="rm-field-hint">선택한 예시만 저장할 때 추가돼요. 교수님·연구실 이름과 공식 링크는 직접 확인해 입력하세요.</p>`}${errorHTML}${actionsHTML(goal ? '변경 저장' : '목표 연결하기')}${goal ? `<button type="button" class="rm-delete-link" data-rm-action="delete-goal-confirm" data-rm-goal="${escape(goal.id)}">이 목표 삭제</button>` : ''}</form>`);
    if (!goal) {
      let suggestedTitle = preset ? starterTitle(presetId) : '';
      dialog.querySelector('#rm-goal-preset').addEventListener('change', event => {
        const input = dialog.querySelector('#rm-goal-title');
        if (!input.value.trim() || input.value === suggestedTitle) input.value = starterTitle(event.target.value);
        suggestedTitle = starterTitle(event.target.value);
      });
    }
    dialog.querySelector('#rm-goal-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = event.currentTarget;
      const title = form.elements.title.value.trim();
      const notes = form.elements.notes.value.trim();
      const chosen = goal ? goal.preset : form.elements.preset.value;
      const result = goal ? getStore().updateGoal(goal.id, { title, notes }) : getStore().addGoal({ title, notes, preset: chosen });
      if (!result.ok) { change(result, ''); return; }
      const goalId = goal?.id || result.goalId;
      activeGoalId = goalId;
      if (!goal && presets[chosen]) {
        let persisted = result.persisted;
        for (const task of presets[chosen].tasks) {
          const taskResult = getStore().addTask(goalId, task);
          if (!taskResult.ok) { change(result, '목표를 추가했어요.'); announce(taskResult.error); return; }
          persisted = persisted && taskResult.persisted;
        }
        result.persisted = persisted;
      }
      change(result, goal ? '목표를 수정했어요.' : '나의 다음 목표를 연결했어요.');
    });
  }

  function openSelfEditor() {
    const current = state();
    showDialog('지금의 나 기록하기', `<form id="rm-self-form"><p class="rm-dialog-intro">지금 관심 있는 것, 해본 것, 더 알아보고 싶은 것을 짧게 남겨 보세요.</p><label class="rm-field-label" for="rm-self-text">현재 나의 관심과 경험</label><textarea id="rm-self-text" name="currentSelf" rows="5" maxlength="600" placeholder="예: 수학을 좋아하고 작은 게임을 만들어 봤어요. 연구가 실제로 어떤 일인지 궁금해요.">${escape(current.currentSelf)}</textarea><p class="rm-field-hint">최대 600자 · 언제든 다시 쓸 수 있어요.</p>${errorHTML}${actionsHTML('기록 저장')}</form>`);
    dialog.querySelector('#rm-self-form').addEventListener('submit', event => { event.preventDefault(); change(getStore().setCurrentSelf(event.currentTarget.elements.currentSelf.value.trim()), '지금의 나를 기록했어요.'); });
  }

  function openTaskEditor(goalId, taskId) {
    const goal = findGoal(goalId);
    const task = taskId ? findTask(goalId, taskId) : null;
    if (!goal || (taskId && !task)) { announce('준비 항목을 찾을 수 없어요.'); return; }
    const taskType = task?.type || 'activity';
    showDialog(task ? '준비 항목 수정' : '목표에 가지 연결하기', `<form id="rm-task-form" novalidate><p class="rm-dialog-intro rm-parent-goal">${escape(goal.title)}</p><label class="rm-field-label" for="rm-task-type">어떤 준비인가요?</label><select id="rm-task-type" name="type">${Object.entries(types).map(([key, value]) => `<option value="${key}" ${taskType === key ? 'selected' : ''}>${value.label}</option>`).join('')}</select><label class="rm-field-label" for="rm-task-title"><span id="rm-task-title-label">${icon(taskType).title}</span><span>필수</span></label><input id="rm-task-title" name="title" maxlength="120" value="${escape(task?.title || '')}" placeholder="${escape(icon(taskType).placeholder)}" required><label class="rm-field-label" for="rm-task-notes">구체적인 내용 <span>선택</span></label><textarea id="rm-task-notes" name="notes" rows="4" maxlength="1200" placeholder="이름·소속, 문의할 내용, 준비 방법 등을 직접 확인하고 기록해 보세요.">${escape(task?.notes || '')}</textarea><label class="rm-field-label" for="rm-task-url">공식 페이지 링크 <span>선택</span></label><input id="rm-task-url" name="url" type="url" value="${escape(task?.url || '')}" placeholder="https://" inputmode="url"><p class="rm-field-hint">교수님·연구실·모집 안내 등 직접 확인한 공식 페이지를 연결하세요. http 또는 https 링크만 사용할 수 있어요.</p>${errorHTML}${actionsHTML(task ? '변경 저장' : '준비 항목 연결하기')}</form>`);
    dialog.querySelector('#rm-task-type').addEventListener('change', event => {
      const definition = icon(event.target.value);
      dialog.querySelector('#rm-task-title-label').textContent = definition.title;
      dialog.querySelector('#rm-task-title').placeholder = definition.placeholder;
    });
    dialog.querySelector('#rm-task-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = event.currentTarget;
      const input = { title: form.elements.title.value.trim(), type: form.elements.type.value, notes: form.elements.notes.value.trim(), url: form.elements.url.value.trim() };
      const result = task ? getStore().updateTask(goalId, task.id, input) : getStore().addTask(goalId, input);
      activeGoalId = goalId;
      change(result, task ? '준비 항목을 수정했어요.' : '목표에 새로운 준비를 연결했어요.');
    });
  }

  function openTask(goalId, taskId) {
    const goal = findGoal(goalId);
    const task = goal?.tasks.find(item => item.id === taskId);
    if (!task) { announce('준비 항목을 찾을 수 없어요.'); return; }
    const trigger = document.activeElement;
    activeGoalId = goalId;
    draw();
    const url = window.GinomeRoadmapModel.safeUrl(task.url);
    showDialog(task.title, `<div class="rm-task-detail"><div class="rm-task-detail-top"><span class="rm-task-type-pill"><span aria-hidden="true">${icon(task.type).glyph}</span>${icon(task.type).label}</span><span class="rm-status-pill ${task.completed ? 'done' : ''}">${task.completed ? '완료한 준비' : '준비 중'}</span></div><p class="rm-parent-goal">연결된 목표 · ${escape(goal.title)}</p><section class="rm-task-notes"><h3>나의 준비 내용</h3><p>${escape(task.notes || '아직 구체적인 내용이 없어요. 이름, 확인할 정보, 다음 행동을 기록해 보세요.')}</p></section>${url ? `<a class="rm-resource-link" href="${escape(url)}" target="_blank" rel="noopener noreferrer"><span>공식 페이지 열기</span><small>${escape(new URL(url).hostname)}</small></a>` : '<p class="rm-no-resource">확인한 공식 페이지가 있다면 내용 수정에서 연결할 수 있어요.</p>'}<div class="rm-form-actions"><button type="button" class="rm-secondary" data-rm-action="edit-task" data-rm-goal="${escape(goalId)}" data-rm-task="${escape(taskId)}">내용 수정</button><button type="button" class="rm-primary" data-rm-action="toggle-task" data-rm-goal="${escape(goalId)}" data-rm-task="${escape(taskId)}" data-rm-initial-focus>${task.completed ? '완료 취소' : '완료로 표시'}</button></div><button type="button" class="rm-delete-link" data-rm-action="delete-task-confirm" data-rm-goal="${escape(goalId)}" data-rm-task="${escape(taskId)}">이 준비 항목 삭제</button></div>`, 'rm-task-detail-dialog');
    rememberFocus(trigger);
  }

  function confirmDeletion(goalId, taskId) {
    const goal = findGoal(goalId);
    const task = taskId ? findTask(goalId, taskId) : null;
    if (!goal || (taskId && !task)) return;
    showDialog(task ? '준비 항목을 삭제할까요?' : '이 목표를 삭제할까요?', `<p class="rm-dialog-intro"><strong>${escape(task?.title || goal.title)}</strong><br>${task ? '이 준비 항목과 작성한 내용이 삭제돼요.' : `목표와 연결된 준비 항목 ${goal.tasks.length}개가 함께 삭제돼요.`}</p><div class="rm-form-actions"><button type="button" class="rm-secondary" data-rm-action="close-dialog" data-rm-initial-focus>취소</button><button type="button" class="rm-danger" data-rm-action="${task ? 'delete-task' : 'delete-goal'}" data-rm-goal="${escape(goalId)}" ${task ? `data-rm-task="${escape(taskId)}"` : ''}>삭제하기</button></div>`);
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-rm-action]');
    if (!button) return;
    const goalId = button.dataset.rmGoal;
    const taskId = button.dataset.rmTask;
    switch (button.dataset.rmAction) {
      case 'add-goal': openGoalEditor(); break;
      case 'edit-goal': openGoalEditor(goalId); break;
      case 'example': openGoalEditor(undefined, 'research'); break;
      case 'starter': openGoalEditor(undefined, button.dataset.rmPreset); break;
      case 'edit-self': openSelfEditor(); break;
      case 'select-goal': activeGoalId = goalId; draw(); document.querySelector(`[data-rm-action="select-goal"][data-rm-goal="${CSS.escape(goalId)}"]`)?.focus({ preventScroll: true }); break;
      case 'add-task': openTaskEditor(goalId); break;
      case 'edit-task': openTaskEditor(goalId, taskId); break;
      case 'open-task': openTask(goalId, taskId); break;
      case 'close-dialog': closeDialog(); break;
      case 'toggle-task': change(getStore().toggleTask(goalId, taskId), findTask(goalId, taskId)?.completed ? '준비 항목을 완료로 기록했어요.' : '완료 표시를 취소했어요.'); break;
      case 'toggle-goal': change(getStore().toggleGoal(goalId), findGoal(goalId)?.completed ? '목표를 완료로 기록했어요.' : '목표 완료 표시를 취소했어요.'); break;
      case 'delete-goal-confirm': confirmDeletion(goalId); break;
      case 'delete-task-confirm': confirmDeletion(goalId, taskId); break;
      case 'delete-goal': change(getStore().deleteGoal(goalId), '목표를 삭제했어요.'); break;
      case 'delete-task': change(getStore().deleteTask(goalId, taskId), '준비 항목을 삭제했어요.'); break;
    }
  });
  window.GinomeRoadmap = { draw, openGoalEditor, openTask, summary };
})();
