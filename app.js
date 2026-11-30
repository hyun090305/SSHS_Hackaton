(() => {
  'use strict';
  const {nodes,edges} = window.GYEOL_DATA;
  const byId = new Map(nodes.map(n => [n.id,n]));
  const $ = selector => document.querySelector(selector);
  const icons = {
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 1.5-2.5 1.5-2.5 3.5"/><path d="M12 16.5h.01"/>',
    bookmark:'<path d="M6 3h12v18l-6-4-6 4Z"/>',
    network:'<circle cx="12" cy="12" r="3"/><circle cx="5" cy="4" r="2"/><circle cx="20" cy="5" r="2"/><circle cx="4" cy="20" r="2"/><circle cx="20" cy="20" r="2"/><path d="m10 10-4-4m8 4 4-4m-8 8-4 4m8-4 4 4"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
    expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
    mouse:'<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 6v4"/>',
    spark:'<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4Z"/>',
    shuffle:'<path d="M3 6h3c4 0 6 12 10 12h5m-4-4 4 4-4 4M3 18h3c1.5 0 3-2 4-4m4-4c1-2 2-4 4-4h3m-4-4 4 4-4 4"/>',
    reset:'<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
    sprout:'<path d="M12 21v-9M12 14C5 14 3 9 3 5c6 0 9 4 9 9ZM12 11c0-6 4-8 9-8 0 5-3 8-9 8Z"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5Z"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.spark}</svg>`;
  const escape = text => String(text).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  function hydrateIcons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});}
  function readSet(key){try{const data=JSON.parse(localStorage.getItem(key)||'[]');return new Set(Array.isArray(data)?data.filter(id=>byId.has(id)):[]);}catch{return new Set();}}
  const saved = readSet('gyeol-saved-v1');
  const done = readSet('gyeol-done-v1');
  const progress=window.GyeolProgress;
  const resume=progress.resume();
  let selected=resume.selected,origin=resume.origin,trail=resume.trail,view='map',allVisible=false;
  function syncProgress(trackVisit=true){progress.sync({selected,origin,trail,saved:[...saved],done:[...done],trackVisit});}
  let scale=1,panX=0,panY=0,drag=null,dragMoved=false,toastTimer;
  const kindNames={interest:'처음 해볼 활동',explore:'연결해서 해볼 활동',action:'직접 만드는 활동'};
  const colors={interest:{fill:'#eaf3db',stroke:'#bad29c',icon:'#738957'},explore:{fill:'#f0ecf7',stroke:'#c5b8da',icon:'#9985b3'},action:{fill:'#fcf0e7',stroke:'#e7c4a7',icon:'#bd9878'}};
  const neighbors = id => edges.filter(e=>e[0]===id||e[1]===id).map(e=>({node:byId.get(e[0]===id?e[1]:e[0]),reason:e[2]}));
  function toast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),2400);}
  function persist(key,set){try{localStorage.setItem(key,JSON.stringify([...set]));return true;}catch{toast('브라우저 저장이 제한되어 있어요. 현재 화면에서는 계속 사용할 수 있어요.');return false;}}
  function drawStarts(){
    $('#start-list').innerHTML=progress.starts().map(id=>{const n=byId.get(id);return `<button class="start-button ${origin===id?'active':''}" data-start="${id}" aria-pressed="${origin===id}"><span class="start-icon">${n.glyph}</span><span>${n.title}</span><span class="start-indicator" aria-hidden="true">·</span></button>`;}).join('');
  }
  function drawTrail(){
    $('#journey-list').innerHTML=trail.map((id,i)=>`<li><button data-node="${id}" ${i===trail.length-1?'aria-current="step"':''}>${byId.get(id).title}</button></li>`).join('');
  }
  function makePath(a,b,index){
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),curve=(index%2?1:-1)*Math.min(25,length*.06);
    const cx=(a.x+b.x)/2-dy/length*curve,cy=(a.y+b.y)/2+dx/length*curve;
    return `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
  }
  function labelLines(title){const chars=[...title];if(chars.length<=10)return [title];let cut=title.lastIndexOf(' ',10);if(cut<5)cut=10;return [title.slice(0,cut).trim(),title.slice(cut).trim()];}
  function drawGraph(){
    const related=new Set(neighbors(selected).map(n=>n.node.id));
    $('#edges').innerHTML=edges.map(([a,b,reason],i)=>{
      const active=a===selected||b===selected;
      return `<path class="graph-edge ${active?'active':''} ${!active&&!allVisible?'dim':''} ${active&&byId.get(a===selected?b:a).kind==='explore'?'accent':''}" d="${makePath(byId.get(a),byId.get(b),i)}"><title>${escape(reason)}</title></path>`;
    }).join('');
    const ordered=[...nodes.filter(n=>n.id!==selected),byId.get(selected)];
    $('#nodes').innerHTML=ordered.map(n=>{
      const active=n.id===selected,c=colors[n.kind],r=active?Math.max(n.r,40):n.r,lines=labelLines(n.title);
      return `<g class="graph-node ${active?'selected':''} ${!active&&!related.has(n.id)&&!allVisible?'dim':''}" transform="translate(${n.x},${n.y})" data-graph-node="${n.id}" role="button" tabindex="0" aria-label="${n.title}, ${kindNames[n.kind]}" aria-pressed="${active}"><title>${n.title} — ${n.subtitle}</title><circle class="node-halo" r="${r+9}"/><circle class="node-halo" r="${r+16}" style="stroke-dasharray:2 5;stroke-opacity:.65"/><circle class="node-circle" r="${r}" fill="${active?'#d2efaa':c.fill}" stroke="${active?'#a8c884':c.stroke}"/><text class="node-icon" text-anchor="middle" dominant-baseline="central" style="fill:${active?'#526e38':c.icon};font-size:${active?32:25}px">${n.glyph}</text><text class="node-label" y="${r+24}">${lines.map((line,i)=>`<tspan x="0" dy="${i?19:0}">${escape(line)}</tspan>`).join('')}</text>${active?`<text class="node-subtitle" y="${r+25+lines.length*20}">${n.subtitle}</text>`:''}${saved.has(n.id)&&!window.GinomeDemo?.active?`<text class="node-bookmark" x="${r-3}" y="${-r+5}" text-anchor="middle">★</text>`:''}</g>`;
    }).join('');
    $('#show-all').innerHTML=`${icon('network')} ${allVisible?'연결에 집중':'전체 지도'}`;
    $('#show-all').setAttribute('aria-pressed',String(allVisible));
    $('#mobile-connections').innerHTML=`<h3>${byId.get(selected).title}에서 이어지는 가능성</h3><div>${neighbors(selected).map(({node})=>`<button data-node="${node.id}">${node.glyph} ${node.title}</button>`).join('')}</div>`;
  }
  function art(n){
    const color=colors[n.kind];
    return `<div class="detail-art" style="background:${n.kind==='explore'?'#f4f0f8':n.kind==='action'?'#fbf3e9':'#f1f5e9'}"><svg viewBox="0 0 300 120" aria-hidden="true"><g fill="none" stroke="${color.stroke}" stroke-width="1"><path d="M25 95 87 35 151 62 207 21 270 68M87 35 103 100 151 62 204 102 270 68M25 95 103 100 204 102M87 35 207 21"/><ellipse cx="152" cy="62" rx="67" ry="39" stroke-dasharray="3 5" opacity=".55"/><circle cx="151" cy="62" r="24" fill="${color.fill}"/><circle cx="87" cy="35" r="9" fill="${color.fill}"/><circle cx="207" cy="21" r="6" fill="${color.fill}"/><circle cx="270" cy="68" r="10" fill="${color.fill}"/><circle cx="25" cy="95" r="5" fill="${color.fill}"/><circle cx="103" cy="100" r="5" fill="${color.fill}"/><circle cx="204" cy="102" r="8" fill="${color.fill}"/></g><text x="151" y="64" text-anchor="middle" dominant-baseline="central" font-size="25" fill="${color.icon}">${n.glyph}</text></svg><span class="art-label">CONNECTED POSSIBILITIES</span><span class="art-spark">✳</span></div>`;
  }
  function drawDemoDetail(){
    const n=byId.get(selected);
    $('#detail-panel').innerHTML=`<article class="demo-activity-detail"><span class="rm-kicker">TRY SOMETHING REAL</span><h2>${escape(n.title)}</h2><p>${escape(n.description)}</p><h3>이렇게 시작해요</h3><ol class="demo-activity-steps">${n.activities.map(a=>`<li>${escape(a)}</li>`).join('')}</ol><div class="demo-activity-result"><span>남기는 결과물</span><p>${escape(n.day)}</p></div><span class="demo-example-label">활동 예시 · 아래 안내를 따라 연결을 탐색해 보세요.</span></article>`;
  }
  function drawDetail(){
    if(window.GinomeDemo?.active){drawDemoDetail();return;}
    const n=byId.get(selected),related=neighbors(selected);
    $('#detail-panel').innerHTML=`<div class="detail-topline"><span>${icon('compass')} 발견한 가능성</span><span>${nodes.indexOf(n)+1} / ${nodes.length}</span></div>${art(n)}<span class="detail-badge">${kindNames[n.kind]}</span><h2>${n.title}</h2><p class="detail-description">${n.description}</p><div class="detail-tags">${n.tags.map(t=>`<span>#${t}</span>`).join('')}</div><button class="save-button ${saved.has(n.id)?'saved':''}" id="save-current" aria-pressed="${saved.has(n.id)}">${icon(saved.has(n.id)?'check':'bookmark')}${saved.has(n.id)?'나의 발견에 저장했어요':'이 가능성 저장하기'}</button><section class="detail-section"><h3>실제로는 이런 일을 해요</h3><ul class="activity-list">${n.activities.map(a=>`<li>${a}</li>`).join('')}</ul><div class="workday"><span>이런 하루를 상상해 볼 수 있어요</span><p>${n.day}</p></div></section><section class="detail-section"><h3>${icon('network')} 여기서 이어지는 가능성 <span style="color:#a6af99;font-size:11px;font-weight:400">${related.length}</span></h3><div class="connections">${related.map(({node,reason})=>`<button class="connection-button" data-node="${node.id}"><span class="connection-icon" style="background:${colors[node.kind].fill};color:${colors[node.kind].icon}">${node.glyph}</span><span><strong>${node.title}</strong><small>${reason}</small></span><span class="connection-plus" aria-hidden="true">+</span></button>`).join('')}</div></section><section class="experiment"><div class="experiment-label">${icon('sprout')} 오늘 해볼 작은 실험 <span class="experiment-time">${n.experiment[2]}</span></div><h4>${n.experiment[0]}</h4><p>${n.experiment[1]}</p><button id="complete-experiment" class="${done.has(n.id)?'done':''}" aria-pressed="${done.has(n.id)}">${icon(done.has(n.id)?'check':'plus')}${done.has(n.id)?'직접 해봤어요 · 완료 취소':'직접 해봤어요'}</button></section>${progress.noteHTML(n.id)}<p class="detail-footer">탐색을 돕는 예시입니다. 하나의 관심이 정해진 직업이나 삶으로 이어지는 것은 아니에요.</p>`;
    progress.bindNote(n.id);
    $('#save-current').addEventListener('click',()=>{toggleSaved(n.id);$('#save-current').focus({preventScroll:true});});
    $('#complete-experiment').addEventListener('click',()=>{const had=done.has(n.id);had?done.delete(n.id):done.add(n.id);const stored=persist('gyeol-done-v1',done);syncProgress();drawDetail();$('#complete-experiment').focus({preventScroll:true});if(stored)toast(had?'활동 완료 표시를 취소했어요.':'활동을 기록했어요. 내 탐색에 30 XP가 반영됐어요.');});
    const suggested=selected==='math'?byId.get('game'):related.find(({node})=>node.kind!==n.kind)?.node||related[0]?.node;
    if(suggested){$('#discovery-copy').textContent=`‘${n.title}’에서 만난 ‘${suggested.title}’. 어떤 연결이 있을까요?`;$('#discovery-button').dataset.target=suggested.id;}
    if(selected==='math')$('#discovery-copy').textContent='수학을 좋아한다면, 게임의 규칙을 만드는 일도 궁금하지 않을까요?';
  }
  function selectNode(id,{reset=false,focus=false}={}){
    if(!byId.has(id))return;
    selected=id;allVisible=false;
    if(reset){origin=id;trail=[id];resetView();}else if(trail[trail.length-1]!==id){trail=[...trail,id].slice(-5);}
    setTab('map');syncProgress();drawStarts();drawTrail();drawGraph();drawDetail();ensureSelectedVisible();$('#detail-panel').scrollTop=0;$('#search-results').hidden=true;
    if(focus){const node=$(`[data-graph-node="${id}"]`);node?.focus({preventScroll:true});}
    if(window.matchMedia('(max-width: 680px)').matches&&!reset){$('#detail-panel').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}
  }
  function toggleSaved(id){
    const had=saved.has(id);had?saved.delete(id):saved.add(id);const stored=persist('gyeol-saved-v1',saved);updateSavedCount();syncProgress();drawGraph();drawDetail();if(view==='saved')drawSaved();if(stored)toast(had?'나의 발견에서 삭제했어요.':'나의 발견에 저장했어요.');
  }
  function updateSavedCount(){$('#saved-count').textContent=saved.size;}
  function drawSaved(){
    if(window.GinomeDemo?.active){window.GinomeDemo.drawSeniors();return;}
    $('#saved-grid').innerHTML=saved.size?[...saved].map(id=>{const n=byId.get(id);return `<article class="saved-card"><button class="card-remove icon-button" data-remove="${id}" aria-label="${n.title} 저장 취소">${icon('close')}</button><span class="card-glyph" style="background:${colors[n.kind].fill};color:${colors[n.kind].icon}">${n.glyph}</span><h3>${n.title}</h3><p>${n.description}</p><button class="card-open" data-node="${id}">이어서 탐색하기</button></article>`;}).join(''):`<div class="empty-state"><span>✳</span><h3>아직 펼쳐지지 않은 가능성.</h3><p>지도에서 마음이 가는 점을 누르고 저장해 보세요.<br>나만의 관심 지도가 조금씩 만들어질 거예요.</p><button class="primary-button" id="return-map">지도 탐색하기</button></div>`;
    $('#return-map')?.addEventListener('click',()=>setTab('map'));
  }
  function setTab(tab){
    if(!['map','saved','profile','roadmap'].includes(tab))return;
    view=tab;
    for(const name of ['map','saved','profile','roadmap']){
      $(`#${name}-view`).hidden=tab!==name;
      $(`#${name}-tab`).classList.toggle('active',tab===name);
      $(`#${name}-tab`).setAttribute('aria-current',tab===name?'page':'false');
    }
    $('.workspace').classList.toggle('profile-open',tab==='profile');
    $('.workspace').classList.toggle('roadmap-open',tab==='roadmap');
    $('.workspace').classList.toggle('saved-open',tab==='saved');
    $('#detail-panel').hidden=tab!=='map';
    if(tab==='saved')drawSaved();
    if(tab==='profile')progress.draw();
    if(tab==='roadmap')window.GinomeRoadmap.draw();
    if(tab==='map'&&window.GinomeDemo?.active)window.GinomeDemo.drawGuide();
  }
  function ensureSelectedVisible(){
    const n=byId.get(selected),x=n.x*scale+panX,y=n.y*scale+panY;
    if(window.GinomeDemo?.active){panX=500-n.x*scale;panY=330-n.y*scale;transform();return;}
    if(x<100||x>900||y<150||y>720){panX=500-n.x*scale;panY=410-n.y*scale;transform();}
  }
  function transform(){$('#graph-viewport').setAttribute('transform',`translate(${panX} ${panY}) scale(${scale})`);$('#zoom-label').textContent=`${Math.round(scale*100)}%`;$('#zoom-in').disabled=scale>=1.8;$('#zoom-out').disabled=scale<=.65;}
  function zoom(delta,x=500,y=410){const previous=scale;scale=Math.min(1.8,Math.max(.65,Math.round((scale+delta)*100)/100));panX=x-(x-panX)*scale/previous;panY=y-(y-panY)*scale/previous;transform();}
  function resetView(){scale=1;panX=0;panY=0;transform();}
  function point(event){const p=$('#graph').createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform($('#graph').getScreenCTM().inverse());}
  function search(){
    const query=$('#search').value.trim().toLocaleLowerCase('ko');
    if(!query){$('#search-results').hidden=true;return;}
    const matches=nodes.filter(n=>[n.title,n.subtitle,n.description,...n.tags].join(' ').toLocaleLowerCase('ko').includes(query));
    $('#search-results').innerHTML=matches.length?matches.map(n=>`<button class="search-result" data-node="${n.id}"><span style="color:${colors[n.kind].icon}">${n.glyph}</span><span>${n.title}<small>${n.subtitle}</small></span></button>`).join(''):'<p class="no-results">아직 이 관심은 지도에 없어요.<br>‘패턴’, ‘사람’, ‘만들기’로 찾아보세요.</p>';
    $('#search-results').hidden=false;
  }
  document.addEventListener('ginome:demo-navigate',event=>{const d=event.detail;if(d.node)selectNode(d.node,{reset:true});else setTab(d.tab);});
  document.addEventListener('gyeol:toast',event=>toast(event.detail));
  document.addEventListener('gyeol:navigate',event=>{setTab(event.detail);if(event.detail==='map')syncProgress();});
  document.addEventListener('ginome:home',()=>{const next=progress.resume();selected=next.selected;origin=next.origin;trail=next.trail;syncProgress(false);drawStarts();drawTrail();drawGraph();drawDetail();setTab('profile');});
  document.addEventListener('gyeol:profile-updated',()=>{drawStarts();if(view==='roadmap')window.GinomeRoadmap.draw();});
  hydrateIcons();syncProgress(false);drawStarts();drawTrail();drawGraph();drawDetail();updateSavedCount();transform();setTab('profile');
  document.addEventListener('click',event=>{
    const start=event.target.closest('[data-start]');if(start){selectNode(start.dataset.start,{reset:true});return;}
    const n=event.target.closest('[data-node]');if(n){selectNode(n.dataset.node);return;}
    const remove=event.target.closest('[data-remove]');if(remove){toggleSaved(remove.dataset.remove);($('#saved-grid button')||$('#saved-tab')).focus({preventScroll:true});return;}
    if(!event.target.closest('.search-wrap'))$('#search-results').hidden=true;
  });
  $('#nodes').addEventListener('click',event=>{const n=event.target.closest('[data-graph-node]');if(n&&!dragMoved)selectNode(n.dataset.graphNode);});
  $('#nodes').addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){const n=event.target.closest('[data-graph-node]');if(n){event.preventDefault();selectNode(n.dataset.graphNode,{focus:true});}}});
  $('#graph').addEventListener('pointerdown',event=>{if(event.target.closest('[data-graph-node]'))return;const p=point(event);drag={x:p.x,y:p.y,panX,panY};dragMoved=false;$('#graph').setPointerCapture(event.pointerId);});
  $('#graph').addEventListener('pointermove',event=>{if(!drag)return;const p=point(event),dx=p.x-drag.x,dy=p.y-drag.y;if(Math.abs(dx)+Math.abs(dy)>4)dragMoved=true;panX=drag.panX+dx;panY=drag.panY+dy;transform();});
  const finishDrag=()=>{drag=null;setTimeout(()=>{dragMoved=false;},0);};$('#graph').addEventListener('pointerup',finishDrag);$('#graph').addEventListener('pointercancel',finishDrag);
  $('#graph').addEventListener('wheel',event=>{event.preventDefault();const p=point(event);zoom(event.deltaY<0?.07:-.07,p.x,p.y);},{passive:false});
  $('#zoom-in').addEventListener('click',()=>zoom(.15));$('#zoom-out').addEventListener('click',()=>zoom(-.15));$('#fit-map').addEventListener('click',resetView);
  $('#show-all').addEventListener('click',()=>{allVisible=!allVisible;drawGraph();resetView();});
  $('#clear-journey').addEventListener('click',()=>{selectNode(origin,{reset:true});toast('시작점으로 돌아왔어요. 새로운 연결을 찾아보세요.');});
  $('#random-button').addEventListener('click',()=>{const choices=nodes.filter(n=>!trail.includes(n.id)&&n.id!==selected);selectNode(choices[Math.floor(Math.random()*choices.length)].id);toast('익숙한 관심 밖에서 새로운 연결을 만나 보세요.');});
  $('#discovery-button').addEventListener('click',()=>selectNode($('#discovery-button').dataset.target));
  $('#profile-tab').addEventListener('click',()=>setTab('profile'));$('#profile-avatar').addEventListener('click',()=>setTab('profile'));$('#explorer-mini').addEventListener('click',()=>setTab('profile'));
  $('#roadmap-tab').addEventListener('click',()=>window.GinomeDemo?.active?window.GinomeDemo.goTo('roadmap'):setTab('roadmap'));
  $('#map-tab').addEventListener('click',()=>{if(window.GinomeDemo?.active){window.GinomeDemo.goTo('map');return;}setTab('map');syncProgress();});$('#saved-tab').addEventListener('click',()=>window.GinomeDemo?.active?window.GinomeDemo.goTo('saved'):setTab('saved'));
  $('#search').addEventListener('input',search);$('#search').addEventListener('focus',search);
  $('#search').addEventListener('keydown',event=>{if(event.key==='Escape'){$('#search-results').hidden=true;$('#search').blur();}if(event.key==='ArrowDown'){event.preventDefault();$('#search-results .search-result')?.focus();}if(event.key==='Enter'){const n=$('#search-results [data-node]');if(n){selectNode(n.dataset.node);$('#search').blur();}}});
  $('#search-results').addEventListener('keydown',event=>{const items=[...$('#search-results').querySelectorAll('button')],i=items.indexOf(document.activeElement);if(event.key==='ArrowDown'){event.preventDefault();items[(i+1)%items.length]?.focus();}if(event.key==='ArrowUp'){event.preventDefault();items[(i-1+items.length)%items.length]?.focus();}if(event.key==='Escape'){$('#search').focus();$('#search-results').hidden=true;}});
  document.addEventListener('keydown',event=>{if(!window.GinomeDemo?.active&&event.key==='/'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)&&!document.querySelector('dialog[open]')){event.preventDefault();if(view!=='map')setTab('map');$('#search').focus();}});
  $('#help-button').addEventListener('click',()=>$('#help-dialog').showModal());$('#close-help').addEventListener('click',()=>$('#help-dialog').close());$('#start-exploring').addEventListener('click',()=>$('#help-dialog').close());
  $('#help-dialog').addEventListener('click',event=>{if(event.target===$('#help-dialog')){const rect=$('#help-dialog').getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)$('#help-dialog').close();}});
})();
