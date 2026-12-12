(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  // The optical engine is optional. Never start it on mobile or software rendering.
  let ready = false, requested = false, current = null, delay, scrolling = false, rest;
  const lensTargets = '.folio-home .folio-topic,.folio-home .folio-actions>a,.folio-recs>button,.folio-home .folio-entry';
  function draw(el) {
    if (el === current) return;
    current = el;
    if (ready) document.dispatchEvent(new CustomEvent('folio:lens', {detail:el}));
    if (!el || requested) return;
    requested = true;
    const gl = document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:true});
    if (!gl) return;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const script = document.createElement('script');
    script.src = '/js/liquid-glass-engine.js?v=topic-rim-1';
    document.head.appendChild(script);
  }
  document.addEventListener('folio:ready',()=>{
    ready = true;
    if (current?.isConnected) document.dispatchEvent(new CustomEvent('folio:lens',{detail:current}));
  });
  function select(el) {
    clearTimeout(delay);
    if (scrolling || reduced.matches || !fine.matches) return;
    if (el !== current) draw(null);
    if (el) delay = setTimeout(()=>{
      if (el.isConnected && !el.hidden && (el.matches(':hover') || el.matches('.glass-panel'))) draw(el);
    },el.matches('.glass-panel') ? 70 : 175);
  }
  document.addEventListener('pointerover', e=>{
    const el=e.target.closest(lensTargets);
    if (el && !el.contains(e.relatedTarget) && !document.querySelector('.glass-panel:not([hidden])')) select(el);
  });
  document.addEventListener('pointerout', e=>{
    const el=e.target.closest(lensTargets);
    if (el && !el.contains(e.relatedTarget) && !document.querySelector('.glass-panel:not([hidden])')) select(null);
  });
  document.addEventListener('folio:open',e=>select(e.target));
  document.addEventListener('folio:close',()=>select(null));
  function stopLens() { clearTimeout(delay); draw(null); }
  window.addEventListener('scroll',()=>{
    if(!scrolling) {scrolling=true; stopLens();document.body.classList.add('folio-moving');}
    clearTimeout(rest);
    rest=setTimeout(()=>{scrolling=false;document.body.classList.remove('folio-moving');},160);
  },{passive:true});
  document.addEventListener('pjax:send',stopLens);
  reduced.addEventListener('change',stopLens);

  // The launcher opens on hover or keyboard, and a click can pin it open.
  let launcher, pinned=false, hideTimer;
  function menu(node,show) {
    clearTimeout(hideTimer);
    launcher=node;
    if (!node) return;
    node.querySelector('.folio-launch').setAttribute('aria-expanded',String(show));
    node.querySelector('#site-links').hidden=!show;
    if (!show) {pinned=false;launcher=null;}
  }
  document.addEventListener('pointerover', e=>{
    const node=e.target.closest('#nav .back-home-button');
    if(node && e.pointerType==='mouse' && !node.contains(e.relatedTarget)) menu(node,true);
  });
  document.addEventListener('pointerout', e=>{
    if(launcher && !pinned && launcher.contains(e.target) && !launcher.contains(e.relatedTarget))
      hideTimer=setTimeout(()=>menu(launcher,false),150);
  });
  document.addEventListener('click',e=>{
    const button=e.target.closest('.folio-launch');
    if(button) {
      pinned=!pinned;
      menu(button.parentElement,pinned);
    } else if(launcher) menu(launcher,false);
  });
  document.addEventListener('focusin',e=>{
    if(launcher && !launcher.contains(e.target)) menu(launcher,false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && launcher) {
      launcher.querySelector('button').focus();
      menu(launcher,false);
    }
  });

  function startFlow() {
    const canvas=document.querySelector('#home_top .folio-flow');
    const hero=canvas?.parentElement, orb=hero?.querySelector('.scene-orb');
    const ctx=canvas?.getContext('2d');
    if (!ctx || !orb || typeof drawOrbFlow!=='function') return;
    const unbind=bindHeroLayers(hero,()=>!reduced.matches);
    let visible=false, frame, last=0, time=2.1, bend=0, aim=0;
    function drawFlow() {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      drawOrbFlow(ctx,orb,time,bend);
    }
    function tick(now) {
      if (now-last>=15) {
        if(last) time+=(now-last)/1000;
        last=now;
        bend+=(aim-bend)*.045;
        drawFlow();
      }
      frame=requestAnimationFrame(tick);
    }
    function play() {
      cancelAnimationFrame(frame);
      last=0;
      if(visible && !document.hidden && !reduced.matches) frame=requestAnimationFrame(tick);
    }
    const onScreen=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play();});
    const resize=new ResizeObserver(()=>{
      const ratio=Math.min(devicePixelRatio,1.6);
      canvas.width=canvas.clientWidth*ratio;
      canvas.height=canvas.clientHeight*ratio;
      ctx.setTransform(ratio,0,0,ratio,0,0);
      drawFlow();
    });
    const move=e=>{
      if (e.pointerType==='mouse') {
        const box=hero.getBoundingClientRect();
        aim=(e.clientY-box.top)/box.height-.5;
      }
    };
    const reset=()=>{aim=0;};
    hero.addEventListener('pointermove',move);
    hero.addEventListener('pointerleave',reset);
    document.addEventListener('visibilitychange',play);
    onScreen.observe(hero);
    resize.observe(hero);
    return ()=>{
      cancelAnimationFrame(frame);
      resize.disconnect();
      unbind();
      onScreen.disconnect();
      hero.removeEventListener('pointermove',move);
      hero.removeEventListener('pointerleave',reset);
      document.removeEventListener('visibilitychange',play);
    };
  }
  let watch, timer, words, stopFlow;
  function cleanup() {
    stopFlow?.();
    menu(launcher,false);
    watch?.disconnect();
    clearInterval(words);
    clearInterval(timer);
  }
  function init() {
    cleanup();
    stopFlow=startFlow();
    const line=document.querySelector('.folio-motto span');
    if (line && !reduced.matches) {
      const text=line.parentNode.getAttribute('aria-label');
      let i=0;
      line.classList.add('typing');
      line.textContent='';
      timer=setInterval(()=>{
        line.textContent=text.slice(0,++i);
        if (i>=text.length) {clearInterval(timer);line.classList.remove('typing');}
      },155);
    }
    if(line && reduced.matches) {
      line.textContent=line.parentNode.getAttribute('aria-label');
      line.classList.remove('typing');
    }
    watch=new IntersectionObserver(records=>{
      for (const r of records) r.target.classList.toggle('offstage', !r.isIntersecting);
    },{rootMargin:'80px'});
    document.querySelectorAll('.stack-window,.skills,.aboutsiteTips').forEach(el=>watch.observe(el));
    const box=document.querySelector('.aboutsiteTips');
    if(box && !reduced.matches) words=setInterval(()=>{
      if(document.hidden || box.classList.contains('offstage')) return;
      const now=box.querySelector('[data-show]');
      if(!now) return;
      const next=now.nextElementSibling || box.querySelector('.first-tips');
      box.querySelector('[data-up]')?.removeAttribute('data-up');
      now.removeAttribute('data-show');
      now.setAttribute('data-up','');
      next.setAttribute('data-show','');
    },2200);
    const welcome=document.querySelector('.hello-about');
    if(welcome && !welcome.dataset.bound) {
      welcome.dataset.bound='1';
      welcome.addEventListener('pointermove',e=>{
        if (reduced.matches || e.pointerType!=='mouse') return;
        const b=welcome.getBoundingClientRect();
        for (const s of welcome.querySelectorAll('.shape,.cursor'))
          s.style.transform='translate('+(e.clientX-b.left)+'px,'+(e.clientY-b.top)+'px)';
      });
    }
  }
  init();
  document.addEventListener('pjax:send',cleanup);
  document.addEventListener('pjax:complete',init);
  reduced.addEventListener('change',init);

  const pet = document.createElement('div');
  pet.id='folio-pet';
  pet.innerHTML='<button class="pet-body" type="button" aria-label="和 Disboundary 打招呼，可拖动" title="点我打招呼，拖动换位置"><img src="/img/folio/pet.webp" alt="" draggable="false"></button><button class="pet-hide" type="button" title="收起桌宠" aria-label="收起桌宠">−</button><div class="pet-talk" role="status" hidden></div>';
  document.body.appendChild(pet);
  const face=pet.querySelector('.pet-body'), hide=pet.querySelector('.pet-hide'), talk=pet.querySelector('.pet-talk');
  const lines=['百转千回，一笑了之。','最近在想，水流怎么绕过一片动着的叶子？','写累了，陪我听首歌吧。','今天读到哪一句，想把它留下来？'];
  let drag, dismiss, index=0, moved=false, position;
  const save=()=>{try {localStorage.setItem('folio-pet-v1',JSON.stringify({position,small:hide.hidden}));}catch{}};
  function place(x,y) {
    x=Math.max(4,Math.min(innerWidth-pet.offsetWidth-4,x));
    y=Math.max(65,Math.min(innerHeight-pet.offsetHeight-8,y));
    pet.style.left=x+'px';pet.style.top=y+'px';pet.style.bottom='auto';
    position=[x,y];
  }
  function fold(small) {
    talk.hidden=true;
    hide.hidden=small;
    pet.classList.toggle('small',small);
    face.title=small?'唤醒桌宠':'点我打招呼，拖动换位置';
    face.setAttribute('aria-label',small?'唤醒桌宠':'和 Disboundary 打招呼，可拖动');
    if(position) place(...position);
  }
  try {
    const data=JSON.parse(localStorage.getItem('folio-pet-v1')||'{}');
    if(Array.isArray(data.position) && data.position.length===2 && data.position.every(Number.isFinite)) position=data.position;
    fold(data.small ?? matchMedia('(max-width:768px)').matches);
  } catch {fold(false);}
  face.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    const r=pet.getBoundingClientRect();
    moved=false;
    drag={x:e.clientX,y:e.clientY,left:r.left,top:r.top};
    face.setPointerCapture(e.pointerId);
  });
  face.addEventListener('pointermove',e=>{
    if(!drag) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!moved && Math.hypot(dx,dy)<5) return;
    moved=true;talk.hidden=true;
    place(drag.left+dx,drag.top+dy);
  });
  face.addEventListener('lostpointercapture',()=>{
    drag=null;
    if(!moved) return;
    const r=pet.getBoundingClientRect();
    const blocks=Array.from(document.querySelectorAll('.folio-actions,#rightside-show,.folio-topic,.entry-preview button,#card-wechat,.card-info-social-icons,#pagination,.wechat-group button')).some(el=>{
      const b=el.getBoundingClientRect();
      return b.width && b.height && b.left<r.right-12 && b.right>r.left+12 && b.top<r.bottom && b.bottom>r.top;
    });
    if(blocks) place(4,Math.max(76,innerHeight-r.height-94));
    save();
  });
  face.addEventListener('click',e=>{
    if(e.detail && moved) {moved=false;return;}
    if(hide.hidden) {fold(false);save();return;}
    const r=pet.getBoundingClientRect();
    talk.style.left=Math.max(6-r.left, Math.min(12,innerWidth-216-r.left))+'px';
    talk.classList.toggle('below',r.top<170);
    talk.textContent=lines[index++%lines.length];
    talk.hidden=false;
    clearTimeout(dismiss);dismiss=setTimeout(()=>talk.hidden=true,3800);
    if(!reduced.matches) face.animate([{transform:'translateY(0)'},{transform:'translateY(-10px) rotate(-9deg)'},{transform:'translateY(0)'}],380);
  });
  hide.addEventListener('click',()=>{fold(true);save();face.focus({preventScroll:true});});
  window.addEventListener('resize',()=>{talk.hidden=true;if(position)place(...position);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape') talk.hidden=true;});
})();
