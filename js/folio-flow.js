// The sphere floats independently of the pointer. Scale its travel with the artwork.
function floatOrb(orb, time) {
  const x = 3.2 * Math.sin(2 * Math.PI * time / 10.8)
  const y = -5.3 * Math.sin(2 * Math.PI * time / 6.4)
  orb.style.setProperty('--orb-drift', 'translate3d(' + x.toFixed(3) + '%, ' + y.toFixed(3) + '%, 0)')
}

// Read the new position in the same frame so the ribbons meet the moving sphere.
function drawOrbFlow(ctx, orb, time, bend) {
  floatOrb(orb, time)
  const bounds = ctx.canvas.getBoundingClientRect()
  const image = orb.getBoundingClientRect()
  const w = bounds.width, h = bounds.height
  if (!w || !h || !image.width) return
  const x = image.left - bounds.left + image.width / 2
  const y = image.top - bounds.top + image.height / 2
  const radius = image.width * .4
  const narrow = w / h < 2.25
  const lines = narrow ? 9 : 15
  const k = Math.max(.78, h / 432)
  const phase = (time / 7.2) % 1
  const swing = time * .36
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalCompositeOperation = 'lighter'

  // Measure distance along the curve, so light moves forward even around bends.
  const samples = 72
  const px = new Float32Array(samples + 1), py = new Float32Array(samples + 1)
  const length = new Float32Array(samples + 1)
  function curve(from, to, bx, by, cx, cy, ex, ey) {
    const ax = px[from], ay = py[from]
    for (let i = from + 1; i <= to; i++) {
      const t = (i - from) / (to - from), s = 1 - t
      px[i] = s*s*s*ax + 3*s*s*t*bx + 3*s*t*t*cx + t*t*t*ex
      py[i] = s*s*s*ay + 3*s*s*t*by + 3*s*t*t*cy + t*t*t*ey
      length[i] = length[i-1] + Math.hypot(px[i]-px[i-1],py[i]-py[i-1])
    }
  }
  function stroke(color, width, alpha) {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = color
    ctx.lineWidth = width * k
    ctx.stroke()
  }
  // Clip a continuous ribbon to its moving head and its fading tail.
  function ribbon(head, span, color, width, opacity) {
    const end = Math.min(1,head), start = Math.max(0,head - span)
    if (end - start < .002) return
    const total = length[samples]
    let i = 1
    function at(u) {
      const d = u * total
      while (i < samples && length[i] < d) i++
      const f = (d-length[i-1]) / (length[i]-length[i-1] || 1)
      return [px[i-1]+(px[i]-px[i-1])*f,py[i-1]+(py[i]-py[i-1])*f]
    }
    const a = at(start), first = i, b = at(end)
    ctx.beginPath()
    ctx.moveTo(...a)
    for (let p = first; p < i; p++) ctx.lineTo(px[p],py[p])
    ctx.lineTo(...b)
    // Keep the full gradient when the trail enters or leaves the visible curve.
    const ux = (b[0]-a[0]) / (end-start), uy = (b[1]-a[1]) / (end-start)
    const grad = ctx.createLinearGradient(
      a[0]+ux*(head-span-start),a[1]+uy*(head-span-start),
      a[0]+ux*(head-start),a[1]+uy*(head-start))
    grad.addColorStop(0,'rgba('+color+',0)')
    grad.addColorStop(.22,'rgba('+color+',.10)')
    grad.addColorStop(.5,'rgba('+color+',.48)')
    grad.addColorStop(.70,'rgba('+color+',.84)')
    grad.addColorStop(.79,'rgba(161,242,255,.94)')
    grad.addColorStop(.87,'rgba(128,236,255,.68)')
    grad.addColorStop(.95,'rgba('+color+',.14)')
    grad.addColorStop(1,'rgba('+color+',0)')
    const strength = opacity * Math.min(1,end * 7,Math.max(0,(1-start)/span))
    stroke(grad, width * 5, .095 * strength)
    stroke(grad, width * 2.35, .22 * strength)
    stroke(grad, width, strength)
  }
  for (let j = 0; j < lines; j++) {
    const side = j / (lines - 1) - .5
    const wave = Math.sin(swing + side * 3.6)
    const sway = Math.cos(swing * .71 + side * 3)
    const violet = j % 4 === 0
    const color = violet ? '151,147,255' : '57,206,255'
    if (narrow) {
      px[0] = -w * .04
      py[0] = h * (.92 + .20*side + .035*sway)
      // Bend up beside the fingertips, then enter from the lower left.
      const turn = Math.max(Math.min(w*.41, w<465?113:194),x-radius*1.45)
        + radius*(.32*side+.10*wave+.09*bend)
      const rise = y+radius*.86
      curve(0,42,turn*.65,h*(.96+.23*side+.06*sway),turn-radius*.22,h*.85,turn,rise)
      curve(42,samples,turn+radius*.13,rise-radius*.59,x-radius*.56,y+.07*radius,x,y)
    } else {
      px[0] = w * (.05 + side*.32)
      py[0] = h * (1.04 + side*.24)
      curve(0,samples,w*(.33+.034*wave),h*(1.03+.26*side+.10*sway),
        x-w*(.2+side*.11),y+h*(.57*side+.19*wave+bend*.29),x,y)
    }
    ctx.beginPath()
    ctx.moveTo(px[0],py[0])
    for (let i=1; i<=samples; i++) ctx.lineTo(px[i],py[i])
    const base = ctx.createLinearGradient(px[0],py[0],x,y)
    base.addColorStop(0,'rgba('+color+',.08)')
    base.addColorStop(.45,'rgba('+color+',.43)')
    base.addColorStop(.78,'rgba('+color+',.32)')
    base.addColorStop(1,'rgba('+color+',0)')
    stroke(base, 1.28, .88)
    stroke(base, 5, .105)
    // Neighboring crests stay together and converge at the orb.
    const offset = .065 * Math.sin(side*5 + swing) + side*.08
    const head = phase + offset * Math.sin(Math.PI*phase)**2
    const thickness = j%3===0 ? 2.35 : 1.55
    ribbon(head,.34,color,thickness,.91)
    if (head < .34) ribbon(1 + head,.34,color,thickness,.91)
    const echo = (head+.48)%1
    ribbon(echo,.22,color,1.35,.38)
    if (echo < .22) ribbon(1 + echo,.22,color,1.35,.38)
  }

  // Fade the converging ribbons inside the sphere so they never bleach its core.
  ctx.globalCompositeOperation = 'destination-out'
  ctx.globalAlpha = 1
  const fade = ctx.createRadialGradient(x,y,0,x,y,radius*1.12)
  fade.addColorStop(0,'rgba(0,0,0,1)')
  fade.addColorStop(.4,'rgba(0,0,0,.97)')
  fade.addColorStop(.78,'rgba(0,0,0,.68)')
  fade.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle = fade
  ctx.fillRect(x-radius*1.12,y-radius*1.12,radius*2.24,radius*2.24)

  ctx.restore()
  // Only modulate intensity. The sphere and halo share one composited transform.
  const hit = (.5 + .5 * Math.cos(phase * 2 * Math.PI)) ** 4
  orb.querySelector('.scene-glow').style.opacity = (.13 + .87 * hit).toFixed(3)
}

// Only update the artwork, leaving the buttons and glass hover controls alone.
function bindHeroLayers(hero, enabled) {
  const art = hero.querySelector('.orb-scene')
  const axis = value => Math.max(-1, Math.min(1, 2 * value - 1))
  function set(x, y) {
    art.style.setProperty('--scene-x', x.toFixed(3) + 'px')
    art.style.setProperty('--scene-y', y.toFixed(3) + 'px')
  }
  function move(event) {
    if (!enabled() || event.pointerType !== 'mouse') return
    const box = hero.getBoundingClientRect()
    set(axis((event.clientX-box.left)/box.width), axis((event.clientY-box.top)/box.height))
  }
  const reset = () => set(0, 0)
  hero.addEventListener('pointermove',move,{passive:true})
  hero.addEventListener('pointerleave',reset)
  window.addEventListener('blur',reset)
  return () => {
    reset()
    hero.removeEventListener('pointermove',move)
    hero.removeEventListener('pointerleave',reset)
    window.removeEventListener('blur',reset)
  }
}
