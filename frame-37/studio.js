(() => {
  const byId = id => document.getElementById(id);
  for (const icon of document.querySelectorAll('[data-f37-arrow]')) {
    icon.outerHTML = Frame37.arrow(icon.dataset.f37Arrow);
  }
  const pad = byId('pad');
  const pen = pad.getContext('2d');
  const choices = [...document.querySelectorAll('[data-sheet]')];
  const inks = [...document.querySelectorAll('input[name="palette"]')];
  const downloads = [...document.querySelectorAll('[data-download]')];
  const saved = byId('saved-file');
  const status = byId('download-status');
  let names = Frame37Files.sheets;
  const number = Frame37Files.sheetNumber;
  const [paper, ink] = Frame37.palettes[0];

  const samples = frame37Samples();
  let recipe = { story: true, take: 1, lines: [], palette: 0, photo: samples[0], partner: samples[1] };
  let second = recipe.partner;
  let slot = 0;
  let apart = false;
  let note = '';
  let draft = [];
  let pointer = null;
  let posters = [];
  let selected = 0;
  let preparing = false;
  let fileUrl = null;
  let revision = 0;
  const image = setupFrame37Image(pad, () => {
    pointer = null;
    drawPad();
  });
  const detailPoster = byId('poster');
  const closeLoupe = bindFrame37Loupe([...choices,detailPoster],
    button => posters[button === detailPoster ? selected : choices.indexOf(button)],
    () => byId('detail').hidden ? choices[selected] : detailPoster);
  const closeThread = bindFrame37Thread(byId('thread'),byId('thread-panel'),()=>posters);
  const press = createFrame37Press(choices, byId('strip'), byId('replay'));
  const updateSaved = setupFrame37Variations(() => ({ recipe, selected }), (item, index) => {
    image.edit(null);
    useSource(item);
    second = item.partner || otherSample(item.photo,1);
    selected = index;
    showEdition();
  });

  function useSource(next) {
    // Don't include a previous recipient's note when the artwork changes.
    if (note && (recipe.partner?.mask !== next.partner?.mask || recipe.partner?.src !== next.partner?.src ||
        recipe.photo?.src !== next.photo?.src || recipe.photo?.mask !== next.photo?.mask ||
        JSON.stringify(recipe.lines) !== JSON.stringify(next.lines))) setNote('');
    recipe = next;
    if (recipe.partner) second = recipe.partner;
  }

  function forgetDownload() {
    revision++;
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl = null;
    saved.hidden = true;
    saved.removeAttribute('href');
    status.textContent = '';
  }

  function showMark(index) {
    press.finish();
    closeLoupe();
    revealFrame37(posters[index], note, recipe.partner ? posters[1-index] : null);
  }

  function updateProof() {
    const data = posters[selected];
    const detail = !byId('detail').hidden;
    byId('proof-caption').textContent = '50 × 70 cm · ' + data.serial;
    byId('selected').value = String(selected);
    choices.forEach((button, index) => {
      button.closest('.f37-sheet').classList.toggle('is-selected', index === selected);
    });
    byId('series').hidden = detail;
    if (detail) closeThread();
    byId('join').hidden = detail || !recipe.partner;
    byId('all-sheets').innerHTML = Frame37.arrow('left') + (recipe.partner ? ' Both' : ' All three');
    byId('all-sheets').hidden = !detail;
    byId('replay').hidden = detail;
    if (detail) {
      const canvas = byId('proof');
      Frame37.paint(canvas.getContext('2d'), data, canvas.width / 1000);
      byId('poster').setAttribute('aria-label', 'Magnify ' + names[selected]);
      byId('proof-title').textContent = number(selected) + ' · ' + names[selected];
      const chapters = ['Trace starts with the outline.', 'Crossing reveals the details in the thread.', 'Return carries them into every figure.'];
      byId('loupe-help').textContent = (recipe.story && !recipe.partner ? chapters[selected]+' ' : '') +
        'Drag to magnify. Tap for a close-up. Use arrow keys to move.';
    } else {
      const pair = Boolean(recipe.partner);
      const photos = pair ? [recipe.photo,recipe.partner] : [recipe.photo];
      // Saved editions can contain samples from an earlier series.
      const current = photos.every(item => item?.demo && samples.some(s => s.mask === item.mask));
      const count = photos.filter(item => item?.demo).length;
      byId('proof-title').textContent = current ? 'Muybridge, 1878' :
        count === photos.length ? 'Saved sample' :
        pair ? (count ? 'One sample' : 'Your pair') : 'Your series';
      byId('loupe-help').textContent = 'Drag on a print to magnify it. Tap for a close-up or tap the title to enlarge the print.';
    }
  }

  function select(index, enlarge) {
    press.finish();
    closeLoupe();
    forgetDownload();
    selected = index;
    byId('detail').hidden = !enlarge;
    updateProof();
  }

  function enlarge(index) {
    select(index, true);
    byId('all-sheets').focus({ preventScroll: true });
    byId('proof-title').scrollIntoView({ block: 'start' });
  }

  function showSeries() {
    select(selected, false);
    choices[selected].focus({ preventScroll: true });
    byId('proof-title').scrollIntoView({ block: 'start' });
  }

  function updateJoin() {
    byId('series').classList.remove('intro');
    closeThread();
    byId('thread').hidden = apart || !recipe.partner;
    byId('series').classList.toggle('apart', apart && !!recipe.partner);
    byId('join').textContent = apart ? 'Join prints' : 'Separate';
    byId('join').setAttribute('aria-pressed', String(!apart));
  }

  function refresh(animate = false) {
    closeLoupe();
    forgetDownload();
    const pair = Boolean(recipe.partner);
    names = Frame37Files.namesFor(recipe);
    byId('pair-mode').setAttribute('aria-pressed', String(pair));
    byId('solo-mode').setAttribute('aria-pressed', String(!pair));
    byId('series').dataset.count = names.length;
    byId('selected').replaceChildren(...names.map((name,i)=>new Option(number(i)+' · '+name, i)));
    updateJoin();
    for (const [i,button] of choices.entries()) {
      const sheet = button.closest('.f37-sheet');
      sheet.hidden = i>=names.length;
      if (sheet.hidden) continue;
      sheet.querySelector('.f37-caption span').textContent = number(i)+' · '+names[i];
      button.setAttribute('aria-label','Inspect '+names[i]);
      button.setAttribute('aria-describedby','loupe-help');
      sheet.querySelector('.f37-caption').setAttribute('aria-label','Enlarge '+names[i]);
    }
    posters = names.map((_,index) => Frame37.art(recipe, index));
    byId('variation').value = String(recipe.take).padStart(2, '0');
    byId('previous').disabled = recipe.take <= 1;
    byId('next').disabled = recipe.take >= 999;
    inks.forEach((input, i) => { input.checked = i === recipe.palette; });
    byId('edit-partner').hidden = byId('swap').hidden = !pair;
    for (let i=0; i<(pair?2:1); i++) {
      const id = i ? 'partner-mark' : 'mark';
      const original = byId(id+'-photo');
      const stencil = byId(id);
      const poster = posters[i], picture = poster.photo;
      // Only show a photograph alongside its cutout when its owner has
      // enabled the reveal. Replacing a demo clears the previous pixels.
      original.hidden = !picture?.reveal || !picture.src;
      const input = original.getContext('2d');
      input.resetTransform();
      input.clearRect(0,0,original.width,original.height);
      if (!original.hidden) {
        input.setTransform(original.width,0,0,original.height,original.width/2,original.height/2);
        Frame37.source(input,poster);
      }
      const ctx = stencil.getContext('2d');
      ctx.setTransform(stencil.width,0,0,stencil.height,stencil.width/2,stencil.height/2);
      if (picture) {
        ctx.fillStyle=poster.bg;
        ctx.fillRect(-.5,-.5,1,1);
        Frame37.paintShape(ctx,poster.glyphs[0],poster.fg);
      } else Frame37.source(ctx,poster);
      const label = pair ? (i ? 'right' : 'left') : 'image';
      byId(i ? 'edit-partner' : 'edit').querySelector('span').innerHTML =
        picture?.demo ? (pair ? (i ? 'Right photo ' : 'Left photo ') : 'Choose image ') + Frame37.arrow('up') : 'Edit ' + label;
    }
    noteHint();
    press.show(posters, animate);
    updateProof();
    updateSaved();
  }

  document.querySelectorAll('[data-open]').forEach(button => {
    button.addEventListener('click', () => enlarge(Number(button.dataset.open)));
  });
  byId('join').addEventListener('click', () => { apart = !apart; updateJoin(); updateProof(); });
  byId('open37').addEventListener('click', () => showMark(selected));
  byId('swap').addEventListener('click', () => {
    recipe = { ...recipe, photo: recipe.partner, partner: recipe.photo };
    second = recipe.partner;
    selected = 1-selected;
    refresh(true);
  });
  async function mode(pair) {
    if (pair === Boolean(recipe.partner)) return;
    if (!byId('drawing').hidden) return;
    if (!recipe.photo) {
      // Preserve older hand-drawn favourites when adding a second print.
      const strokes = recipe.lines.length ? recipe.lines : Frame37.sample();
      const photo = drawingPhoto(strokes);
      await Frame37.preparePhoto(photo);
      recipe = { ...recipe, lines: [], photo };
    }
    if (pair && recipe.photo.demo && second?.mask === recipe.photo.mask)
      second = otherSample(recipe.photo,1);
    useSource({ ...recipe, story: true, partner: pair ? second : null });
    selected = 0;
    byId('detail').hidden = true;
    refresh(true);
  }
  byId('solo-mode').addEventListener('click', () => mode(false));
  byId('pair-mode').addEventListener('click', () => mode(true));
  byId('strip').addEventListener('click', () => showMark(selected));
  byId('all-sheets').addEventListener('click', showSeries);
  byId('left').addEventListener('click', () => select((selected + names.length - 1) % names.length, true));
  byId('right').addEventListener('click', () => select((selected + 1) % names.length, true));
  byId('selected').addEventListener('change', event => select(Number(event.target.value), !byId('detail').hidden));
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.key !== 'Escape' || byId('detail').hidden ||
        document.querySelector('dialog[open]') || !byId('site-index').hidden) return;
    showSeries();
  });
  inks.forEach((input, index) => {
    input.parentElement.style.setProperty('--pigment', Frame37.palettes[index][2]);
    input.addEventListener('change', () => { recipe = { ...recipe, palette: index }; refresh(); });
  });
  byId('previous').addEventListener('click', () => { recipe = { ...recipe, take: recipe.take - 1 }; refresh(); });
  byId('next').addEventListener('click', () => { recipe = { ...recipe, take: recipe.take + 1 }; refresh(); });

  function updateDrawingTools() {
    const empty = !image.present && draft.length === 0;
    document.querySelector('.f37-cross').hidden = !empty;
    byId('undo').disabled = byId('clear').disabled = byId('apply').disabled = empty || image.busy;
    byId('sample').hidden = !empty || image.busy;
    byId('draw-status').textContent = !image.present && draft.length >= 36 ? '36 strokes used. Undo a stroke to draw another.' : '';
  }

  function drawPad() {
    if (image.present) {
      image.paint();
      updateDrawingTools();
      return;
    }
    pen.setTransform(pad.width, 0, 0, pad.height, pad.width / 2, pad.height / 2);
    pen.fillStyle = ink;
    pen.fillRect(-0.5, -0.5, 1, 1);
    Frame37.glyph(pen, Frame37.stroke(draft), paper);
    updateDrawingTools();
  }

  function point(event, rect) {
    const clip = (v, limit) => Math.round(Math.max(-limit, Math.min(limit, v)) * 1000) / 1000;
    return [
      clip((event.clientX - rect.left) / rect.width - 0.5, 0.475),
      clip((event.clientY - rect.top) / rect.height - 0.5, 0.463)
    ];
  }

  // Keep a pen stroke from starting a touch-scroll gesture on the drawing surface.
  pad.addEventListener('touchstart', event => event.preventDefault(), { passive: false });

  pad.addEventListener('pointerdown', event => {
    if (image.present || image.busy || pointer !== null || event.button !== 0 || draft.length >= 36) return;
    event.preventDefault();
    pointer = event.pointerId;
    pad.setPointerCapture(pointer);
    const line = [point(event, pad.getBoundingClientRect())];
    draft.push(line);
    Frame37.glyph(pen, Frame37.stroke([line]), paper);
    updateDrawingTools();
  });

  function extendStroke(event) {
    if (event.pointerId !== pointer) return;
    const rect = pad.getBoundingClientRect();
    const line = draft[draft.length - 1];
    const samples = event.getCoalescedEvents ? event.getCoalescedEvents() : [];
    for (const sample of [...samples, event]) {
      if (line.length >= 250) break;
      const next = point(sample, rect);
      const last = line[line.length - 1];
      if (Math.hypot((next[0] - last[0]) * 1.5, next[1] - last[1]) <= 0.018) continue;
      line.push(next);
      Frame37.glyph(pen, Frame37.stroke([[last, next]]), paper);
    }
  }

  function finishStroke(event) {
    if (event.pointerId === pointer) pointer = null;
  }
  pad.addEventListener('pointermove', extendStroke);
  pad.addEventListener('pointerup', event => { extendStroke(event); finishStroke(event); });
  pad.addEventListener('pointercancel', finishStroke);
  pad.addEventListener('lostpointercapture', finishStroke);
  byId('undo').addEventListener('click', () => { pointer = null; draft.pop(); drawPad(); });
  byId('clear').addEventListener('click', () => { pointer = null; draft = []; drawPad(); });

  function showEdition(animate = false) {
    byId('drawing').hidden = true;
    byId('edition').hidden = byId('files').hidden = false;
    document.querySelector('.f37-mode').hidden = false;
    document.querySelector('.f37-gallery').inert = false;
    byId('workbench').classList.add('has-edition');
    byId('detail').hidden = true;
    refresh(animate);
    byId('proof-title').focus({ preventScroll: true });
    document.querySelector('.f37-heading').scrollIntoView({ block: 'start' });
  }

  function setImage(photo) {
    const field = slot ? 'partner' : 'photo';
    useSource({ ...recipe, story: true, lines: [], [field]: photo });
    selected = slot;
    image.edit(null);
    showEdition(true);
  }

  byId('apply').addEventListener('click', async () => {
    pointer = null;
    if (image.present) {
      const photo = await image.capture();
      if (photo) setImage(photo);
      return;
    }
    if (!draft.length) return;
    const photo = drawingPhoto(draft);
    await Frame37.preparePhoto(photo);
    setImage(photo);
  });
  function drawingPhoto(strokes) {
    const photo = frame37Cutout(ctx => {
      ctx.setTransform(240,0,0,160,120,80);
      Frame37.glyph(ctx, Frame37.stroke(strokes), ink);
    });
    photo.strokes = strokes;
    return photo;
  }
  function otherSample(other,slot) {
    return samples[slot].mask === other?.mask ? samples[1-slot] : samples[slot];
  }
  byId('sample').addEventListener('click', () => {
    setImage(otherSample(slot ? recipe.photo : recipe.partner,slot));
  });
  byId('cancel').addEventListener('click', () => {
    image.edit(null);
    showEdition();
    byId(slot?'edit-partner':'edit').focus({ preventScroll: true });
  });
  function edit(side) {
    slot = side;
    const photo = side ? recipe.partner : recipe.photo;
    select(side,false);
    draft = (photo?.strokes || recipe.lines || []).map(line=>line.slice());
    byId('workbench').classList.remove('has-edition');
    byId('edition').hidden = byId('files').hidden = true;
    document.querySelector('.f37-mode').hidden = true;
    document.querySelector('.f37-gallery').inert = true;
    byId('drawing').hidden = false;
    byId('cancel').hidden = false;
    byId('drawing-title').textContent = recipe.partner ? (slot?'Right print':'Left print') : 'Your image';
    byId('apply').firstChild.textContent = recipe.partner ? (slot?'Use on the right ':'Use on the left ') : 'Make posters ';
    image.edit(photo?.src && !photo.demo ? photo : null);
    byId('drawing-title').focus({ preventScroll: true });
    byId('drawing-title').scrollIntoView({ block: 'start' });
    if (photo?.demo) byId('image-file').click();
  }
  byId('edit').addEventListener('click', () => edit(0));
  byId('edit-partner').addEventListener('click', () => edit(1));

  document.querySelectorAll('[data-close]').forEach(button => {
    button.addEventListener('click', () => button.closest('dialog').close());
  });
  const editor = byId('note-editor');
  const words = byId('words');
  function countNote() {
    byId('count').textContent = words.value.length + ' / ' + words.maxLength;
    byId('use-note').disabled = !words.value.trim();
  }
  byId('write-note').addEventListener('click', () => {
    words.value = note;
    byId('remove-note').hidden = !note;
    countNote();
    editor.showModal();
  });
  words.addEventListener('input', countNote);
  function setNote(text) {
    note = text;
    forgetDownload();
    byId('write-note').textContent = note ? 'Edit note' : 'Add a note';
    noteHint();
    editor.close();
  }
  function noteHint() {
    const count = recipe.partner ? 'two' : 'three';
    byId('gallery-help').textContent = 'The ZIP includes a printing guide, ' + count +
      ' print PDFs, a preview and the gallery' + (note ? ' with your note.' : '.');
  }
  byId('note-form').addEventListener('submit', event => {
    event.preventDefault();
    setNote(words.value.trim());
  });
  byId('remove-note').addEventListener('click', () => setNote(''));
  editor.addEventListener('close', () => { words.value = ''; });

  async function download(format) {
    if (preparing) return;
    forgetDownload();
    const version = revision;
    preparing = true;
    downloads.forEach(button => { button.disabled = true; });
    byId('files').setAttribute('aria-busy', 'true');
    byId('support-submit').disabled = true;
    const series = posters;
    const index = selected;
    const serial = series[index].serial;
    const root = 'PROBNAYA-37-' + serial;
    const single = format === 'pdf' || format === 'png';
    const filename = root + (single ? '-' + number(index) : '') + '.' + format;
    const report = text => { if (version === revision) status.textContent = text; };
    try {
      report('Preparing ' + filename + '…');
      let file;
      if (format === 'zip') file = await Frame37Files.fullSet(recipe, series, report, note);
      else if (format === 'html') file = Frame37Files.gallery(recipe, serial, note);
      else if (format === 'pdf') file = await makePDF(series[index]);
      else file = await Frame37Files.posterPng(series[index]);
      if (version !== revision) return;
      fileUrl = URL.createObjectURL(file);
      saved.href = fileUrl;
      saved.download = filename;
      saved.hidden = false;
      saved.click();
      report(filename + ' is ready.');
    } catch (error) {
      console.error('Frame 37 export failed', error);
      report('The file could not be prepared. Your edition is here. Try the download again.');
    } finally {
      preparing = false;
      byId('files').removeAttribute('aria-busy');
      byId('support-submit').disabled = false;
      downloads.forEach(button => { button.disabled = false; });
    }
  }
  downloads.forEach(button => button.addEventListener('click', () => download(button.dataset.download)));
  Frame37Support.bind(() => download('zip'));
  drawPad();
  Promise.all(samples.map(Frame37.preparePhoto)).then(() => {
    byId('edition').hidden = byId('files').hidden = false;
    refresh();
    byId('series').classList.add('intro');
    if (location.hash === '#support') byId('go-support').click();
  });
})();
