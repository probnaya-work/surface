// Keep only explicitly saved artwork. A gift note belongs to the current
// gallery, so it never enters browser storage or a comparison thumbnail.
function setupFrame37Variations(current, restore) {
  const key = 'probnaya:frame-37:saved-v3';
  const keep = document.getElementById('keep');
  const compare = document.getElementById('compare');
  const fromDrawing = document.getElementById('show-saved');
  const modal = document.getElementById('saved-prints');
  const list = document.getElementById('shortlist');
  const tabs = [...modal.querySelectorAll('[data-compare]')];
  const status = document.getElementById('save-status');
  const names = ['Blue', 'Ink', 'Red'];
  let temporary = false;
  let saved = read();
  let sheet = 0;

  function validPoint(point) {
    return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)
      && Math.abs(point[0]) <= 0.475 && Math.abs(point[1]) <= 0.463;
  }

  function validLines(lines) {
    return Array.isArray(lines) && lines.length <= 36 &&
      lines.every(line => Array.isArray(line) && line.length >= 1 && line.length <= 250 && line.every(validPoint));
  }
  function validPhoto(photo) {
    if (!photo) return true;
    const mask = typeof photo.mask === 'string' && photo.mask.length === Frame37.maskWidth * Frame37.maskHeight * 4 / 3
      && /^[A-Za-z0-9+/]+$/.test(photo.mask);
    if (!photo.src) return mask && (photo.demo === true || validLines(photo.strokes));
    return typeof photo.src === 'string' && photo.src.length <= Frame37.maxPhotoLength
      && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(photo.src) && (photo.mask === undefined || mask);
  }
  function valid(item) {
    return item && Number.isInteger(item.take) && item.take >= 1 && item.take <= 999
      && [0, 1, 2].includes(item.palette) && validLines(item.lines)
      && (!item.photo || !item.lines.length) && (!item.partner || (item.story && item.photo))
      && validPhoto(item.photo) && validPhoto(item.partner);
  }
  function clean(photo) {
    if (!photo) return null;
    return {src:photo.src, mask:photo.mask, cut:128, reveal:photo.reveal===true,
      demo:photo.demo===true, strokes:validLines(photo.strokes) ? photo.strokes : undefined};
  }

  function read() {
    try {
      // A v2 drawing still renders exactly. Leave old sample sets in the original studio.
      const current = localStorage.getItem(key);
      const entries = JSON.parse(current ?? localStorage.getItem('probnaya:frame-37:saved-v2') ?? '[]');
      if (!Array.isArray(entries)) return [];
      return entries.slice(0, 3).filter(valid)
        .filter(item => current !== null || item.lines.length > 0)
        .map(({ take, palette, lines, story, photo, partner }) => ({
          take, palette, lines, story:!!story, photo:clean(photo),partner:clean(partner)
        }));
    } catch (error) {
      temporary = !(error instanceof SyntaxError);
      return [];
    }
  }

  function savedIndex() {
    const { take, palette, lines, photo, partner, story } = current().recipe;
    return saved.findIndex(item => item.take === take && item.palette === palette
      && !!item.story === !!story && item.partner?.src === partner?.src
      && item.partner?.mask === partner?.mask && !!item.partner?.reveal === !!partner?.reveal
      && item.photo?.src === photo?.src && item.photo?.mask === photo?.mask
      && !!item.photo?.reveal === !!photo?.reveal && JSON.stringify(item.lines) === JSON.stringify(lines));
  }

  function update() {
    const active = savedIndex() !== -1;
    keep.setAttribute('aria-pressed', String(active));
    keep.textContent = active ? 'Saved ✓' : 'Save variation';
    keep.title = active ? 'Remove this variation' : 'Save up to three variations on this device';
    compare.hidden = fromDrawing.hidden = !saved.length;
    compare.textContent = 'Compare (' + saved.length + ')';
    fromDrawing.textContent = 'Saved variations (' + saved.length + ')';
    status.textContent = temporary && saved.length ? 'Saved in this tab until it closes.' : '';
  }

  function store() {
    try {
      localStorage.setItem(key, JSON.stringify(saved));
      temporary = false;
    } catch {
      temporary = true;
    }
    update();
  }

  function renderComparison() {
    tabs.forEach((tab, index) => {
      tab.setAttribute('aria-pressed', String(index === sheet));
      tab.hidden = index === 2 && saved.every(item=>item.partner);
      tab.textContent = '0'+(index+1);
    });
    list.replaceChildren();
    for (const [index, item] of saved.entries()) {
      const column = document.createElement('div');
      column.innerHTML = `
        <button type="button" class="f37-restore">
          <canvas width="600" height="840" aria-hidden="true"></canvas>
          <span></span><strong>Use this ${Frame37.arrow('out')}</strong>
        </button>
        <button type="button" class="f37-link">Remove</button>`;
      const canvas = column.querySelector('canvas');
      const use = column.querySelector('.f37-restore');
      use.disabled = true;
      const indexToPaint = item.partner && sheet===2 ? 1 : sheet;
      Promise.all([item.photo,item.partner].map(Frame37.preparePhoto)).then(() => {
        if (!column.isConnected) return;
        const poster = Frame37.art(item, indexToPaint);
        Frame37.paint(canvas.getContext('2d'), poster, canvas.width / 1000);
        use.disabled = false;
      }).catch(() => {
        column.querySelector('strong').textContent = 'Image unavailable';
      });
      const label = String(item.take).padStart(2, '0') + ' · ' + names[item.palette] + ' · ' + Frame37Files.namesFor(item)[indexToPaint];
      column.querySelector('span').textContent = label;
      use.setAttribute('aria-label', 'Use variation ' + label);
      use.addEventListener('click', () => {
        modal.close();
        restore(item, indexToPaint);
      });
      const remove = column.querySelector('.f37-link');
      remove.setAttribute('aria-label', 'Remove variation ' + label);
      remove.addEventListener('click', () => {
        saved.splice(index, 1);
        store();
        if (!saved.length) {
          modal.close();
          return;
        }
        renderComparison();
        const next = list.children[Math.min(index, saved.length - 1)];
        next.querySelector('.f37-link').focus();
      });
      list.append(column);
    }
    document.getElementById('storage-help').textContent = temporary
      ? 'These prints are available while this page is open.'
      : 'Up to three variations on this device. Notes belong only to the current gallery.';
  }

  function open() {
    sheet = Math.min(current().selected,saved.every(item=>item.partner)?1:2);
    renderComparison();
    modal.showModal();
  }

  tabs.forEach((tab, index) => tab.addEventListener('click', () => {
    sheet = index;
    renderComparison();
  }));
  compare.addEventListener('click', open);
  fromDrawing.addEventListener('click', open);
  keep.addEventListener('click', () => {
    const index = savedIndex();
    if (index >= 0) {
      saved.splice(index, 1);
    } else if (saved.length >= 3) {
      status.textContent = 'Three variations saved. Remove one in Compare to make space.';
      return;
    } else {
      const { take, palette, lines, photo, partner, story } = current().recipe;
      saved.push({ take, palette, lines, photo, partner, story });
    }
    store();
  });
  window.addEventListener('storage', event => {
    if (temporary || (event.key !== key && event.key !== null)) return;
    saved = read();
    update();
    if (modal.open && saved.length) renderComparison();
    else if (modal.open) modal.close();
  });
  return update;
}
