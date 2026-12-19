/* Delegation keeps newly rendered PJAX articles interactive. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  let active, opener;
  function close(returnFocus = false) {
    if (!active) return;
    const trigger = opener;
    active.hidden = true;
    active.dispatchEvent(new CustomEvent('folio:close', {bubbles:true}));
    active.style.removeProperty('max-height');
    trigger.setAttribute('aria-expanded', 'false');
    active = opener = null;
    if (returnFocus) trigger.focus();
  }
  function open(trigger) {
    if (trigger === opener) return;
    close();
    active = document.getElementById(trigger.getAttribute('aria-controls'));
    if (!active) return;
    opener = trigger;
    trigger.setAttribute('aria-expanded', 'true');
    active.hidden = false;
    active.dispatchEvent(new CustomEvent('folio:open', {bubbles:true}));
    active.classList.remove('flip');
    const height = active.offsetHeight;
    const button = trigger.getBoundingClientRect();
    const inset = active.matches('.reader-panel') ? 12 : 0;
    const roomAbove = button.top - 68 - inset;
    const roomBelow = innerHeight - button.bottom - 10 - inset;
    const above = active.closest('.entry-preview');
    const flip = above ? roomAbove < height && roomBelow > roomAbove
                       : roomBelow < height && roomAbove > roomBelow;
    active.classList.toggle('flip', flip);
    active.style.removeProperty('--shift');
    const right = active.offsetParent.getBoundingClientRect().left + active.offsetLeft + active.offsetWidth;
    const shift = above && innerWidth <= 480
      ? (innerWidth + active.offsetWidth) / 2 - right
      : Math.max(12 + active.offsetWidth - right, Math.min(0, innerWidth - 12 - right));
    active.style.setProperty('--shift', shift + 'px');
    active.style.maxHeight = Math.max(96, (above ? !flip : flip) ? roomAbove : roomBelow) + 'px';
  }
  document.addEventListener('click', e => {
    if (e.target.closest('.reader-close')) { close(true); return; }
    const trigger = e.target.closest('[data-glass-trigger]');
    if (trigger) {
      if (trigger === opener && (!mouse.matches || trigger.dataset.glassTrigger === 'click' || (e.detail === 0 && active.matches('.reader-panel')))) close();
      else open(trigger);
    } else if (!e.target.closest('.glass-group')) close();
  });
  document.addEventListener('pointerover', e => {
    const group = e.target.closest('.glass-group');
    if (!mouse.matches || (group?.matches('.entry-preview') && e.pointerType !== 'mouse') || !group || group.contains(e.relatedTarget)) return;
    const trigger = group.querySelector('[data-glass-trigger="hover"]');
    if (trigger) open(trigger);
  });
  document.addEventListener('pointerout', e => {
    const group = e.target.closest('.glass-group');
    if (!active || e.pointerType!=='mouse' || !group?.contains(active) || group.contains(e.relatedTarget)) return;
    if (group.matches(':focus-within') && document.activeElement?.matches(':focus-visible')) return;
    close();
  });
  window.addEventListener('blur',()=>close());
  document.addEventListener('pointercancel',()=>close());
  document.addEventListener('focusin', e => {
    if (active && !opener.closest('.glass-group').contains(e.target)) close();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && active) close(true); });
  document.addEventListener('pjax:send', () => close());
  window.addEventListener('resize', () => close());
  // Independent scale animation keeps the pointer tilt and the photo zoom intact.
  let wave, press;
  function clearPress() {
    press?.cancel();
    wave?.remove();
    wave=press=null;
  }
  function pulse(e) {
    if(reduced.matches || e.target.closest('.entry-preview')) return;
    const card=e.target.closest('.folio-home .folio-entry');
    if(!card) return;
    clearPress();
    const b=card.getBoundingClientRect();
    const x=e.type==='keydown' ? .5 : (e.clientX-b.left)/b.width;
    const y=e.type==='keydown' ? .5 : (e.clientY-b.top)/b.height;
    const layer=document.createElement('span');
    layer.className='entry-wave';
    layer.setAttribute('aria-hidden','true');
    layer.style.setProperty('--drop-x',100*x+'%');
    layer.style.setProperty('--drop-y',100*y+'%');
    layer.addEventListener('animationend',event=>{if(!event.pseudoElement && wave===layer) clearPress();});
    card.appendChild(layer);
    wave=layer;
    press=card.animate([
      {scale:'1',offset:0},
      {scale:'.975 .957',offset:.19},
      {scale:'1.009 1.016',offset:.53},
      {scale:'.998 .996',offset:.8},
      {scale:'1',offset:1}
    ],{duration:450,easing:'linear'});
  }
  document.addEventListener('pointerdown',e=>{
    if(e.isPrimary && e.button===0 && e.pointerType!=='touch') pulse(e);
  },{passive:true});
  document.addEventListener('pointerup',e=>{
    if(e.isPrimary && e.pointerType==='touch') pulse(e);
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(e.key==='Enter' && !e.repeat && e.target.closest('a')) pulse(e);
  });
  document.addEventListener('pointercancel',clearPress);
  window.addEventListener('blur',clearPress);
  document.addEventListener('pjax:complete',clearPress);
  reduced.addEventListener('change',clearPress);
  // Read geometry once per frame. The pointer light is local to each surface,
  // including the cover (which is shorter than its parent article).
  const surfaces = '.folio-entry,.folio-topic,.folio-home .card-widget,.folio-actions>a,.folio-recs>.glass-toggle,.liquid-panel,.menus_item_child,.back-menu-list-groups,.search-dialog,#rightMenu,#category-bar';
  let lit, frame=0, sample, thumb;
  // A topic changes width even after the cursor has stopped.
  const widths=new ResizeObserver(()=>{
    if (sample?.el===lit && lit && !frame) frame=requestAnimationFrame(reflect);
  });
  function release() {
    widths.disconnect();
    if(!lit) return;
    lit.classList.remove('lens-active');
    for (const prop of ['--shine-x','--shine-y','--tilt-x','--tilt-y','--pull-x','--pull-y','--flare']) lit.style.removeProperty(prop);
    if(thumb) {
      thumb.style.removeProperty('--cover-x');
      thumb.style.removeProperty('--cover-y');
    }
    lit=thumb=null;
  }
  function reflect() {
    frame=0;
    if(!sample) return;
    const {el,clientX,clientY}=sample;
    const slot=el.matches('.folio-entry') ? el.parentElement : null;
    if(!el.isConnected || !(slot || el).matches(':hover')) return clearMotion();
    const cover=el.matches('.folio-entry') ? el.querySelector('.entry-thumb') : null;
    const b=(slot || el).getBoundingClientRect(), c=cover?.getBoundingClientRect();
    if(!b.width || !b.height) return clearMotion();
    if(lit!==el) {
      release();lit=el;thumb=cover;el.classList.add('lens-active');
      if(el.matches('.folio-topic')) widths.observe(el);
    }
    const unit=t=>Math.min(1,Math.max(0,t));
    const u=unit((clientX-b.left)/b.width),v=unit((clientY-b.top)/b.height);
    const x=2*u-1,y=2*v-1;
    const set=(key,value)=>el.style.setProperty(key,value);
    set('--shine-x',(100*u).toFixed(2)+'%');
    set('--shine-y',(100*v).toFixed(2)+'%');
    if(el.matches('.folio-topic,.folio-entry')) {
      set('--tilt-x',((slot ? -9 : -4.5)*y).toFixed(2)+'deg');
      set('--tilt-y',((slot ? 11 : 5.5)*x).toFixed(2)+'deg');
    }
    if(el.matches('.folio-actions>a,.folio-recs>.glass-toggle')) {
      set('--pull-x',(x*5).toFixed(2)+'px');
      set('--pull-y',(y*3).toFixed(2)+'px');
    }
    if(el.matches('.folio-topic,.folio-entry,.folio-actions>a,.folio-recs>.glass-toggle,.card-widget,#category-bar'))
      set('--flare',Math.round(135+x*65-y*35)+'deg');
    if(c?.width && c.height) {
      cover.style.setProperty('--cover-x',((clientX-c.left)/c.width*100).toFixed(2)+'%');
      cover.style.setProperty('--cover-y',((clientY-c.top)/c.height*100).toFixed(2)+'%');
    }
  }
  function clearMotion() {
    cancelAnimationFrame(frame);
    frame=0;sample=null;
    release();
  }
  function track(e) {
    if(e.pointerType!=='mouse' || !mouse.matches || reduced.matches) return;
    const el=e.target.closest(surfaces) || e.target.closest('.entry-slot')?.firstElementChild;
    if(!el) {if(sample) clearMotion();return;}
    sample={el,clientX:e.clientX,clientY:e.clientY};
    if(!frame) frame=requestAnimationFrame(reflect);
  }
  document.addEventListener('pointermove',track,{passive:true});
  document.addEventListener('pointerover',track,{passive:true});
  document.addEventListener('transitionend',e=>{
    if(sample && e.target===lit && ['translate','flex-grow','transform'].includes(e.propertyName) && !frame)
      frame=requestAnimationFrame(reflect);
  });
  document.addEventListener('pointerout',e=>{
    if(!sample) return;
    const {el}=sample;
    const area=el.matches('.folio-entry') ? el.parentElement : el;
    if(!area.contains(e.relatedTarget)) clearMotion();
  });
  document.addEventListener('folio:close',clearMotion);
  document.addEventListener('pointercancel',clearMotion);
  window.addEventListener('blur',clearMotion);
  window.addEventListener('scroll',clearMotion,{passive:true});
  document.addEventListener('pjax:send',clearMotion);
  reduced.addEventListener('change',clearMotion);
})();
