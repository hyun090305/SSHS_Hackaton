(() => {
  'use strict';

  const profile = {
    name: '예비 수학도',
    major: '수학과',
    interests: ['math', 'making', 'robot'],
    question: '수학을 좋아하는 내가, 무엇을 해볼 수 있을까?'
  };
  const task = (id, type, title, notes) => ({id, type, title, notes, url:'', completed:false});
  const roadmap = {
    version: 1,
    currentSelf: '수학과 진학 예정 · 입시를 마친 나. 수학을 실제 문제와 연결하는 활동을 찾아보는 중.',
    goals: [
      {
        id:'demo-foundation', title:'입학 전 · 수학과 코딩 연결하기', horizon:'입학 전', preset:'', completed:false,
        notes:'익숙한 수학을 작은 실험으로 옮겨 본다. 활동이 잘 맞는지 알아보는 첫 단계다.',
        tasks:[
          task('demo-foundation-plot','activity','벡터와 행렬로 그림 바꾸기','선형대수학의 벡터와 행렬을 살펴보고, 2차원 그림의 회전·확대 변환을 파이썬으로 비교한다.'),
          task('demo-foundation-led','activity','아두이노 조도계 만들기','조도 센서로 밝기를 읽고 값의 변화를 관찰한다. 장비가 없다면 가상 회로 시뮬레이터로 먼저 실험한다.'),
          task('demo-foundation-note','custom','재미있었던 문제 기록하기','그래프 그리기와 만들기 중 더 궁금했던 장면을 비교한다. 다음에 바꿔 보고 싶은 변수 하나를 정한다.')
        ]
      },
      {
        id:'demo-project', title:'1학년 · 센서 데이터 프로젝트', horizon:'1학년', preset:'', completed:false,
        notes:'수학·만들기·로봇을 연결해, 불규칙한 데이터를 다루는 작은 결과물을 만든다.',
        tasks:[
          task('demo-project-team','activity','메이커 동아리 체험하기','교내 동아리 소개와 공개 활동을 살펴보고, 센서나 로봇을 다루는 체험에 참여한다. 실제 모집 여부는 학교 공지에서 확인한다.'),
          task('demo-project-signal','activity','센서 신호의 잡음 줄이기','직접 모으거나 공개된 센서 데이터에 이동평균을 적용한다. 원래 신호와 처리한 신호를 같은 그래프에서 비교한다.'),
          task('demo-project-report','custom','작은 실험 발표하기','처리 전후의 오차와 지연을 비교한 그래프를 만든다. 어떤 상황에서 더 나아졌는지, 한계는 무엇인지 짧게 설명한다.')
        ]
      },
      {
        id:'demo-research', title:'2학년 이후 · 연구 경험 쌓기', horizon:'2학년 이후', preset:'', completed:false,
        notes:'활동을 통해 생긴 질문을 바탕으로 연구 분야를 살펴본다. 실제 연구 참여 조건은 각 학교의 공식 안내를 확인한다.',
        tasks:[
          task('demo-research-lab','lab','수학·데이터 연구 분야 비교하기','소속 대학의 공식 학과·연구실 페이지에서 수학적 모델링, 최적화, 데이터 분석 주제를 비교하고 관심 있는 질문을 정리한다.'),
          task('demo-research-professor','professor','교수님께 질문할 자료 준비하기','관심 주제와 직접 해본 프로젝트를 한 장으로 정리한다. 공식 연락처와 상담 안내를 확인하고 구체적인 질문을 준비한다.'),
          task('demo-research-requirement','requirement','연구 참여 준비 확인하기','학부 연구 프로그램의 공식 모집 요건과 필요한 선수 과목을 확인한다. 아직 부족한 부분을 다음 학기 계획에 연결한다.')
        ]
      }
    ]
  };
  const steps = [
    {node:'math', title:'수학이 익숙한 나에서 시작해요.', text:'선형대수학의 벡터와 행렬로 2차원 그림을 회전하고 확대해 봐요. 좋아하던 수학에서 출발해, 직접 만드는 활동으로 이어집니다.', next:'파이썬으로 연결해 보기'},
    {node:'making', title:'직접 만들면, 수학이 도구가 돼요.', text:'파이썬 미니 프로젝트로 그림을 움직이고 데이터를 그려 봐요. 식이 눈에 보이는 결과물이 됩니다. 다음에는 조금 낯선 센서를 만나볼까요?', next:'센서 활동과의 연결 보기'},
    {node:'robot', title:'낯선 센서에서, 새로운 질문을 발견해요.', text:'아두이노 조도계로 주변의 밝기를 읽어 봐요. 실제 측정값은 매번 조금씩 달라져요. 이 변화를 설명하고 싶어질 때, 수학과 데이터가 연결됩니다.', next:'데이터로 확장해 보기'},
    {node:'data', title:'활동을 거쳐, 새로운 조합을 발견해요.', text:'직접 측정한 값이나 공개 데이터를 시각화해요. 선형대수학 × 파이썬 × 센서 실험이 데이터 분석과 수학적 모델링이라는 새로운 가능성으로 이어집니다.', next:'가상 선배의 경로 보기'}
  ];
  let currentStep = 0;
  let hasStarted = false;
  let changedDirection = false;
  let characterRenderer = null;
  const $ = selector => document.querySelector(selector);
  const emit = (type, detail) => document.dispatchEvent(new CustomEvent(type, {detail}));
  function navigate(tab, node) {
    emit('ginome:demo-navigate', {tab, ...(node ? {node} : {})});
  }
  function navigateStep() {
    if (currentStep < 4) navigate('map', steps[currentStep].node);
    else if (currentStep === 4) navigate('saved');
    else navigate('roadmap');
  }
  function start() {
    hasStarted = true;
    currentStep = 0;
    navigateStep();
  }
  function next() {
    hasStarted = true;
    currentStep = Math.min(5, currentStep + 1);
    navigateStep();
  }
  function back() {
    if (currentStep === 0) return navigate('profile');
    currentStep -= 1;
    navigateStep();
  }
  function goTo(tab){
    if(tab==='profile'){navigate('profile');return;}
    hasStarted=true;
    currentStep=tab==='map'?Math.min(currentStep,3):tab==='saved'?4:5;
    navigateStep();
  }
  function reset() {
    currentStep = 0;
    hasStarted = false;
    if (changedDirection) {
      changedDirection = false;
      emit('ginome:demo-direction', {directionChanged:false});
    }
    emit('ginome:demo-reset', {});
    navigate('profile');
  }
  function toggleDirection() {
    changedDirection = !changedDirection;
    emit('ginome:demo-direction', {directionChanged:changedDirection});
    return changedDirection;
  }
  function drawHome(characterSvgFn) {
    const target = $('#profile-view');
    if (!target) return;
    if (typeof characterSvgFn === 'function') characterRenderer = characterSvgFn;
    const character = characterRenderer ? characterRenderer(1) : '<span class="demo-character-fallback" aria-hidden="true">✳</span>';
    const progress = hasStarted ? Math.min(6,currentStep + 1) : 0;
    target.innerHTML = `<div class="home-shell demo-home">
      <div class="home-heading"><div><span class="home-eyebrow">BEFORE CAMPUS · 수학과</span><h2>좋아하는 수학, 그다음은?</h2></div><span class="demo-example-label">고정 인물로 보는 데모</span></div>
      <div class="home-board">
        <section class="character-card" aria-label="데모 인물 예비 수학도">
          <div class="character-stage">${character}<span class="character-class">입학 전 · 새로운 가능성을 찾는 중</span></div>
          <div class="character-identity"><h3>예비 수학도</h3><span class="level-badge">수학과</span></div>
          <div class="character-xp"><span>이야기 진행</span><span>${progress} / 6</span></div>
          <div class="character-track" role="progressbar" aria-label="데모 이야기 진행" aria-valuemin="0" aria-valuemax="6" aria-valuenow="${progress}"><span style="width:${progress / 6 * 100}%"></span></div>
          <div class="character-interests"><span>수학</span><span>만들기</span><span>로봇</span></div>
        </section>
        <section class="next-step-card" aria-label="데모 시작">
          <span class="home-eyebrow">MY NEXT POSSIBILITY</span><h3>시간은 생겼는데,<br>뭘 해보면 좋을까?</h3>
          <p>작은 활동 하나에서 시작해요.<br>낯선 분야와 연결되고, 내 다음 계획이 됩니다.</p>
          <div class="next-task"><span aria-hidden="true">↗</span><strong>${hasStarted ? '발견하던 가능성을 계속 이어봐요.' : '선형대수학에서 시작해, 한 걸음.'}</strong></div>
          <button type="button" class="home-primary" data-demo-action="${hasStarted ? 'resume' : 'start'}">${hasStarted ? '이어서 둘러보기' : '나의 가능성 따라가 보기'} <span aria-hidden="true">→</span></button>
          <span class="home-quiet">입력 없이, 준비된 이야기를 따라가요.</span>
        </section>
      </div>
      <div class="home-question"><span>지금 나의 질문</span><strong>수학을 좋아하는 내가, 무엇을 해볼 수 있을까?</strong><span aria-hidden="true">✳</span></div>
      <div class="demo-home-path"><span class="demo-path-icon" aria-hidden="true">⌁</span><div><strong>활동에서 발견한 가능성이, 내 지도가 돼요.</strong><p>구체적인 활동 → 분야의 조합 → 가상 선배 경로 → 바뀔 수 있는 장기 목표</p></div></div>
    </div>`;
  }
  function drawGuide() {
    const target = $('#map-view');
    if (!target) return;
    let guide = target.querySelector('.demo-guide');
    if (!guide) {
      guide = document.createElement('section');
      guide.className = 'demo-guide';
      guide.setAttribute('aria-label','가능성 탐색 안내');
      target.appendChild(guide);
    }
    const index = Math.min(currentStep,3), step = steps[index];
    guide.innerHTML = `<div class="demo-guide-top"><span class="demo-guide-step">가능성 탐색 · ${index + 1} / 4</span><div class="demo-guide-progress" aria-hidden="true">${steps.map((_,i)=>`<span class="${i === index ? 'is-active' : i < index ? 'is-done' : ''}"></span>`).join('')}</div></div><h3>${step.title}</h3><p>${step.text}</p><div class="demo-guide-actions"><small class="demo-action-hint">준비된 활동을 한 단계씩 따라가요.</small><button type="button" class="demo-back" data-demo-action="back">${index ? '이전' : '내 홈'}</button><button type="button" class="demo-next" data-demo-action="next">${step.next} <span aria-hidden="true">→</span></button></div>`;
  }
  const seniors = [
    {number:'01',title:'수학 × 데이터',subtitle:'작은 그래프에서, 데이터의 패턴으로.',path:['입학 전 · 파이썬으로 함수 시각화','1학년 · 공개 데이터 분석 프로젝트','2학년 · 확률·통계와 최적화 학습','그다음 · 데이터 분석 연구 탐색'],reflection:'센서 실험에서 데이터가 고르지 않다는 걸 봤어요. 왜 이런 패턴이 생기는지 궁금해져서 분석 프로젝트를 시작했어요.',possibility:'데이터 분석 · 통계 모델링'},
    {number:'02',title:'수학 × 공학',subtitle:'움직이는 물건을 만들다, 모델을 찾다.',path:['입학 전 · 센서와 LED 가상 실험','1학년 · 로봇·메이커 동아리 체험','2학년 · 미분방정식과 제어 프로젝트','그다음 · 수학적 모델링 연구 탐색'],reflection:'원하는 대로 움직이지 않는 로봇을 보며 식을 다시 세웠어요. 실제 움직임을 설명하는 수학이 좋아졌어요.',possibility:'제어 · 시뮬레이션 · 수학적 모델링'},
    {number:'03',title:'수학 × 교육',subtitle:'내가 이해한 수학을, 다른 사람이 만날 수 있게.',path:['입학 전 · 함수 그래프 설명 자료 만들기','1학년 · 수학 학습 멘토링 활동','2학년 · 상호작용 학습 도구 제작','그다음 · 수학교육·학습 경험 탐색'],reflection:'공식을 설명하는 것보다 직접 그래프를 움직이게 했을 때 이해가 잘 됐어요. 배우는 경험 자체를 만들어 보고 싶어졌어요.',possibility:'수학교육 · 학습 도구 설계'}
  ];
  function drawSeniors() {
    const target = $('#saved-view');
    if (!target) return;
    target.innerHTML = `<div class="demo-seniors-shell"><div class="home-heading"><div><span class="home-eyebrow">POSSIBLE PATHS · 05 / 06</span><h2>같은 전공, 서로 다른 다음 장면.</h2></div><span class="demo-example-label">가상 선배 경로</span></div><p class="demo-seniors-intro">수학과에서 시작해도, 해본 활동에 따라 이어지는 분야는 달라져요.<br>아래 인물과 경험은 서비스 시연을 위해 만든 가상 사례입니다.</p><div class="demo-seniors-list">${seniors.map(senior=>`<article class="demo-senior-path"><div class="demo-senior-heading"><span class="demo-senior-number">${senior.number}</span><div><span class="demo-example-label">가상 선배 경로</span><h3>${senior.title}</h3><p>${senior.subtitle}</p></div></div><ol class="demo-senior-timeline">${senior.path.map(item=>`<li>${item}</li>`).join('')}</ol><blockquote>“${senior.reflection}”</blockquote><div class="demo-senior-outcome"><span>이어질 수 있는 분야</span><strong>${senior.possibility}</strong></div></article>`).join('')}</div><div class="demo-seniors-footer"><p>경로는 정답이 아니에요. 경험이 쌓이면 방향도 달라질 수 있어요.</p><div class="demo-guide-actions"><button type="button" class="demo-back" data-demo-action="back">활동으로 돌아가기</button><button type="button" class="demo-next" data-demo-action="roadmap">내 마인드맵 보기 <span aria-hidden="true">→</span></button></div></div></div>`;
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest?.('[data-demo-action]');
    if (!trigger) return;
    switch (trigger.dataset.demoAction) {
      case 'welcome':
        document.querySelectorAll('.demo-welcome').forEach(el=>el.remove());
        document.body.classList.remove('onboarding-open');
        navigate('profile');
        break;
      case 'start': start(); break;
      case 'resume': navigateStep(); break;
      case 'next': next(); break;
      case 'back': back(); break;
      case 'senior': hasStarted=true; currentStep=4; navigateStep(); break;
      case 'roadmap': hasStarted=true; currentStep=5; navigateStep(); break;
      case 'direction': toggleDirection(); break;
      case 'reset': reset(); break;
    }
  });
  window.GinomeDemo = {
    active:true, profile, roadmap, drawHome, drawGuide, drawSeniors,
    start, next, back, reset, toggleDirection, goTo,
    get step() { return currentStep; },
    get started() { return hasStarted; },
    get directionChanged() { return changedDirection; }
  };
  document.body.classList.add('demo-mode');
})();
