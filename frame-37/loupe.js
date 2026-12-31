function revealFrame37(poster, note, other) {
  // A fresh dialog owns its own clock and pixels, including in the offline edition.
  const previous = document.getElementById('frame-reveal');
  if (previous) { previous.close(); previous.remove(); }
  const dialog = document.createElement('dialog');
  dialog.id = 'frame-reveal';
  dialog.className = 'f37-reveal';
  dialog.setAttribute('aria-labelledby', 'frame-title');
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="frame-title">PROBNAYA &nbsp; / &nbsp; FRAME 37</h2>
      <button type="submit" aria-label="Close frame" autofocus>×</button>
    </form>
    <canvas width="900" height="600"></canvas>
    <p dir="auto"></p>
    <div><span></span>
      <button class="f37-next" type="button" hidden></button>
      <button class="f37-replay" type="button" aria-label="Replay frame 37" title="Replay frame 37">${Frame37.arrow('replay')}</button>
    </div>`;
  const message = dialog.querySelector('p');
  message.textContent = note;
  message.hidden = !note;
  const next = dialog.querySelector('.f37-next');
  if (other) {
    next.hidden = false;
    next.innerHTML = other.index === 1 ? 'Right ' + Frame37.arrow('right') : Frame37.arrow('left') + ' Left';
    next.addEventListener('click', () => revealFrame37(other,note,poster));
  }
  dialog.querySelector('span').textContent = poster.serial;
  const canvas = dialog.querySelector('canvas');
  canvas.setAttribute('aria-label', poster.registration || poster.soloMark ? 'PROBNAYA mark' :
    poster.photo ? (poster.photo.reveal ? 'Your framed image' : 'Your silhouette') : 'Original mark');
  const ctx = canvas.getContext('2d');
  const replay = dialog.querySelector('.f37-replay');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const paper = poster.photo ? poster.bg : poster.fg;
  const ink = poster.photo ? poster.fg : poster.bg;
  const draw = poster.photo ? Frame37.paintShape : Frame37.glyph;
  let flight, request, start;

  function surface(width) {
    const tile = document.createElement('canvas');
    tile.width = width;
    tile.height = width * 2 / 3;
    return tile.getContext('2d');
  }

  function build() {
    // Stratify the landing sites inside the actual contour, retaining holes.
    const mask = surface(300);
    mask.setTransform(300, 0, 0, 200, 150, 100);
    draw(mask, poster.glyphs[0], ink);
    const pixels = mask.getImageData(0, 0, 300, 200).data;
    const inside = [];
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] >= 128) inside.push(i / 4);
    }
    const marks = poster.stamps.filter(s => s[6] >= 0);
    if (!inside.length || !marks.length) return null;
    const count = Math.min(1728, marks.length);
    let seed = Frame37.hash(poster.serial + '/' + poster.index);
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const end = [], begin = [];
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (let i = 0; i < count; i++) {
      const cell = inside[Math.floor((i + random()) * inside.length / count)];
      const x = 3 * (cell % 300 + random()), y = 3 * (Math.floor(cell / 300) + random());
      end.push({ x, y, theta: Math.atan2(y - 300, x - 450) });
      const stamp = marks[Math.floor(i * marks.length / count)];
      left = Math.min(left, stamp[0]); right = Math.max(right, stamp[0]);
      top = Math.min(top, stamp[1]); bottom = Math.max(bottom, stamp[1]);
      begin.push({ stamp, phase: i / count });
    }
    // Preserve the print's aspect and angular neighbourhoods as the ink turns.
    const scale = Math.min(844 / Math.max(1, right-left), 548 / Math.max(1, bottom-top));
    for (const p of begin) {
      p.x = (p.stamp[0] - (left + right) / 2) * scale;
      p.y = (p.stamp[1] - (top + bottom) / 2) * scale;
      p.theta = Math.atan2(p.y, p.x);
    }
    const byAngle = (a,b) => a.theta - b.theta;
    begin.sort(byAngle);
    end.sort(byAngle);
    // Rasterise each different ink and silhouette only once per opening.
    const tiles = new Map();
    const pitch = Math.max(5, Math.sqrt(inside.length * 9 / count) * 2.7);
    return begin.map(({ x, y, stamp, phase }, i) => {
      const [, , angle, width, , accent, k] = stamp;
      const color = (accent === 1 ? poster.ac : accent === 2 ? poster.secondary : ink) || ink;
      const key = k + color;
      if (!tiles.has(key)) {
        const g = surface(54);
        // A tiny handwritten dot still needs to read as ink during the flight.
        let x0 = .5, y0 = .5, x1 = -.5, y1 = -.5;
        for (const path of poster.glyphs[k]) for (const [a, b] of path) {
          x0 = Math.min(x0, a); y0 = Math.min(y0, b);
          x1 = Math.max(x1, a); y1 = Math.max(y1, b);
        }
        const scale = .94 / Math.max(x1 - x0, y1 - y0, .01);
        g.setTransform(54 * scale, 0, 0, 36 * scale, 27, 18);
        g.translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
        draw(g, poster.glyphs[k], color);
        tiles.set(key, g.canvas);
      }
      const site = end[(i + Math.floor(count / 7)) % count];
      const dx = site.x - (450 + x), dy = site.y - (300 + y);
      return {
        tile: tiles.get(key), x: 450 + x, y: 300 + y, dx, dy,
        bowX: -.36 * dy + 36 * (random() - .5),
        bowY: .36 * dx + 36 * (random() - .5),
        angle: Math.atan2(Math.sin(angle), Math.cos(angle)),
        delay: 160 + phase * 340 + random() * 85,
        size: Math.max(14, Math.min(34, width * scale)), pitch: pitch * (.92 + random() * .16)
      };
    });
  }

  // Two plates travel through 37 positions on the original 16-unit grid.
  // On the last exposure the bar crosses the frame at the lab mark's x=6.
  function register(position) {
    ctx.resetTransform();
    ctx.fillStyle = paper;
    ctx.fillRect(0,0,900,600);
    const unit = 26, shift = 4 * (36-position);
    ctx.save();
    ctx.translate(450-8.5*unit,300-8*unit);
    ctx.scale(unit,unit);
    ctx.strokeStyle = poster.registration.frame;
    ctx.lineWidth = 1;
    ctx.strokeRect(2.5-shift/unit,1.5,8,13);
    ctx.fillStyle = poster.registration.bar;
    ctx.fillRect(6+shift/unit,7,9,2);
    ctx.restore();
    for (let i=0; i<=36; i++) {
      ctx.fillStyle = i===position ? poster.ac : poster.registration.frame;
      ctx.globalAlpha = i===position ? 1 : .42;
      const x = 54 + 22*i;
      if (i===position) ctx.fillRect(x-6,546,12,12);
      else ctx.fillRect(x,546,2,i%6===0 ? 12 : 6);
    }
    ctx.globalAlpha = 1;
  }

  function source() {
    if (poster.registration) return register(36);
    ctx.setTransform(900, 0, 0, 600, 450, 300);
    Frame37.source(ctx, poster);
  }

  function finish() {
    cancelAnimationFrame(request);
    ctx.globalAlpha = 1;
    source();
    dialog.removeAttribute('aria-busy');
  }

  function ease(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }

  function step(now) {
    if (!dialog.open) return;
    const time = now - start;
    if (poster.registration) {
      const position = Math.floor(time / 44);
      if (position >= 36) return finish();
      register(position);
      request = requestAnimationFrame(step);
      return;
    }
    if (time >= (poster.photo?.reveal ? 2350 : 1920)) return finish();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 900, 600);
    const seal = ease((time - 1580) / 340);
    ctx.globalAlpha = 1 - seal;
    if (seal < 1) for (const p of flight) {
      const t = ease((time - p.delay) / 980);
      const arc = 4 * t * (1 - t);
      const a = p.angle * (1 - t) + arc * .42;
      const c = Math.cos(a), s = Math.sin(a);
      const w = p.size + (p.pitch - p.size) * t + arc * 6;
      ctx.setTransform(c, s, -s, c, p.x + p.dx * t + arc * p.bowX, p.y + p.dy * t + arc * p.bowY);
      ctx.drawImage(p.tile, -w / 2, -w / 3, w, w * 2 / 3);
    }
    if (seal > 0) {
      ctx.setTransform(900, 0, 0, 600, 450, 300);
      ctx.globalAlpha = seal;
      draw(ctx, poster.glyphs[0], ink);
    }
    if (time > 2040) {
      ctx.globalAlpha = ease((time - 2040) / 310);
      source();
    }
    request = requestAnimationFrame(step);
  }

  function play() {
    cancelAnimationFrame(request);
    replay.hidden = reduced.matches;
    if (reduced.matches) return finish();
    if (!poster.registration) {
      flight ||= build();
      if (!flight) { replay.hidden = true; return finish(); }
    }
    dialog.setAttribute('aria-busy', 'true');
    start = performance.now();
    step(start);
  }

  replay.addEventListener('click', play);
  reduced.addEventListener('change', play);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(request);
    reduced.removeEventListener('change', play);
    canvas.width = 0;
    message.textContent = '';
    dialog.remove();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  play();
}

// The studio and the downloaded gallery use the same print coordinates.
// A single lens can travel across the physical join between the two sheets.
function bindFrame37Loupe(buttons, getPoster, current) {
  const toggle = document.getElementById('loupe');
  const zoom = document.getElementById('zoom');
  const lens = document.createElement('canvas');
  lens.className = 'f37-lens';
  lens.width = lens.height = 800;
  const dot = document.createElement('i');
  dot.className = 'f37-point';
  for (const el of [lens,dot]) {
    el.hidden = true;
    el.setAttribute('aria-hidden','true');
    document.body.append(el);
  }
  let point, drag, pending, ignoreClick = false;
  const clamp = (n,min,max) => Math.max(min, Math.min(n,max));
  const enabled = () => toggle.getAttribute('aria-pressed') === 'true';
  const visible = () => buttons.filter(b => b.clientWidth > 0);

  function reset() {
    cancelAnimationFrame(pending);
    pending = 0;
    drag = point = null;
    lens.hidden = dot.hidden = zoom.hidden = true;
    toggle.setAttribute('aria-pressed','false');
  }

  function locate(event) {
    // Pointer capture keeps reporting the starting element after a crossing.
    const {clientX:x,clientY:y} = event;
    let distance = Infinity;
    for (const button of visible()) {
      const r = button.getBoundingClientRect();
      const cx = clamp(x,r.left,r.right), cy = clamp(y,r.top,r.bottom);
      const d = Math.hypot(x-cx,y-cy);
      if (d >= distance) continue;
      distance = d;
      point = {button, x:(cx-r.left)*1000/r.width, y:(cy-r.top)*1400/r.height,
        touch:event.pointerType !== 'mouse'};
    }
  }

  // Settle on real ink for keyboard access and for a tap in a paper margin.
  function nearest(button, x=500, y=700, thread=false) {
    const data = getPoster(button);
    let best = Infinity, at;
    for (const [px,py,,,,accent,k] of data.stamps) {
      if (thread && !accent) continue;
      if (k < 0 || px<0 || px>1000 || py<0 || py>1400) continue;
      const d = (px-x)**2 + (py-y)**2;
      if (d < best) { best = d; at = {button,x:px,y:py}; }
    }
    return at || (thread ? nearest(button,x,y) : {button,x,y});
  }

  function render(canvas, at, span) {
    const ctx = canvas.getContext('2d');
    const scale = canvas.width/span, radius = span/2;
    const origin = at.button.getBoundingClientRect();
    const data = getPoster(at.button);
    ctx.fillStyle = data.bg;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    function sheet(poster,x,clip=false) {
      const ox = canvas.width/2 - x*scale, oy = canvas.height/2 - at.y*scale;
      ctx.save();
      if (clip) {
        ctx.beginPath();
        ctx.rect(Math.round(ox),oy,Math.round(ox+1000*scale)-Math.round(ox),1400*scale);
        ctx.clip();
      }
      Frame37.paint(ctx,poster,scale,ox,oy,[x,at.y,radius]);
      ctx.restore();
    }
    if (data.pair && (at.x<radius || at.x>1000-radius)) {
      for (const other of visible()) {
        if (other === at.button) continue;
        const r = other.getBoundingClientRect();
        if (Math.abs(r.top-origin.top)>1 || Math.abs(r.width-origin.width)>1) continue;
        const offset = r.left>origin.left ? 1000 : -1000;
        if (Math.abs(Math.abs(r.left-origin.left)-origin.width)>1) continue;
        sheet(data,at.x,true);
        sheet(getPoster(other),at.x-offset,true);
        return;
      }
    }
    sheet(data,at.x);
  }

  function draw() {
    pending = 0;
    if (!point?.button.clientWidth) return reset();
    const rect = point.button.getBoundingClientRect();
    const x = rect.left + rect.width * point.x/1000;
    const y = rect.top + rect.height * point.y/1400;
    if (y<0 || y>innerHeight) return reset();
    const size = Math.min(point.touch || innerWidth<640 ? 214 : 306,innerWidth-10,innerHeight-10);
    const r = size/2;
    const cy = !point.touch ? y : y >= size+30 ? y-r-25 : y+r+25;
    lens.style.width = size+'px';
    lens.style.left = clamp(x-r,5,innerWidth-size-5)+'px';
    lens.style.top = clamp(cy-r,5,innerHeight-size-5)+'px';
    dot.style.left = x+'px';
    dot.style.top = y+'px';
    dot.hidden = !point.touch;
    render(lens,point,[115,72,44,28,17][zoom.valueAsNumber-1]);
    lens.hidden = false;
  }

  function schedule() {
    if (!pending) pending = requestAnimationFrame(draw);
  }

  function detail() {
    const at = nearest(point.button,point.x,point.y);
    const poster = getPoster(at.button);
    const dialog = document.createElement('dialog');
    dialog.className = 'f37-closeup';
    dialog.setAttribute('aria-label','Print detail');
    dialog.innerHTML = '<form method="dialog"><span></span><button aria-label="Close detail" autofocus>×</button></form><canvas width="1350" height="900" aria-label="Magnified impressions"></canvas>';
    dialog.querySelector('span').textContent = 'FRAME 37   /   '+poster.caption.trim()+'   ·   '+poster.serial;
    render(dialog.querySelector('canvas'),at,[44,32,24,18,15][zoom.valueAsNumber-1]);
    reset();
    dialog.addEventListener('click',e=>{ if (e.target===dialog) dialog.close(); });
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);
    dialog.showModal();
  }

  for (const button of buttons) {
    button.setAttribute('aria-haspopup','dialog');
    button.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      ignoreClick = false;
      drag = {id:e.pointerId,x:e.clientX,y:e.clientY};
      button.setPointerCapture(e.pointerId);
      locate(e);
      schedule();
    });
    button.addEventListener('pointermove', e => {
      if (!e.isPrimary || (drag && drag.id !== e.pointerId)) return;
      if (!drag && e.pointerType === 'touch') return;
      if (drag && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8) ignoreClick = true;
      locate(e);
      schedule();
    });
    button.addEventListener('pointerup', e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8) ignoreClick = true;
      locate(e);
      drag = null;
      schedule();
    });
    button.addEventListener('pointercancel', reset);
    button.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId) reset(); });
    button.addEventListener('pointerleave', e => {
      if (!drag && !enabled() && e.pointerType === 'mouse') reset();
    });
    button.addEventListener('click', e => {
      if (e.detail && ignoreClick) { ignoreClick = false; return; }
      if (!e.detail && point?.button !== button) point = nearest(button);
      if (e.detail && !point) locate(e);
      if (point) detail();
    });
    button.addEventListener('keydown', e => {
      const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if (!delta) return;
      e.preventDefault();
      if (point?.button !== button) point = nearest(button);
      point.x = clamp(point.x+delta[0]*8,0,1000);
      point.y = clamp(point.y+delta[1]*8,0,1400);
      schedule();
    });
  }

  toggle.addEventListener('click', () => {
    if (enabled()) return reset();
    const button = current();
    if (!button?.clientWidth) return;
    toggle.setAttribute('aria-pressed','true');
    zoom.hidden = false;
    point = nearest(button,500,700,true);
    schedule();
  });
  zoom.addEventListener('input',schedule);
  document.addEventListener('keydown', e => {
    if (e.key==='Escape' && point) { e.preventDefault(); reset(); }
  },true);
  function outside(e) {
    if (e.target===zoom || toggle.contains(e.target) || buttons.some(b=>b.contains(e.target))) return;
    reset();
  }
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('focusin',outside);
  window.addEventListener('scroll',() => {
    if (!enabled()) return reset();
    if (point) schedule();
  },{passive:true});
  window.addEventListener('resize',reset);
  window.addEventListener('blur',reset);
  return reset;
}
