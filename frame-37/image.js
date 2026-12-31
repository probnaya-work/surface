// Ignore small background islands that only touch the figure at a narrow
// bridge. Find substantial connected interiors, then restore their edges.
// Never prune separate strokes in a drawing or an existing alpha channel.
function frame37Foreground(scores, cut) {
  const size = Math.sqrt(scores.length);
  const solid = scores.map(v => v >= cut ? 1 : 0);
  const inner = solid.slice();
  const radius = solid.reduce((sum, v) => sum + v, 0) > 8000 ? 6 : 2;
  for (let pass = 0; pass < radius; pass++) {
    const source = inner.slice();
    for (let i=0; i<source.length; i++) {
      if (!source[i]) continue;
      const x = i % size;
      if ((x && !source[i-1]) || (x<size-1 && !source[i+1]) ||
          (i>=size && !source[i-size]) || (i<source.length-size && !source[i+size])) inner[i] = 0;
    }
  }
  const groups = [];
  let largest = 0;
  for (let i=0; i<inner.length; i++) {
    if (!inner[i]) continue;
    const queue = [i];
    inner[i] = 0;
    for (let j=0; j<queue.length; j++) {
      const k = queue[j], x = k % size;
      for (const p of [k-size,k+size,x ? k-1 : -1,x<size-1 ? k+1 : -1]) {
        if (inner[p]) { inner[p] = 0; queue.push(p); }
      }
    }
    groups.push(queue);
    largest = Math.max(largest, queue.length);
  }
  if (largest < 200) return solid;
  for (const group of groups) {
    if (group.length >= Math.max(9, largest * .004)) for (const k of group) inner[k] = 1;
  }
  for (let pass = 0; pass <= radius; pass++) {
    const source = inner.slice();
    for (let i=0; i<source.length; i++) {
      if (!solid[i] || source[i]) continue;
      const x = i % size;
      if ((x && source[i-1]) || (x<size-1 && source[i+1]) ||
          source[i-size] || source[i+size]) inner[i] = 1;
    }
  }
  return inner;
}

// Sample the visible part of the subject into a fixed-size stencil. The
// underlying JPEG and model scores are never needed by the print renderer.
function stencilFrame37(state, w, h, left, top) {
  const { mode, channels, cut, detail } = state;
  const { maskWidth: W, maskHeight: H } = Frame37;
  const mask = new Uint8Array(W * H);
  const light = new Uint8Array(mask.length);
  const values = channels[mode];
  const size = Math.sqrt(values.length);
  if (mode === 'subject' && state.subjectCut !== cut) {
    state.foreground = frame37Foreground(values, cut);
    state.subjectCut = cut;
  }
  const dx = 900 / W, dy = 600 / H;
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const px = Math.floor(((x + .5) * dx - left) * size / w);
      const py = Math.floor(((y + .5) * dy - top) * size / h);
      if (px < 0 || px >= size || py < 0 || py >= size) continue;
      const k = py * size + px;
      if (mode === 'subject' ? !state.foreground[k] : values[k] < cut || (channels.alpha && channels.alpha[k] < 30)) continue;
      mask[i] = 255;
      light[i] = channels.light[k];
    }
  }
  if (mode !== 'subject' || !detail) return mask;

  // Match the source exposure using only the framed subject. A clipped
  // highlight or a bright background must not set the threshold for a face.
  const histogram = new Uint32Array(256);
  let count = 0;
  for (let i=0; i<mask.length; i++) if (mask[i]) {
    histogram[light[i]]++;
    count++;
  }
  function percentile(fraction) {
    let n = 0;
    for (let i=0; i<histogram.length; i++) {
      n += histogram[i];
      if (n >= count * fraction) return i;
    }
    return 255;
  }
  const low = percentile(.05), high = percentile(.95);
  const exposure = low + Math.max(32, high-low) * (.98 - .62 * detail / 100);
  const result = mask.slice();
  for (let y=2; y<H-2; y++) {
    for (let x=2; x<W-2; x++) {
      const i = y * W + x;
      if (!mask[i] || !mask[i-1] || !mask[i+1] || !mask[i-W] || !mask[i+W] ||
          !mask[i-2] || !mask[i+2] || !mask[i-2*W] || !mask[i+2*W]) continue;
      let sum = 0, samples = 0;
      for (let row=Math.max(0,y-5); row<=Math.min(H-1,y+5); row+=2) {
        for (let col=Math.max(0,x-5); col<=Math.min(W-1,x+5); col+=2) {
          const k = row*W+col;
          if (mask[k]) { sum += light[k]; samples++; }
        }
      }
      // Deep shadows stay ink. Light areas become paper while local
      // contrast retains the eyes, fingers and the edge of a lens.
      const mean = samples ? sum / samples : light[i];
      if (light[i] > .59 * mean + .41 * exposure) result[i] = 0;
    }
  }
  return result;
}

