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
    const fallback = document.querySelector('.rm-node-goal.is-selected') || document.querySelector('[data-rm-action="add-goal"]');
    const visible = target?.getClientRects().length ? target : fallback;
    if (visible?.getClientRects().length) visible.focus({ preventScroll: true });
  }
  const announce = text => document.dispatchEvent(new CustomEvent('gyeol:toast', { detail: text }));
  function getStore() {
    if (!store) store = window.GinomeRoadmapModel.createStore(window.GinomeDemo?.active ? {storage:{getItem:()=>JSON.stringify(window.GinomeDemo.roadmap),setItem:()=>{}}} : {});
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

  const VIEW_KEY = window.GinomeDemo?.active ? 'ginome-demo-spine-v3' : 'ginome-roadmap-canvas-v1';
  const branchColors = ['#7e9f62','#9a87b2','#b49a70','#709eaa','#ad8494','#789b88'];
  let viewState = null, layout = null, camera = null, resizeObserver = null, canvasSize = null;
  let suppressClickUntil = 0, viewStorageAvailable = true, layoutOrientation = null;
  const isDemo = () => Boolean(window.GinomeDemo?.active);
  const orientationFor = width => width < 680 ? 'vertical' : 'horizontal';
  const viewKey = () => isDemo() ? `${VIEW_KEY}-${layoutOrientation}` : VIEW_KEY;
  function allNodeIds() { return ['self',...state().goals.flatMap(goal=>[`goal:${goal.id}`,...goal.tasks.map(task=>`task:${task.id}`)])]; }
  function loadView() {
    const model=window.GinomeRoadmapLayout;
    if(!viewState){let raw={};try{raw=JSON.parse(localStorage.getItem(viewKey())||'{}');}catch{}viewState=model.normalizeView(raw,allNodeIds());camera=viewState.camera;}
    else viewState=model.normalizeView({...viewState,camera},allNodeIds());
  }
  function saveView() {
    viewState.camera=camera;
    try{localStorage.setItem(viewKey(),JSON.stringify(viewState));viewStorageAvailable=true;}
    catch{viewStorageAvailable=false;const label=document.querySelector('.rm-canvas-status');if(label)label.textContent='위치는 현재 화면에서만 유지돼요';}
  }
  function buildCanvasLayout(goals,positions,collapsed){
    if(!isDemo())return window.GinomeRoadmapLayout.build(goals,positions,collapsed);
    return window.GinomeRoadmapLayout.buildSpine(goals,{orientation:layoutOrientation,positions,collapsed,directionChanged:window.GinomeDemo.directionChanged});
  }
  function canvasCamera(width,height,overview=false){
    if(isDemo()&&layoutOrientation==='vertical'&&!overview){
      const scale=Math.min(1,(width-28)/(layout.bounds.maxX-layout.bounds.minX));
      return {scale,x:width/2-(layout.bounds.minX+layout.bounds.maxX)/2*scale,y:180};
    }
    const next=window.GinomeRoadmapLayout.fit(layout.bounds,width,height,isDemo()?44:110);
    if(isDemo())next.y-=20;
    return next;
  }
  function edgePath(a,b) {
    const dx=b.x-a.x,dy=b.y-a.y;
    return Math.abs(dx)>Math.abs(dy)?`M${a.x},${a.y} C${a.x+dx*.48},${a.y} ${b.x-dx*.48},${b.y} ${b.x},${b.y}`:`M${a.x},${a.y} C${a.x},${a.y+dy*.48} ${b.x},${b.y-dy*.48} ${b.x},${b.y}`;
  }
  function activeGoal() {return findGoal(activeGoalId);}
  function draw() {
    const container=document.querySelector('#roadmap-view');
    if(!container||!window.GinomeRoadmapLayout)return;
    const orientation=orientationFor(container.clientWidth||window.innerWidth);
    if(isDemo()&&layoutOrientation!==orientation){layoutOrientation=orientation;viewState=null;camera=null;}
    loadView();
    const current=state(),profile=profileValue(),count=summary();
    if(activeGoalId&&!current.goals.some(goal=>goal.id===activeGoalId))activeGoalId=null;
    layout=buildCanvasLayout(current.goals,viewState.positions,viewState.collapsed);
    if(!current.goals.length){
      const starters=[['major','전공 공부 시작하기',-320,-150],['research','연구실 알아보기',320,-150],['project','작은 프로젝트 해보기',320,150],['activity','공모전·활동 찾기',-320,150]];
      for(const [preset,title,x,y] of starters){layout.nodes.push({id:`starter:${preset}`,kind:'starter',preset,title,x,y,w:210,h:100});layout.edges.push({from:'self',to:`starter:${preset}`});}
      layout.bounds={minX:Math.min(...layout.nodes.map(n=>n.x-n.w/2)),minY:Math.min(...layout.nodes.map(n=>n.y-n.h/2)),maxX:Math.max(...layout.nodes.map(n=>n.x+n.w/2)),maxY:Math.max(...layout.nodes.map(n=>n.y+n.h/2))};
    }
    const goal=activeGoal(),ready=goal?.tasks.every(task=>task.completed),collapsed=goal&&viewState.collapsed.includes(`goal:${goal.id}`);
    container.innerHTML=`<div class="rm-canvas-shell ${isDemo()?`is-spine is-${layoutOrientation}`:''}"><div class="rm-canvas-viewport" tabindex="0" aria-label="나의 목표 마인드맵. 빈 곳을 끌어 이동하고, 휠로 확대하거나 축소할 수 있어요."><div class="rm-canvas-world"><svg class="rm-canvas-edges" aria-hidden="true"></svg><div class="rm-canvas-nodes">${layout.nodes.map(node=>nodeHTML(node,current,profile)).join('')}</div></div></div><header class="rm-canvas-header"><span class="rm-kicker">genomai project</span><h2>${isDemo()?'지금의 나에서, 다음의 나로.':'나에게서 뻗어가는 다음.'}</h2><p>${isDemo()?'줄기를 따라 목표를, 곁가지에서 해볼 일을 살펴봐요.':current.goals.length?'노드를 눌러 살펴보고, 끌어서 배치하세요.':'궁금한 가지를 하나 골라, 내 목표로 연결해 보세요.'}</p></header><div class="rm-canvas-toolbar">${window.GinomeDemo?.active?'<span class="demo-top-badge">수학과 · 경로 설계 데모</span>':'<button type="button" class="rm-primary" data-rm-action="add-goal">+ 목표 추가</button>'}</div><div class="rm-canvas-status">${viewStorageAvailable?isDemo()?'중간 목표 3개 · 구체적인 활동 9개':current.goals.length?`목표 ${count.goals} · 실행 ${count.completedTasks}/${count.totalTasks}`:'현재의 나 → 목표 → 실행': '위치는 현재 화면에서만 유지돼요'}</div>${goal&&!window.GinomeDemo?.active?`<section class="rm-node-menu" aria-label="선택한 목표 도구"><span class="rm-menu-title">${escape(goal.title)}</span><div><button type="button" data-rm-action="add-task" data-rm-goal="${escape(goal.id)}">+ 실행 가지</button><button type="button" data-rm-action="edit-goal" data-rm-goal="${escape(goal.id)}">수정</button><button type="button" data-rm-action="collapse-goal" data-rm-goal="${escape(goal.id)}">${collapsed?'가지 펼치기':'가지 접기'}</button><button type="button" data-rm-action="toggle-goal" data-rm-goal="${escape(goal.id)}" ${!goal.completed&&!ready?'disabled title="실행 가지를 모두 완료한 뒤 체크할 수 있어요"':''}>${goal.completed?'완료 취소':'목표 완료'}</button></div></section>`:''}<div class="rm-canvas-controls" aria-label="캔버스 보기 도구"><button type="button" data-rm-action="zoom-out" aria-label="캔버스 축소">−</button><span class="rm-canvas-zoom">100%</span><button type="button" data-rm-action="zoom-in" aria-label="캔버스 확대">+</button><span class="rm-control-divider"></span><button type="button" data-rm-action="fit-canvas" aria-label="전체 마인드맵 보기">전체 보기</button><button type="button" data-rm-action="reset-layout" aria-label="노드 위치 자동 정렬">정렬</button></div><p class="rm-canvas-hint">빈 곳 드래그 · 휠로 확대 · 노드 드래그로 배치</p>${window.GinomeDemo?.active?`<section class="demo-roadmap-guide"><span class="rm-kicker">${window.GinomeDemo.directionChanged?'경험 후 · 방향 업데이트':'단기 실행에서 장기 방향까지'}</span><h3>${window.GinomeDemo.directionChanged?'데이터 분석에서 수학 모델링으로.':'지금의 목표가 평생의 답은 아니니까.'}</h3><p>${window.GinomeDemo.directionChanged?'센서 실험에서 수학으로 현상을 설명하는 재미를 발견했어요. 이전 방향은 기록으로 남깁니다.':'작은 활동을 해보며 중간 목표를 지나가요. 새 경험이 생기면, 끝에서 바라보는 목표도 달라집니다.'}</p><button class="demo-next" data-demo-action="direction">${window.GinomeDemo.directionChanged?'처음의 방향 다시 보기':'새 경험 뒤 목표 변화 보기'}</button><button class="demo-back" data-demo-action="reset">데모 처음으로</button></section>`:''}</div>`;
    const viewport=container.querySelector('.rm-canvas-viewport');
    const rect=viewport.getBoundingClientRect();
    canvasSize={width:rect.width,height:rect.height};
    if(!camera&&rect.width&&rect.height)camera=canvasCamera(rect.width,rect.height);
    paintCanvas();bindCanvas(viewport);
    resizeObserver?.disconnect();
    resizeObserver=new ResizeObserver(entries=>{
      const r=entries[0].contentRect;if(!r.width||!r.height)return;
      if(isDemo()&&orientationFor(r.width)!==layoutOrientation){draw();return;}
      if(!camera)camera=canvasCamera(r.width,r.height);
      else if(canvasSize){camera.x+=(r.width-canvasSize.width)/2;camera.y+=(r.height-canvasSize.height)/2;}
      canvasSize={width:r.width,height:r.height};paintCamera();
    });
    resizeObserver.observe(viewport);
  }
  const demoDirections=[
    {key:'education',title:'수학 교육·콘텐츠',goalId:'demo-foundation',notes:'어려운 개념을 설명하는 과정이 즐거웠다면, 수학 교육과 콘텐츠 제작도 살펴볼 수 있어요. 설명 글과 시각화 자료를 만들어보며 관심을 확인하는 방향입니다.'},
    {key:'data',title:'데이터 분석·사이언스',goalId:'demo-project',notes:'관측한 값에서 규칙을 찾는 일이 재미있다면, 통계·프로그래밍과 수학을 연결할 수 있어요. 작은 데이터 프로젝트가 다음 경험의 출발점입니다.'},
    {key:'model',title:'수학 모델링 연구',goalId:'demo-research',notes:'실제 현상을 수식으로 설명하는 데 더 끌렸다는 데모 상황입니다. 미분방정식과 수치 계산, 연구실 경험으로 이 방향이 맞는지 더 살펴봅니다.'}
  ];
  function openDemoGoal(id){const goal=findGoal(id);if(!goal)return;showDialog(goal.title,`<p class="rm-dialog-intro">${escape(goal.notes)}</p><h3 class="rm-small-label">이 시기에 해볼 경험</h3><ul class="demo-activity-steps">${goal.tasks.map(task=>`<li>${escape(task.title)}</li>`).join('')}</ul><button class="rm-primary" data-rm-action="close-dialog">가지 살펴보기</button>`);}
  function openDemoDirection(key){const direction=demoDirections.find(d=>d.key===key);if(!direction)return;showDialog(direction.title,`<span class="rm-task-type-pill">장기 방향 · 잠정적인 목표</span><p class="rm-dialog-intro">${escape(direction.notes)}</p><p class="demo-example-label">활동을 해보며 바꿀 수 있는 방향입니다. 확정된 진로나 진로 적합도 판정이 아니에요.</p><button class="rm-primary" data-rm-action="close-dialog">지도에서 연결 보기</button>`);}
  document.addEventListener('ginome:demo-reset',()=>{viewState=null;camera=null;activeGoalId=null;try{for(const axis of ['horizontal','vertical'])localStorage.removeItem(`${VIEW_KEY}-${axis}`);}catch{}});
  document.addEventListener('ginome:demo-direction',()=>{if(document.querySelector('#roadmap-view')&&!document.querySelector('#roadmap-view').hidden){draw();if(layoutOrientation==='vertical')focusDirection();}});
  function nodeHTML(node,current,profile) {
    const style=`left:${node.x}px;top:${node.y}px;width:${node.w}px;height:${node.h}px;`;
    if(node.kind==='direction'){
      const direction=demoDirections.find(item=>item.key===node.key);
      return `<button type="button" class="rm-mindmap-node rm-node-goal rm-node-direction ${node.primary?'is-primary':''} ${node.previous?'is-previous':''}" data-rm-action="open-direction" data-rm-direction="${node.key}" style="${style}--branch:${node.primary?'#658e64':'#9a9b94'}"><span class="rm-node-kicker">${node.previous?'이전 목표 · 기록':'궁극적 목표'}</span><strong class="rm-node-title">${escape(direction?.title)}</strong><span class="rm-node-meta">${node.previous?'지나온 방향':'지금의 방향 · 바뀔 수 있어요'}</span></button>`;
    }
    if(node.kind==='self')return `<button type="button" class="rm-mindmap-node rm-node-self" data-rm-node="self" data-rm-action="edit-self" style="${style}" aria-label="지금의 나 ${escape(profile.name)} ${escape(profile.major)} ${isDemo()?'살펴보기':'기록 수정'}"><span class="rm-self-label">지금의 나</span><strong class="rm-node-title">${escape(profile.name||'나')}</strong><span class="rm-self-major">${escape(profile.major||'입학 전')}</span><span class="rm-node-meta">나의 출발점</span></button>`;
    if(node.kind==='starter')return `<button type="button" class="rm-mindmap-node rm-node-goal is-ghost" data-rm-action="starter" data-rm-preset="${node.preset}" style="${style}" aria-label="${escape(node.title)} 목표 예시"><span class="rm-node-kicker">+ 첫 목표</span><strong class="rm-node-title">${escape(node.title)}</strong></button>`;
    const goal=current.goals.find(goal=>goal.id===node.goalId),index=current.goals.indexOf(goal),color=branchColors[index%branchColors.length];
    if(node.kind==='goal'){
      const complete=goal.tasks.filter(task=>task.completed).length,folded=viewState.collapsed.includes(node.id);
      return `<button type="button" class="rm-mindmap-node rm-node-goal ${activeGoalId===goal.id?'is-selected':''} ${goal.completed?'is-done':''}" data-rm-node="${escape(node.id)}" data-rm-action="select-goal" data-rm-goal="${escape(goal.id)}" style="${style}--branch:${color}" aria-label="목표 ${escape(goal.title)} 준비 ${complete}/${goal.tasks.length}" ${isDemo()?'':`aria-pressed="${activeGoalId===goal.id}"`}><span class="rm-node-kicker">${window.GinomeDemo?.active?`중간 목표 ${String(index+1).padStart(2,'0')}`:goal.completed?'✓ 완료한 목표':'나의 목표'}</span><strong class="rm-node-title">${escape(isDemo()?goal.title.split(' · ').slice(1).join(' · '):goal.title)}</strong><span class="rm-node-meta">${isDemo()?escape(window.GinomeDemo.roadmap.goals[index]?.horizon):''}${isDemo()?'':folded?'가지 접힘 · ':''}${isDemo()?'':`${complete}/${goal.tasks.length} 실행`}</span></button>${window.GinomeDemo?.active?'':`<button type="button" class="rm-node-add" data-rm-anchor="${escape(node.id)}" data-rm-action="add-task" data-rm-goal="${escape(goal.id)}" style="left:${node.x+126}px;top:${node.y}px;--branch:${color}" aria-label="${escape(goal.title)}에 실행 가지 추가">+</button>`}`;
    }
    const task=goal.tasks.find(task=>task.id===node.taskId);
    return `<button type="button" class="rm-mindmap-node rm-node-task ${task.completed?'is-done':''}" data-rm-node="${escape(node.id)}" data-rm-action="open-task" data-rm-goal="${escape(goal.id)}" data-rm-task="${escape(task.id)}" style="${style}--branch:${color}" aria-label="${escape(task.title)} ${task.completed?'완료':'준비 중'}"><span class="rm-node-icon" aria-hidden="true">${task.completed?'✓':icon(task.type).glyph}</span><span class="rm-node-kicker">${isDemo()&&task.type==='custom'?'활동 기록':icon(task.type).label}</span><strong class="rm-node-title">${escape(task.title)}</strong></button>`;
  }
  function paintCamera(){
    const world=document.querySelector('.rm-canvas-world');if(!world||!camera)return;
    world.style.transform=`translate(${camera.x}px,${camera.y}px) scale(${camera.scale})`;
    const label=document.querySelector('.rm-canvas-zoom');if(label)label.textContent=`${Math.round(camera.scale*100)}%`;
  }
  function paintCanvas(){
    if(!layout)return;
    const current=state(),byId=new Map(layout.nodes.map(node=>[node.id,node]));
    document.querySelectorAll('[data-rm-node]').forEach(el=>{const node=byId.get(el.dataset.rmNode);if(node){el.style.left=`${node.x}px`;el.style.top=`${node.y}px`;}});
    document.querySelectorAll('[data-rm-anchor]').forEach(el=>{const node=byId.get(el.dataset.rmAnchor);if(node){el.style.left=`${node.x+126}px`;el.style.top=`${node.y}px`;}});
    const svg=document.querySelector('.rm-canvas-edges');
    if(svg)svg.innerHTML=layout.edges.map(edge=>{
      const from=byId.get(edge.from),b=byId.get(edge.to);if(!from||!b)return '';
      let a=from;
      if(edge.junction){const start=byId.get(edge.junction.from),end=byId.get(edge.junction.to);if(start&&end)a={x:start.x+(end.x-start.x)*edge.junction.t,y:start.y+(end.y-start.y)*edge.junction.t};}
      const goal=current.goals.find(g=>g.id===(b.goalId||from.goalId)),index=current.goals.indexOf(goal),color=branchColors[Math.max(0,index)%branchColors.length];
      const completed=b.kind==='goal'?goal?.completed:b.kind==='task'?goal?.tasks.find(t=>t.id===b.taskId)?.completed:false;
      const classes=[b.kind==='task'?'task-edge':'goal-edge',edge.kind?`${edge.kind}-edge`:'',edge.tentative?'tentative':'',b.kind==='starter'?'ghost':'',b.kind==='direction'?'direction-edge':'',b.primary?'primary-edge':'',b.previous?'previous-edge':'',completed?'done':''].join(' ');
      let path=edge.kind==='spine'?`M${a.x},${a.y} L${b.x},${b.y}`:edgePath(a,b);
      if(edge.kind==='branch')path=layoutOrientation==='horizontal'?`M${a.x},${a.y} C${a.x+36},${a.y} ${b.x},${a.y+(b.y-a.y)*.6} ${b.x},${b.y}`:`M${a.x},${a.y} C${a.x},${a.y+36} ${a.x+(b.x-a.x)*.6},${b.y} ${b.x},${b.y}`;
      return `<path class="rm-mindmap-edge ${classes}" style="--branch:${color}" d="${path}" vector-effect="non-scaling-stroke"/>${edge.junction?`<circle class="rm-branch-junction" cx="${a.x}" cy="${a.y}" r="3" style="--branch:${color}"/>`:''}`;
    }).join('');
    paintCamera();
  }
  function fitCanvas(){const v=document.querySelector('.rm-canvas-viewport');if(!v||!layout)return;camera=canvasCamera(v.clientWidth,v.clientHeight,true);paintCamera();saveView();}
  function focusDirection(){
    const v=document.querySelector('.rm-canvas-viewport'),node=layout.nodes.find(n=>n.id==='direction:current');if(!v||!node||!camera)return;
    camera.x=v.clientWidth/2-node.x*camera.scale;camera.y=Math.max(220,v.clientHeight*.4)-node.y*camera.scale;paintCamera();saveView();
  }
  function zoomCanvas(factor,point){const v=document.querySelector('.rm-canvas-viewport');if(!v||!camera)return;camera=window.GinomeRoadmapLayout.zoomAt(camera,point||{x:v.clientWidth/2,y:v.clientHeight/2},factor);paintCamera();saveView();}
  function focusNode(id){document.querySelector(`[data-rm-node="${CSS.escape(id)}"]`)?.focus({preventScroll:true});}
  function moveNodes(id,dx,dy,base){
    const list=id.startsWith('goal:')?[id,...(findGoal(id.slice(5))?.tasks||[]).map(task=>`task:${task.id}`)]:[id];
    for(const nodeId of list){const original=base.get(nodeId);if(!original)continue;const p={x:Math.max(-100000,Math.min(100000,original.x+dx)),y:Math.max(-100000,Math.min(100000,original.y+dy))};viewState.positions[nodeId]=p;const visible=layout.nodes.find(n=>n.id===nodeId);if(visible)Object.assign(visible,p);}
    const minX=Math.min(...layout.nodes.map(n=>n.x-n.w/2)),maxX=Math.max(...layout.nodes.map(n=>n.x+n.w/2)),minY=Math.min(...layout.nodes.map(n=>n.y-n.h/2)),maxY=Math.max(...layout.nodes.map(n=>n.y+n.h/2));layout.bounds={minX,maxX,minY,maxY};paintCanvas();
  }
  function bindCanvas(viewport){
    const pointers=new Map();let gesture=null;
    const local=event=>{const r=viewport.getBoundingClientRect();return{x:event.clientX-r.left,y:event.clientY-r.top};};
    viewport.addEventListener('pointerdown',event=>{
      if(event.button!==0||!camera)return;
      if(event.target.closest('.rm-node-add')||event.target.closest('.is-ghost')||event.target.closest('.rm-node-direction'))return;
      const point=local(event);pointers.set(event.pointerId,point);
      const target=event.target.closest('[data-rm-node]')||viewport;
      target.setPointerCapture(event.pointerId);
      if(pointers.size===2){const[a,b]=[...pointers.values()];gesture={kind:'pinch',camera:{...camera},distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};suppressClickUntil=performance.now()+500;return;}
      gesture={kind:target.dataset.rmNode?'node':'pan',id:target.dataset.rmNode,start:point,camera:{...camera},moved:false,base:new Map(buildCanvasLayout(state().goals,viewState.positions,[]).nodes.map(n=>[n.id,{x:n.x,y:n.y}]))};
    });
    viewport.addEventListener('pointermove',event=>{
      if(!pointers.has(event.pointerId)||!gesture)return;
      const point=local(event);pointers.set(event.pointerId,point);
      if(gesture.kind==='pinch'&&pointers.size>=2){const[a,b]=[...pointers.values()],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2},scale=Math.max(.03,Math.min(2,gesture.camera.scale*Math.hypot(a.x-b.x,a.y-b.y)/gesture.distance));camera={scale,x:mid.x-(gesture.mid.x-gesture.camera.x)/gesture.camera.scale*scale,y:mid.y-(gesture.mid.y-gesture.camera.y)/gesture.camera.scale*scale};paintCamera();event.preventDefault();return;}
      if(gesture.kind==='pinch')return;
      const dx=point.x-gesture.start.x,dy=point.y-gesture.start.y;
      if(!gesture.moved&&Math.hypot(dx,dy)<5)return;
      gesture.moved=true;viewport.classList.add('is-dragging');event.preventDefault();
      if(gesture.kind==='node')moveNodes(gesture.id,dx/gesture.camera.scale,dy/gesture.camera.scale,gesture.base);
      else{camera={...camera,x:gesture.camera.x+dx,y:gesture.camera.y+dy};paintCamera();}
    });
    const finish=event=>{if(!pointers.has(event.pointerId))return;pointers.delete(event.pointerId);if(gesture?.moved||gesture?.kind==='pinch'){suppressClickUntil=performance.now()+450;saveView();}gesture=null;viewport.classList.remove('is-dragging');};
    viewport.addEventListener('pointerup',finish);viewport.addEventListener('pointercancel',finish);
    viewport.addEventListener('wheel',event=>{event.preventDefault();zoomCanvas(Math.exp(-Math.max(-120,Math.min(120,event.deltaY))*.003),local(event));},{passive:false});
    viewport.addEventListener('keydown',event=>{
      const node=event.target.closest('[data-rm-node]'),delta=event.shiftKey?50:15,offsets={ArrowLeft:[-delta,0],ArrowRight:[delta,0],ArrowUp:[0,-delta],ArrowDown:[0,delta]};
      if(offsets[event.key]){event.preventDefault();const[dx,dy]=offsets[event.key];if(node){const base=new Map(buildCanvasLayout(state().goals,viewState.positions,[]).nodes.map(n=>[n.id,n]));moveNodes(node.dataset.rmNode,dx,dy,base);}else{camera.x+=dx;camera.y+=dy;paintCamera();}saveView();}
      if(event.key==='+'||event.key==='='){event.preventDefault();zoomCanvas(1.2);}if(event.key==='-'){event.preventDefault();zoomCanvas(1/1.2);}if(event.key==='0'){event.preventDefault();fitCanvas();}
      if(event.key==='Escape'){activeGoalId=null;draw();document.querySelector('.rm-canvas-viewport')?.focus({preventScroll:true});}
    });
    viewport.addEventListener('focusin',event=>{const id=event.target.closest('[data-rm-node]')?.dataset.rmNode,node=layout.nodes.find(n=>n.id===id);if(!node||!camera||gesture)return;const x=camera.x+node.x*camera.scale,y=camera.y+node.y*camera.scale;if(x<100||x>viewport.clientWidth-100||y<130||y>viewport.clientHeight-120){camera.x=viewport.clientWidth/2-node.x*camera.scale;camera.y=viewport.clientHeight/2-node.y*camera.scale;paintCamera();}});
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
      if(!goal)fitCanvas();
    });
  }

  function openSelfEditor() {
    if(window.GinomeDemo?.active){showDialog('지금의 나',`<p class="rm-dialog-intro"><strong>예비 수학도 · 수학과 진학 예정</strong>${escape(state().currentSelf)}</p><p class="demo-example-label">입력 없이 이어지는 데모 프로필입니다.</p><button class="rm-primary" data-rm-action="close-dialog">지도로 돌아가기</button>`);return;}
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
      if(!task&&viewState)viewState.collapsed=viewState.collapsed.filter(id=>id!==`goal:${goalId}`);
      change(result, task ? '준비 항목을 수정했어요.' : '목표에 새로운 준비를 연결했어요.');
      if(!task)fitCanvas();
    });
  }

  function openTask(goalId, taskId) {
    const goal = findGoal(goalId);
    const task = goal?.tasks.find(item => item.id === taskId);
    if (!task) { announce('준비 항목을 찾을 수 없어요.'); return; }
    if(window.GinomeDemo?.active){showDialog(task.title,`<span class="rm-task-type-pill">${icon(task.type).label}</span><p class="rm-parent-goal">${escape(goal.title)}</p><section class="rm-task-notes"><h3>구체적으로 해볼 일</h3><p>${escape(task.notes)}</p></section><p class="demo-example-label">데모에 준비된 실행 가지입니다.</p><button class="rm-primary" data-rm-action="close-dialog">지도로 돌아가기</button>`);return;}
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
    if(button.closest('.rm-canvas-viewport')&&performance.now()<suppressClickUntil){event.preventDefault();return;}
    const goalId = button.dataset.rmGoal;
    const taskId = button.dataset.rmTask;
    switch (button.dataset.rmAction) {
      case 'add-goal': openGoalEditor(); break;
      case 'edit-goal': openGoalEditor(goalId); break;
      case 'example': openGoalEditor(undefined, 'research'); break;
      case 'starter': openGoalEditor(undefined, button.dataset.rmPreset); break;
      case 'edit-self': openSelfEditor(); break;
      case 'select-goal': activeGoalId = goalId; draw(); focusNode(`goal:${goalId}`);if(window.GinomeDemo?.active)openDemoGoal(goalId);break;
      case 'open-direction': openDemoDirection(button.dataset.rmDirection);break;
      case 'collapse-goal': {const id=`goal:${goalId}`;viewState.collapsed=viewState.collapsed.includes(id)?viewState.collapsed.filter(x=>x!==id):[...viewState.collapsed,id];draw();saveView();focusNode(id);break;}
      case 'zoom-in': zoomCanvas(1.2); break;
      case 'zoom-out': zoomCanvas(1/1.2); break;
      case 'fit-canvas': fitCanvas(); break;
      case 'reset-layout': viewState.positions={};camera=null;draw();saveView();announce('노드를 자동으로 정렬했어요.');break;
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
