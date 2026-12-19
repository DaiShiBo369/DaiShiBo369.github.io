(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  // Native glass is immediate. Keep the snapshot renderer opt-in for comparison.
  const useWebGL = new URLSearchParams(location.search).get('glass')==='webgl';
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
    if (!useWebGL || scrolling || reduced.matches || !fine.matches) return;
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
  window.addEventListener('blur',stopLens);
  document.addEventListener('pjax:send',stopLens);
  reduced.addEventListener('change',stopLens);

  // The launcher opens on hover or keyboard, and a click can pin it open.
  let launcher, pinned=false;
  function menu(node,show) {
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
      menu(launcher,false);
  });
  document.addEventListener('click',e=>{
    const button=e.target.closest('.folio-launch');
    if(button) {
      pinned=!pinned;
      menu(button.parentElement,pinned);
    } else if(launcher) menu(launcher,false);
  });
  window.addEventListener('blur',()=>menu(launcher,false));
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
    if(!ctx || !orb || typeof drawOrbFlow!=='function') return;
    const art=hero.querySelector('.orb-scene'), glow=orb.querySelector('.scene-glow');
    const light=document.createElement('span');
    light.className='hero-reflection';
    hero.querySelector('.hero-lens').appendChild(light);
    let visible=false, frame, last=0, time=2.1, bend=0, aim=0, geometry, point;
    let active=false, moved=false;
    function reset() {
      point=null;aim=0;
      if(!active) return;
      active=false;
      light.style.opacity='0';
      art.classList.remove('tracking');
      art.style.removeProperty('--scene-x');
      art.style.removeProperty('--scene-y');
    }
    function drawFlow() {
      ctx.clearRect(0,0,geometry.w,geometry.h);
      drawOrbFlow(ctx,orb,time,bend,geometry,glow);
    }
    function tick(now) {
      const dt=last?Math.min(now-last,64):0;
      last=now;
      if(point && moved) {
        moved=false;
        const b=hero.getBoundingClientRect();
        const x=point.clientX-b.left,y=point.clientY-b.top;
        if(x<0 || x>b.width || y<0 || y>b.height) reset();
        else {
          active=true;
          aim=y/b.height-.5;
          art.classList.add('tracking');
          art.style.setProperty('--scene-x',(2*x/b.width-1).toFixed(4)+'px');
          art.style.setProperty('--scene-y',(2*aim).toFixed(4)+'px');
          light.style.transform='translate3d('+x+'px,'+y+'px,0)';
          light.style.opacity='1';
        }
      }
      if(geometry) {
        time+=dt/1000;
        bend+=(aim-bend)*(1-Math.exp(-dt/(active?65:38)));
        drawFlow();
      }
      frame=requestAnimationFrame(tick);
    }
    function play() {
      cancelAnimationFrame(frame);
      last=0;
      if(visible && !document.hidden && !reduced.matches) frame=requestAnimationFrame(tick);
      else reset();
    }
    const onScreen=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play();});
    const resize=new ResizeObserver(()=>{
      const ratio=Math.min(devicePixelRatio,1.5);
      // Measure the unshifted sphere only on resize. Drawing and CSS then share
      // the same float offset, with no forced layout inside the animation loop.
      orb.style.transform='none';
      const b=canvas.getBoundingClientRect(), o=orb.getBoundingClientRect();
      if(!b.width || !b.height) return;
      geometry={w:b.width,h:b.height,x:o.left-b.left+o.width/2,y:o.top-b.top+o.height/2,size:o.width,
        px:new Float32Array(73),py:new Float32Array(73),length:new Float32Array(73),still:reduced.matches};
      canvas.width=Math.round(b.width*ratio);
      canvas.height=Math.round(b.height*ratio);
      ctx.setTransform(canvas.width/b.width,0,0,canvas.height/b.height,0,0);
      moved=true;
      drawFlow();
    });
    function move(e) {
      if(!reduced.matches && e.pointerType==='mouse') {point=e;moved=true;}
    }
    const scroll=()=>{if(point) moved=true;};
    hero.addEventListener('pointermove',move,{passive:true});
    hero.addEventListener('pointerenter',move,{passive:true});
    hero.addEventListener('pointerleave',reset);
    hero.addEventListener('pointercancel',reset);
    window.addEventListener('scroll',scroll,{passive:true});
    window.addEventListener('blur',reset);
    document.addEventListener('visibilitychange',play);
    onScreen.observe(hero);
    resize.observe(hero);
    return ()=>{
      cancelAnimationFrame(frame);
      resize.disconnect();onScreen.disconnect();
      reset();light.remove();
      orb.style.removeProperty('transform');
      hero.removeEventListener('pointermove',move);
      hero.removeEventListener('pointerenter',move);
      hero.removeEventListener('pointerleave',reset);
      hero.removeEventListener('pointercancel',reset);
      window.removeEventListener('scroll',scroll);
      window.removeEventListener('blur',reset);
      document.removeEventListener('visibilitychange',play);
    };
  }
  function typeMotto(line) {
    const text=line.parentNode.getAttribute('aria-label');
    if(!text || reduced.matches) return;
    const chars=Array.from(text);
    let count=0, erasing=false, visible=false, timeout;
    line.textContent='';
    line.classList.add('typing');
    function tick() {
      if(!visible || document.hidden) return;
      if(document.querySelector('#loading-box:not(.loaded)')) {
        timeout=setTimeout(tick,250);
        return;
      }
      count+=erasing ? -1 : 1;
      line.textContent=chars.slice(0,count).join('');
      line.classList.toggle('typing',count<chars.length);
      if(count===chars.length) erasing=true;
      if(!count) erasing=false;
      const wait=count===chars.length ? 8000 : !count ? 440 : erasing ? 52 : chars[count-1]==='，' ? 480 : 195;
      timeout=setTimeout(tick,wait);
    }
    function resume() {
      clearTimeout(timeout);
      line.classList.toggle('typing',visible && !document.hidden && count<chars.length);
      if(visible && !document.hidden) timeout=setTimeout(tick,count===chars.length ? 8000 : 480);
    }
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      resume();
    });
    observer.observe(line.parentNode);
    document.addEventListener('visibilitychange',resume);
    return ()=>{
      clearTimeout(timeout);
      observer.disconnect();
      document.removeEventListener('visibilitychange',resume);
      line.classList.remove('typing');
      line.textContent=text;
    };
  }
  let watch, stopMotto, words, stopFlow;
  function cleanup() {
    stopFlow?.();
    menu(launcher,false);
    watch?.disconnect();
    clearInterval(words);
    stopMotto?.();
  }
  function init() {
    cleanup();
    stopFlow=startFlow();
    const line=document.querySelector('.folio-motto span');
    stopMotto=line && typeMotto(line);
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
      const shapes=welcome.querySelectorAll('.shape,.cursor');
      let follow=0, point;
      function clear() {
        cancelAnimationFrame(follow);follow=0;
        for(const shape of shapes) shape.style.removeProperty('transform');
      }
      welcome.addEventListener('pointermove',e=>{
        if (reduced.matches || e.pointerType!=='mouse') return;
        point=e;
        if(!follow) follow=requestAnimationFrame(()=>{
          follow=0;
          if(!welcome.isConnected) return;
          const b=welcome.getBoundingClientRect();
          const transform='translate3d('+(point.clientX-b.left)+'px,'+(point.clientY-b.top)+'px,0)';
          for(const shape of shapes) shape.style.transform=transform;
        });
      },{passive:true});
      welcome.addEventListener('pointerleave',clear);
      welcome.addEventListener('pointercancel',clear);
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
    if(e.button!==0 || !e.isPrimary || drag) return;
    const r=pet.getBoundingClientRect();
    moved=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,w:r.width,h:r.height};
    drag.width=document.documentElement.clientWidth;
    drag.height=innerHeight;
    drag.originX=r.left;drag.originY=r.top;
    face.setPointerCapture(e.pointerId);
  });
  // During capture only the compositor translation changes. Commit the
  // final position before collision checks, even for a sub-frame flick.
  function paintDrag() {
    drag.frame=0;
    pet.style.transform='translate3d('+(drag.toX-drag.originX)+'px,'+(drag.toY-drag.originY)+'px,0)';
  }
  face.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!moved && Math.hypot(dx,dy)<5) return;
    moved=true;talk.hidden=true;
    drag.toX=Math.max(0,Math.min(drag.width-drag.w,drag.left+dx));
    drag.toY=Math.max(4,Math.min(drag.height-drag.h-4,drag.top+dy));
    if(!drag.frame) drag.frame=requestAnimationFrame(paintDrag);
  });
  face.addEventListener('lostpointercapture',e=>{
    if(drag?.id!==e.pointerId) return;
    if(moved) {
      cancelAnimationFrame(drag.frame);
      pet.style.removeProperty('transform');
      place(drag.toX,drag.toY);
    }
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
