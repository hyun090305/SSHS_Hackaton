(() => {
  'use strict';
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  let overlay = null;
  let step = 0;
  let draft = { name: '', interests: [], question: '' };
  let submitting = false;
  const titles = ['어떻게 불러드릴까요?', '지금 마음이 가는 관심은?', '지금의 생각을 남겨요.'];
  const descriptions = ['실명 대신 편하게 사용할 이름도 좋아요.', '잘하는 것보다 궁금한 것을 골라 보세요. 나중에 바꿀 수 있어요.', '아직 답을 몰라도 괜찮아요. 탐색하면서 생각을 이어 가면 돼요.'];
  const interests = () => (window.GYEOL_DATA?.nodes || []).filter(node => node.kind === 'interest');

  function remember() {
    if (!overlay) return;
    const name = overlay.querySelector('#onboarding-name');
    const question = overlay.querySelector('#onboarding-question');
    if (name) draft.name = name.value;
    if (question) draft.question = question.value;
  }

  function close() {
    overlay?.remove();
    overlay = null;
    document.body.classList.remove('onboarding-open');
  }

  function finish(profile) {
    if (submitting) return;
    submitting = true;
    try {
      const persisted = window.GyeolProgress.createProfile(profile);
      close();
      document.dispatchEvent(new CustomEvent('ginome:home'));
      if (!persisted) {
        const message = document.createElement('p');
        message.className = 'onboarding-storage-note';
        message.setAttribute('role', 'status');
        message.textContent = '브라우저 저장이 제한되어 프로필은 현재 화면에서만 유지돼요.';
        document.body.append(message);
        setTimeout(() => message.remove(), 6500);
      }
    } catch {
      const error = overlay?.querySelector('#onboarding-error');
      if (error) error.textContent = '프로필을 만들지 못했어요. 잠시 후 다시 시도해 주세요.';
    } finally {
      submitting = false;
    }
  }

  function render() {
    const body = step === 0
      ? `<label class="onboarding-label" for="onboarding-name">닉네임 <span>필수</span></label><input id="onboarding-name" name="nickname" type="text" maxlength="24" autocomplete="nickname" placeholder="나를 부를 이름" value="${escape(draft.name)}" required aria-describedby="onboarding-name-hint onboarding-error"><p class="onboarding-field-hint" id="onboarding-name-hint">최대 24자 · 내 공간에 표시되는 이름이에요.</p>`
      : step === 1
        ? `<div class="onboarding-interest-heading"><span id="onboarding-interest-label">나의 관심사</span><span id="onboarding-interest-count" aria-live="polite">${draft.interests.length} / 5 선택</span></div><div class="onboarding-interest-grid" role="group" aria-labelledby="onboarding-interest-label">${interests().map(node => `<button class="onboarding-interest ${draft.interests.includes(node.id) ? 'selected' : ''}" type="button" data-onboarding-interest="${escape(node.id)}" aria-pressed="${draft.interests.includes(node.id)}"><span class="onboarding-interest-glyph" aria-hidden="true">${escape(node.glyph)}</span><span><strong>${escape(node.title)}</strong><small>${escape(node.subtitle)}</small></span><span class="onboarding-interest-check" aria-hidden="true">${draft.interests.includes(node.id) ? '✓' : '+'}</span></button>`).join('')}</div><p class="onboarding-field-hint">1개부터 5개까지 선택할 수 있어요. 선택한 관심에서 탐색을 시작해요.</p>`
        : `<label class="onboarding-label" for="onboarding-question">요즘 궁금하거나 해보고 싶은 것 <span>선택</span></label><textarea id="onboarding-question" name="question" maxlength="600" rows="5" placeholder="예: 수학을 좋아하는데, 이 관심으로 어떤 일을 해볼 수 있을까?" aria-describedby="onboarding-question-hint">${escape(draft.question)}</textarea><p class="onboarding-field-hint" id="onboarding-question-hint">최대 600자 · 비워 두고 시작해도 괜찮아요.</p><div class="onboarding-summary"><span class="onboarding-summary-avatar" aria-hidden="true">${escape(draft.name.trim().slice(0, 1) || '나')}</span><div><strong>${escape(draft.name.trim())}님의 공간</strong><span>${draft.interests.map(id => interests().find(node => node.id === id)?.title).filter(Boolean).map(escape).join(' · ')}</span></div></div>`;

    overlay.innerHTML = `<aside class="onboarding-brand-panel"><div class="onboarding-brand"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 7v18M7 16h10l8-9m-8 9 8 9"/><circle cx="7" cy="7" r="2.5"/><circle cx="25" cy="7" r="2.5"/><circle cx="25" cy="25" r="2.5"/></svg><span>GINOME<br>PROJECT</span></div><div class="onboarding-brand-copy"><span class="onboarding-eyebrow">YOUR PERSONAL EXPLORATION SPACE</span><h1>내 관심과 경험이<br>쌓이는 나의 공간.</h1><p>궁금한 것을 탐색하고,<br>작게 시도하고, 생각을 기록하세요.<br>나만의 다음 방향이 만들어져요.</p></div><div class="onboarding-network" aria-hidden="true"><svg viewBox="0 0 400 260"><g fill="none" stroke="#749174" stroke-width="1.3"><ellipse cx="201" cy="130" rx="128" ry="85" stroke-dasharray="3 6" opacity=".5"/><path d="M201 130 84 69M201 130 312 64M201 130 305 205M201 130 94 204M84 69 312 64M94 204 305 205"/></g><circle cx="201" cy="130" r="42" fill="#cde8b3"/><circle cx="84" cy="69" r="28" fill="#36513c" stroke="#6f8b68"/><circle cx="312" cy="64" r="25" fill="#36513c" stroke="#6f8b68"/><circle cx="305" cy="205" r="31" fill="#36513c" stroke="#6f8b68"/><circle cx="94" cy="204" r="24" fill="#36513c" stroke="#6f8b68"/><g text-anchor="middle" dominant-baseline="central" font-size="15" fill="#cddcc5"><text x="84" y="69">관심</text><text x="312" y="64">경험</text><text x="305" y="205">다음 시도</text><text x="94" y="204">기록</text><text x="201" y="130" fill="#29412b" font-size="23">나</text></g></svg></div><p class="onboarding-brand-bottom">GINOME PROJECT · Inspired by ginomai</p></aside><div class="onboarding-form-panel"><div class="onboarding-form-content"><ol class="onboarding-steps" aria-label="내 공간 만들기 단계">${['이름', '관심', '질문'].map((label, index) => `<li class="${index === step ? 'current' : index < step ? 'complete' : ''}" ${index === step ? 'aria-current="step"' : ''}><span>${index < step ? '✓' : index + 1}</span>${label}</li>`).join('')}</ol><span class="onboarding-eyebrow">내 공간 만들기</span><h2 id="onboarding-title">${titles[step]}</h2><p class="onboarding-description">${descriptions[step]}</p><form id="onboarding-form" novalidate>${body}<p id="onboarding-error" class="onboarding-error" role="alert"></p><div class="onboarding-actions">${step ? '<button type="button" class="onboarding-back" id="onboarding-back">이전</button>' : ''}<button class="onboarding-next" type="submit" ${step === 1 && !draft.interests.length ? 'disabled' : ''}>${step === 2 ? '내 홈 시작하기' : '다음'}</button></div></form><div class="onboarding-demo"><span>먼저 경험해 보고 싶다면</span><button type="button" id="onboarding-demo">데모로 둘러보기</button></div><p class="onboarding-privacy">이 브라우저에 저장되는 데모 프로필입니다.<br>계정 가입·기기 간 동기화는 아직 제공하지 않습니다.</p></div></div>`;

    overlay.querySelector('#onboarding-form').addEventListener('submit', event => {
      event.preventDefault();
      remember();
      if (step === 0 && !draft.name.trim()) {
        overlay.querySelector('#onboarding-error').textContent = '사용할 닉네임을 입력해 주세요.';
        overlay.querySelector('#onboarding-name').focus();
        return;
      }
      if (step === 1 && !draft.interests.length) return;
      if (step < 2) { step++; render(); }
      else finish({ name: draft.name.trim().slice(0, 24), interests: [...draft.interests], question: draft.question.trim().slice(0, 600) });
    });
    overlay.querySelector('#onboarding-back')?.addEventListener('click', () => { remember(); step--; render(); });
    overlay.querySelector('#onboarding-demo').addEventListener('click', () => finish({ name: '탐색자', interests: ['math', 'making'], question: '' }));
    overlay.querySelectorAll('[data-onboarding-interest]').forEach(button => button.addEventListener('click', () => {
      const id = button.dataset.onboardingInterest;
      const selected = draft.interests.includes(id);
      if (!selected && draft.interests.length === 5) { overlay.querySelector('#onboarding-error').textContent = '관심사는 최대 5개까지 고를 수 있어요.'; return; }
      draft.interests = selected ? draft.interests.filter(value => value !== id) : [...draft.interests, id];
      button.classList.toggle('selected', !selected);
      button.setAttribute('aria-pressed', String(!selected));
      button.querySelector('.onboarding-interest-check').textContent = selected ? '+' : '✓';
      overlay.querySelector('#onboarding-interest-count').textContent = `${draft.interests.length} / 5 선택`;
      overlay.querySelector('#onboarding-error').textContent = '';
      overlay.querySelector('.onboarding-next').disabled = !draft.interests.length;
    }));
    const focusTarget = overlay.querySelector(step === 0 ? '#onboarding-name' : step === 1 ? '[data-onboarding-interest]' : '#onboarding-question');
    focusTarget?.focus({ preventScroll: true });
    overlay.scrollTop = 0;
  }

  function open() {
    if (overlay || !window.GyeolProgress) return;
    step = 0;
    draft = { name: '', interests: [], question: '' };
    overlay = document.createElement('section');
    overlay.className = 'ginome-onboarding';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'onboarding-title');
    document.body.classList.add('onboarding-open');
    document.body.append(overlay);
    render();
  }
  window.GinomeOnboarding = { open };
  function initialize() { if (window.GyeolProgress && !window.GyeolProgress.hasProfile()) open(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
