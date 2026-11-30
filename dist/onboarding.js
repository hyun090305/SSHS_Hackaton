(() => {
  'use strict';
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  let overlay = null, step = 0, submitting = false;
  let draft = { name: '', major: '', question: '' };
  const directions = [
    ['01', '전공 미리 맛보기', '첫 전공 수업을 가볍게 준비해보고 싶어요.'],
    ['02', '작은 프로젝트', '전공과 관련된 작은 결과물을 만들어보고 싶어요.'],
    ['03', '연구실 알아보기', '어떤 연구를 하는 교수님과 연구실이 있는지 알고 싶어요.'],
    ['04', '공모전·활동', '지금 참여할 수 있는 활동을 찾아보고 싶어요.'],
  ];
  function remember() {
    for (const key of ['name','major','question']) {
      const field = overlay?.querySelector(`#onboarding-${key}`);
      if (field) draft[key] = field.value;
    }
  }
  function finish(profile) {
    if (submitting) return;
    submitting = true;
    try {
      const persisted = window.GyeolProgress.createProfile(profile);
      overlay?.remove();overlay = null;document.body.classList.remove('onboarding-open');
      document.dispatchEvent(new CustomEvent('ginome:home'));
      if (!persisted) document.dispatchEvent(new CustomEvent('gyeol:toast', {detail:'브라우저 저장이 제한되어 프로필은 현재 화면에서만 유지돼요.'}));
    } catch {
      const error = overlay?.querySelector('#onboarding-error');
      if (error) error.textContent = '프로필을 만들지 못했어요. 다시 시도해 주세요.';
    } finally { submitting = false; }
  }
  function submitProfile() {
    finish({name:draft.name.trim(),major:draft.major.trim(),question:draft.question.trim(),interests:window.GyeolProgressModel.majorInterests(draft.major)});
  }
  function render() {
    const body = step === 0
      ? `<label class="onboarding-label" for="onboarding-major">진학 예정 학과</label><input id="onboarding-major" type="text" maxlength="80" placeholder="예: 컴퓨터공학과, 수학과, 경영학과" value="${escape(draft.major)}" required aria-describedby="onboarding-error"><label class="onboarding-label onboarding-name-label" for="onboarding-name">불리고 싶은 이름</label><input id="onboarding-name" name="nickname" type="text" maxlength="24" autocomplete="nickname" placeholder="내 공간에서 사용할 닉네임" value="${escape(draft.name)}" required><p class="onboarding-field-hint">학교 이름이나 자세한 개인정보는 필요 없어요.</p>`
      : `<div class="onboarding-interest-grid">${directions.map(([number,title,question])=>`<button class="onboarding-interest ${draft.question===question?'selected':''}" type="button" data-direction="${number}" aria-pressed="${draft.question===question}"><span class="onboarding-direction-number" aria-hidden="true">${number}</span><strong>${title}</strong></button>`).join('')}</div><label class="onboarding-label" for="onboarding-question">직접 적어도 좋아요 <span>선택</span></label><textarea id="onboarding-question" maxlength="600" rows="3" placeholder="아직 잘 모르겠다면 비워두고 시작해도 괜찮아요.">${escape(draft.question)}</textarea><p class="onboarding-field-hint">고른 방향은 언제든 바꿀 수 있어요.</p>`;
    overlay.innerHTML = `<aside class="onboarding-brand-panel"><div class="onboarding-brand"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 7v18M7 16h10l8-9m-8 9 8 9"/><circle cx="7" cy="7" r="2.5"/><circle cx="25" cy="7" r="2.5"/><circle cx="25" cy="25" r="2.5"/></svg><span>GINOME<br>PROJECT</span></div><div class="onboarding-brand-copy"><span class="onboarding-eyebrow">BEFORE CAMPUS, AFTER EXAMS</span><h1>전공은 정했고,<br>이제 뭘 해볼까?</h1><p>입학 전 남은 시간,<br>해보고 싶은 일을 찾고<br>나만의 다음 한 걸음을 만들어보세요.</p></div><div class="onboarding-network" aria-hidden="true"><svg viewBox="0 0 400 260"><g fill="none" stroke="#749174" stroke-width="1.3"><path d="M72 160H195L320 92M195 160V218M195 160V70"/><circle cx="72" cy="160" r="44" fill="#cde8b3"/><circle cx="195" cy="160" r="30" fill="#36513c"/><circle cx="320" cy="92" r="34" fill="#36513c"/><circle cx="195" cy="70" r="21" fill="#36513c"/><circle cx="195" cy="218" r="20" fill="#36513c"/></g><g text-anchor="middle" dominant-baseline="central" font-size="14" fill="#cddcc5"><text x="72" y="160" fill="#29412b" font-size="22">나</text><text x="195" y="160">첫 시도</text><text x="320" y="92">다음 목표</text><text x="195" y="70">연구</text><text x="195" y="218">활동</text></g></svg></div><p class="onboarding-brand-bottom">GINOME PROJECT · Inspired by ginomai</p></aside><div class="onboarding-form-panel"><div class="onboarding-form-content"><ol class="onboarding-steps" aria-label="내 공간 만들기 단계">${['학과와 이름','첫 방향'].map((label,index)=>`<li class="${index===step?'current':index<step?'complete':''}" ${index===step?'aria-current="step"':''}><span>${index<step?'✓':index+1}</span>${label}</li>`).join('')}</ol><span class="onboarding-eyebrow">${step===0?'나의 출발점':escape(draft.major)+' · 입학 전'}</span><h2 id="onboarding-title">${step===0?'어느 학과로 갈 예정인가요?':'어떤 것부터 해보고 싶나요?'}</h2><p class="onboarding-description">${step===0?'정해둔 전공에서 시작해, 내가 할 수 있는 일을 찾아요.':'지금 마음이 가는 쪽을 하나 골라보세요.'}</p><form id="onboarding-form" novalidate>${body}<p id="onboarding-error" class="onboarding-error" role="alert"></p><div class="onboarding-actions">${step?'<button type="button" class="onboarding-back" id="onboarding-back">이전</button>':''}<button class="onboarding-next" type="submit">${step?'내 공간 시작하기':'다음'}</button></div></form>${step===0?'<div class="onboarding-demo"><button type="button" id="onboarding-demo">먼저 데모로 둘러보기</button></div>':''}<p class="onboarding-privacy">이 브라우저에 저장되는 데모 프로필입니다.<br>계정 가입·기기 간 동기화는 아직 제공하지 않습니다.</p></div></div>`;
    overlay.querySelector('#onboarding-form').addEventListener('submit',event=>{
      event.preventDefault();remember();
      if (step===0) {
        const missing = !draft.major.trim()?'major':!draft.name.trim()?'name':null;
        if(missing){overlay.querySelector('#onboarding-error').textContent=missing==='major'?'진학 예정 학과를 입력해 주세요.':'사용할 닉네임을 입력해 주세요.';overlay.querySelector(`#onboarding-${missing}`).focus();return;}
        step=1;render();
      } else submitProfile();
    });
    overlay.querySelector('#onboarding-back')?.addEventListener('click',()=>{remember();step=0;render();});
    overlay.querySelector('#onboarding-demo')?.addEventListener('click',()=>finish({name:'탐색자',major:'수학과',question:'',interests:window.GyeolProgressModel.majorInterests('수학과')}));
    overlay.querySelectorAll('[data-direction]').forEach(button=>button.addEventListener('click',()=>{
      draft.question=directions.find(([id])=>id===button.dataset.direction)[2];
      overlay.querySelector('#onboarding-question').value=draft.question;
      overlay.querySelectorAll('[data-direction]').forEach(item=>{item.classList.toggle('selected',item===button);item.setAttribute('aria-pressed',String(item===button));});
    }));
    overlay.querySelector('#onboarding-question')?.addEventListener('input',event=>{
      draft.question=event.target.value;
      overlay.querySelectorAll('[data-direction]').forEach(item=>{const chosen=directions.find(([id])=>id===item.dataset.direction)[2]===draft.question;item.classList.toggle('selected',chosen);item.setAttribute('aria-pressed',String(chosen));});
    });
    overlay.querySelector(step===0?'#onboarding-major':'[data-direction]')?.focus({preventScroll:true});overlay.scrollTop=0;
  }
  function open() {
    if(overlay || !window.GyeolProgress)return;
    const existing=window.GyeolProgress.profile();
    draft={name:existing.name||'',major:existing.major||'',question:existing.question||''};step=0;
    overlay=document.createElement('section');overlay.className='ginome-onboarding';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','onboarding-title');document.body.classList.add('onboarding-open');document.body.append(overlay);render();
  }
  window.GinomeOnboarding={open};
  function initialize(){if(window.GyeolProgress&&(!window.GyeolProgress.hasProfile()||!window.GyeolProgress.profile().major))open();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();
})();
