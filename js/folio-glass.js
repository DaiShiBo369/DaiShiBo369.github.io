/* Delegation keeps newly rendered PJAX articles interactive. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  let active, opener, leaveTimer;
  function close(returnFocus = false) {
    clearTimeout(leaveTimer);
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
    if (group && active && group.contains(active)) clearTimeout(leaveTimer);
    if (!mouse.matches || (group?.matches('.entry-preview') && e.pointerType !== 'mouse') || !group || group.contains(e.relatedTarget)) return;
    const trigger = group.querySelector('[data-glass-trigger="hover"]');
    if (trigger) open(trigger);
  });
  document.addEventListener('pointerout', e => {
    const group = e.target.closest('.glass-group');
    if (!active || !mouse.matches || !group?.contains(active) || group.contains(e.relatedTarget) || group.contains(document.activeElement)) return;
    if (!active.matches('.reader-panel')) return close();
    // Allow a diagonal move from the small trigger into the wider sheet.
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      if (!group.matches(':hover,:focus-within')) close();
    }, 170);
  });
  document.addEventListener('focusin', e => {
    if (active && !opener.closest('.glass-group').contains(e.target)) close();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && active) close(true); });
  document.addEventListener('pjax:send', () => close());
  window.addEventListener('resize', () => close());
  // Coalesce pointer events into a single update per frame.
  const surfaces = '.folio-entry,.folio-topic,.folio-author,.folio-home .card-widget,.folio-actions>a,.glass-toggle,.folio-hero,.liquid-panel,.menus_item_child,.back-menu-list-groups,.search-dialog,#rightMenu,#category-bar';
  let lit, frame=0, sample;
  function release() {
    if (!lit) return;
    lit.classList.remove('lens-active');
    for (const prop of ['--shine-x','--shine-y','--tilt-x','--tilt-y','--pull-x','--pull-y','--flare']) lit.style.removeProperty(prop);
    lit = null;
  }
  function reflect() {
    frame=0;
    const {target,clientX,clientY} = sample;
    const el=target.closest(surfaces);
    if (lit !== el) release();
    if (!el?.isConnected || !mouse.matches || reduced.matches) return;
    lit=el;
    const b=el.getBoundingClientRect();
    const axis=t=>Math.min(1,Math.max(-1,t*2-1));
    const x=axis((clientX-b.left)/b.width), y=axis((clientY-b.top)/b.height);
    const pose={
      '--shine-x':(50+54*x)+'%', '--shine-y':(50+54*y)+'%',
      '--tilt-x':(-4.5*y)+'deg', '--tilt-y':(5.5*x)+'deg',
      '--pull-x':(x*5)+'px', '--pull-y':(y*3)+'px',
      '--flare':(135+x*65-y*35)+'deg'
    };
    const keys = el.matches('.folio-hero,.folio-actions>a,.glass-toggle') ? ['--pull-x','--pull-y','--flare']
      : el.matches('.folio-topic,.folio-entry') ? ['--shine-x','--shine-y','--tilt-x','--tilt-y','--flare']
      : ['--shine-x','--shine-y'];
    for (const key of keys) el.style.setProperty(key,pose[key]);
    el.classList.add('lens-active');
  }
  function clearMotion() {
    if (frame) cancelAnimationFrame(frame);
    frame=0;
    release();
  }
  document.addEventListener('pointermove', e => {
    if (e.pointerType!=='mouse' || !mouse.matches || reduced.matches) return;
    sample=e;
    if (!frame) frame=requestAnimationFrame(reflect);
  }, {passive:true});
  document.addEventListener('pointerout', e=>{
    if (lit && !lit.contains(e.relatedTarget)) clearMotion();
  });
  window.addEventListener('blur',clearMotion);
  document.addEventListener('pjax:send',clearMotion);
  reduced.addEventListener('change',clearMotion);
})();