// Keep editable images local. Only explicitly saved variations persist across visits.
function setupFrame37Image(pad, redraw) {
  const byId = id => document.getElementById(id);
  const input = byId('image-file');
  const choose = byId('choose-image');
  const remove = byId('remove-image');
  const status = byId('image-status');
  const controls = byId('framing');
  const paper = Frame37.palettes[0][0];
  const ctx = pad.getContext('2d');
  const originals = new WeakMap();
  let active = null;
  let loading = false;
  let drag = null;
  let request = 0;
  let controller;
  const preview = byId('silhouette');
  const method = byId('method');
  const cut = byId('cut');
  const detail = byId('detail-level');
  const reveal = byId('reveal-photo');

  function update() {
    const framed = Boolean(active);
    const crop = active && active.original && active.fill;
    choose.firstElementChild.textContent = framed ? 'Change image' : 'Choose image';
    byId('draw-tools').hidden = framed;
    byId('photo-tools').hidden = !framed;
    byId('image-help').hidden = !framed;
    byId('silhouette-tools').hidden = !framed;
    if (framed) {
      preview.nextElementSibling.hidden = !active.original;
      for (const option of method.options) option.hidden = !active.channels?.[option.value];
      method.value = active.mode;
      cut.value = active.cut;
      detail.value = active.detail;
      detail.parentElement.hidden = active.mode !== 'subject';
      reveal.checked = active.reveal;
    }
    controls.hidden = !active?.original;
    byId('portrait').hidden = !active?.channels?.subject;
    byId('portrait').setAttribute('aria-pressed', String(!!active?.portrait));
    byId('image-intro').textContent = framed
      ? 'Each line is made of your silhouette.'
      : 'Draw below, drop a photo or paste an image.';
    byId('fit').setAttribute('aria-pressed', String(!active?.fill));
    byId('fill').setAttribute('aria-pressed', String(Boolean(crop && !active.portrait)));
    byId('crop-help').hidden = !crop;
    pad.classList.toggle('is-photo', framed);
    pad.classList.toggle('can-pan', Boolean(crop));
    pad.tabIndex = crop ? 0 : -1;
    pad.setAttribute('aria-label', crop ? 'Move image with arrow keys' : framed ? 'Framed image' : 'Drawing pad');
    redraw();
  }

  function paint() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!active.original) {
      ctx.setTransform(pad.width, 0, 0, pad.height, pad.width / 2, pad.height / 2);
      Frame37.source(ctx, { photo: active.saved }, true);
    } else {
      const { original, fill, matte } = active;
      const scale = active.portrait || (fill ? Math.max : Math.min)(pad.width / original.width, pad.height / original.height);
      const w = original.width * scale, h = original.height * scale;
      const clamp = (value, limit) => Math.max(-limit, Math.min(value, limit));
      active.x = clamp(active.x, Math.max(0, (w - pad.width) / 2));
      active.y = clamp(active.y, Math.max(0, (h - pad.height) / 2));
      const left = (pad.width - w) / 2 + active.x, top = (pad.height - h) / 2 + active.y;
      ctx.fillStyle = matte;
      ctx.fillRect(0, 0, pad.width, pad.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(original, left, top, w, h);
      active.mask = stencilFrame37(active, w, h, left, top);
    }
    const paths = Frame37.traceMask(active.mask);
    active.empty = !paths.length;
    const g = preview.getContext('2d');
    g.setTransform(preview.width, 0, 0, preview.height, preview.width/2, preview.height/2);
    g.fillStyle = paper;
    g.fillRect(-.5, -.5, 1, 1);
    Frame37.paintShape(g, paths, Frame37.palettes[0][1]);
    byId('cut-status').textContent = active.empty
      ? 'No silhouette here. Move the edge slider or try the other ink.'
      : active.fallback ? 'Using contrast. Try dark or light ink to isolate your mark.' : '';
  }

  // Make both white-on-transparent and dark-on-transparent artwork visible.
  function backdrop(canvas) {
    const test = document.createElement('canvas');
    test.width = test.height = 48;
    const g = test.getContext('2d');
    g.drawImage(canvas, 0, 0, 48, 48);
    const pixels = g.getImageData(0, 0, 48, 48).data;
    let coverage = 0, brightness = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = pixels[i + 3];
      coverage += alpha;
      brightness += (pixels[i] + pixels[i + 1] + pixels[i + 2]) * alpha / 3;
    }
    if (!coverage) throw new Error('Empty image');
    const average = brightness / coverage;
    const transparent = coverage < 48 * 48 * 245;
    return (transparent ? average > 158 : average < 82) ? Frame37.palettes[0][1] : paper;
  }

  async function load(file) {
    if (!file) return;
    controller?.abort();
    controller = new AbortController();
    const id = ++request;
    loading = true;
    drag = null;
    status.textContent = 'Opening image…';
    update();
    const url = URL.createObjectURL(file);
    try {
      if (file.type && !file.type.startsWith('image/')) throw new Error('Invalid format');
      const image = new Image();
      image.src = url;
      await image.decode();
      if (request !== id) return;
      const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
      const original = document.createElement('canvas');
      original.width = Math.max(1, Math.round(image.naturalWidth * scale));
      original.height = Math.max(1, Math.round(image.naturalHeight * scale));
      original.getContext('2d').drawImage(image, 0, 0, original.width, original.height);
      const matte = backdrop(original);
      status.textContent = 'Finding the silhouette on this device…';
      const detection = await findFrame37Subject(original, controller.signal);
      if (request !== id) return;
      active = { original, matte, fill: false, x: 0, y: 0, ...detection, cut: detection.mode === 'subject' ? 178 : 128, detail: 68, reveal: false };
      status.textContent = '';
    } catch {
      if (request === id) status.textContent = 'Could not open this image. Try a JPEG, PNG or WebP.';
    } finally {
      URL.revokeObjectURL(url);
      if (request === id) {
        loading = false;
        update();
      }
    }
  }

  function edit(photo) {
    controller?.abort();
    ++request;
    loading = false;
    drag = null;
    status.textContent = '';
    active = photo ? {
      ...originals.get(photo), photo, saved: photo, reveal: !!photo.reveal,
      mask: Uint8Array.from(atob(photo.mask), ch => ch.charCodeAt(0))
    } : null;
    update();
  }

  async function capture() {
    if (active.empty || loading) return;
    if (active.photo) return active.photo;
    const id = ++request;
    loading = true;
    drag = null;
    update();
    try {
      let src = !active.original ? active.saved.src : pad.toDataURL('image/jpeg', 0.92);
      if (src.length > Frame37.maxPhotoLength) src = pad.toDataURL('image/jpeg', 0.78);
      if (src.length > Frame37.maxPhotoLength) throw new Error('Image too large');
      const photo = { src, mask: Frame37.pack(active.mask), cut: 128, reveal: active.reveal };
      await Frame37.preparePhoto(photo);
      if (id !== request) return;
      if (active.original) originals.set(photo, { ...active, photo: null, saved: null });
      active.photo = photo;
      return photo;
    } catch {
      if (request === id) status.textContent = 'Could not prepare this frame. Choose a different image.';
    } finally {
      if (request === id) {
        loading = false;
        update();
      }
    }
  }

  for (const control of [method, cut, detail, reveal]) {
    control.addEventListener('input', () => {
      if (!active || loading) return;
      active.photo = null;
      active.reveal = reveal.checked;
      if (active.original) {
        if (active.mode !== method.value) cut.value = method.value === 'subject' ? 178 : 128;
        active.mode = method.value;
        active.cut = Number(cut.value);
        active.detail = Number(detail.value);
      }
      update();
    });
  }
  choose.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    load(input.files[0]);
    input.value = '';
  });
  const panel = byId('drawing');
  panel.addEventListener('dragover', event => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    panel.classList.add('is-dropping');
  });
  panel.addEventListener('dragleave', event => {
    if (!panel.contains(event.relatedTarget)) panel.classList.remove('is-dropping');
  });
  panel.addEventListener('drop', event => {
    event.preventDefault();
    panel.classList.remove('is-dropping');
    load(event.dataTransfer.files[0]);
  });
  document.addEventListener('paste', event => {
    if (panel.hidden || document.querySelector('dialog[open]') || !byId('site-index').hidden) return;
    const file = [...event.clipboardData.files].find(item => item.type.startsWith('image/'));
    if (file) { event.preventDefault(); load(file); }
  });
  remove.addEventListener('click', () => { edit(null); choose.focus(); });

  function reframe(fill, x, y) {
    if (!active?.original || loading) return;
    if (fill !== active.fill || x !== active.x || y !== active.y) active.photo = null;
    Object.assign(active, { fill, x, y });
    redraw();
  }
  byId('portrait').addEventListener('click', () => {
    if (!active?.original || loading) return;
    const scores = active.channels.subject;
    const mask = frame37Foreground(scores, active.mode === 'subject' ? active.cut : 178);
    const size = Math.sqrt(mask.length);
    let l = size, t = size, r = 0, b = 0;
    for (let i=0; i<mask.length; i++) {
      if (!mask[i]) continue;
      const x = i % size, y = Math.floor(i / size);
      l = Math.min(l,x); r = Math.max(r,x+1);
      t = Math.min(t,y); b = Math.max(b,y+1);
    }
    if (t >= b) return;
    const { width, height } = active.original;
    const fraction = Math.min(1, (b-t) / size * .48);
    const scale = pad.height / (fraction * height);
    const x = (.5 - (l+r)/(2*size)) * width * scale;
    const y = (.5 - t/size + .035*fraction) * height * scale - pad.height/2;
    active.portrait = scale;
    active.photo = null;
    reframe(true, x, y);
    update();
  });
  for (const name of ['fit', 'fill']) {
    byId(name).addEventListener('click', () => {
      if (!active || loading) return;
      if (active.portrait) active.photo = null;
      active.portrait = 0;
      reframe(name === 'fill', 0, 0);
      update();
    });
  }
  pad.addEventListener('pointerdown', event => {
    if (!active?.fill || loading || drag || event.button !== 0) return;
    pad.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: active.x, y: active.y, left: event.clientX, top: event.clientY };
  });
  pad.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const scale = pad.width / pad.getBoundingClientRect().width;
    reframe(true, drag.x + (event.clientX - drag.left) * scale, drag.y + (event.clientY - drag.top) * scale);
  });
  pad.addEventListener('lostpointercapture', event => { if (drag?.id === event.pointerId) drag = null; });
  pad.addEventListener('keydown', event => {
    if (!active?.fill) return;
    const delta = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
    if (!delta) return;
    event.preventDefault();
    reframe(true, active.x + delta[0], active.y + delta[1]);
  });
  return { edit, paint, capture, get present() { return Boolean(active); }, get busy() { return loading || Boolean(active?.empty); } };
}
