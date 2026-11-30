(() => {
  function open(){
    if(document.querySelector('.demo-welcome'))return;
    document.body.classList.add('onboarding-open');
    const overlay=document.createElement('section');overlay.className='demo-welcome';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','demo-welcome-title');
    overlay.innerHTML=`<div class="demo-welcome-copy"><span class="rm-kicker">GINOME PROJECT · INTERACTIVE DEMO</span><h1 id="demo-welcome-title">수학과로 가는 나.<br>그다음은 어디일까?</h1><p>익숙한 전공에서 시작해 낯선 활동을 만나고,<br>여러 관심을 연결하며 앞으로의 길을 그려봅니다.</p><span class="demo-example-label">입력 없이, 준비된 이야기와 지도를 따라가 보세요.</span></div><div class="demo-welcome-persona"><span class="demo-persona-avatar">나</span><span class="rm-kicker">오늘 함께할 탐색자</span><h2>예비 수학도</h2><p class="demo-persona-major">수학과 진학 예정 · 입학 전</p><p>수학은 좋아하지만,<br>앞으로 구체적으로 무엇을 할지는 아직 모릅니다.</p><button class="demo-start" data-demo-action="welcome">내 공간 들어가기 →</button><span class="demo-example-label">선배 경로와 활동 연결은 시연용 예시입니다.</span></div>`;
    document.body.append(overlay);overlay.querySelector('button').focus();
  }
  window.GinomeOnboarding={open};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',open,{once:true});else open();
})();
