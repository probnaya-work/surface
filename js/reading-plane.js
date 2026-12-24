(() => {
  const section = document.querySelector('.moving-editorial');
  const view = section.querySelector('.moving-viewport');
  const strip = section.querySelector('.moving-strip');
  const original = strip.querySelector('.moving-cycle');
  const control = section.querySelector('.motion-control');
  const progress = section.querySelector('.moving-progress span');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const cards = [...original.querySelectorAll('.moving-sheet')];
  const reading = {
    topic: document.querySelector('#reading-topic'),
    date: document.querySelector('#reading-date'),
    title: document.querySelector('#reading-title'),
    deck: document.querySelector('#reading-deck'),
    link: document.querySelector('#reading-link'),
    number: document.querySelector('#reading-number'),
  };
  let activeIndex = -1;
  cards.forEach((card, index) => { card.dataset.index = index; });

  function duplicateCycle() {
    const copy = original.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.removeAttribute('aria-label');
    copy.querySelectorAll('a').forEach(link => link.tabIndex = -1);
    return copy;
  }
  strip.prepend(duplicateCycle());
  strip.append(duplicateCycle());
  const allSheets = [...strip.querySelectorAll('.moving-sheet')];

  let cycle = 0;
  let position = 0;
  let previousFrame = 0;
  let animation = 0;
  let resumeTimer = 0;
  let settleTimer = 0;
  let visible = false;
  let hovered = false;
  let focused = false;
  let dragging = false;
  let manual = false;
  let paused = reducedMotion.matches;
  let suppressClick = false;
  let settling = false;
  let pointer = null;

  function updateProgress() {
    if (!cycle) return;
    const relative = ((view.scrollLeft - cycle) % cycle + cycle) % cycle;
    progress.style.transform = 'translateX(' + (relative / cycle * 426) + '%)';
    const scanX = view.scrollLeft + view.clientWidth * .31;
    const current = allSheets.find(card => {
      const left = card.offsetLeft - strip.offsetLeft;
      return scanX >= left && scanX < left + card.offsetWidth;
    });
    if (!current) return;
    const index = Number(current.dataset.index);
    if (activeIndex === index) return;
    activeIndex = index;
    const card = cards[index];
    const link = card.querySelector('a');
    reading.topic.textContent = card.querySelector('.moving-meta span').textContent;
    const date = card.querySelector('time');
    reading.date.dateTime = date.dateTime;
    reading.date.textContent = date.textContent;
    reading.title.textContent = card.querySelector('h3').textContent;
    reading.deck.textContent = card.querySelector('p').textContent;
    reading.link.href = link.href;
    reading.number.textContent = String(index + 1).padStart(2, '0');
  }

  function measure() {
    const old = cycle;
    cycle = original.offsetLeft - strip.firstElementChild.offsetLeft;
    if (!cycle) return;
    const relative = old ? ((view.scrollLeft - old) % old + old) % old / old : 0;
    position = cycle * (1 + relative);
    view.scrollLeft = position;
    updateProgress();
  }

  function normalize() {
    if (!cycle) return;
    if (view.scrollLeft < cycle || view.scrollLeft >= cycle * 2) {
      view.scrollLeft = cycle + ((view.scrollLeft - cycle) % cycle + cycle) % cycle;
    }
    position = view.scrollLeft;
  }

  function canMove() {
    return visible && !paused && !hovered && !focused && !dragging && !manual && !document.hidden && cycle > 0;
  }

  function stop() {
    cancelAnimationFrame(animation);
    animation = 0;
    previousFrame = 0;
  }

  function tick(now) {
    animation = 0;
    if (!canMove()) { previousFrame = 0; return; }
    const dt = previousFrame ? Math.min((now - previousFrame) / 1000, .05) : 0;
    previousFrame = now;
    const speed = view.clientWidth < 600 ? 27 : 43;
    position += speed * dt;
    if (position >= 2 * cycle) position -= cycle;
    view.scrollLeft = position;
    updateProgress();
    animation = requestAnimationFrame(tick);
  }

  function refresh() {
    if (!canMove()) { stop(); return; }
    if (!animation) {
      normalize();
      previousFrame = 0;
      animation = requestAnimationFrame(tick);
    }
  }

  function setPaused(value) {
    paused = value;
    control.dataset.paused = String(paused);
    control.setAttribute('aria-label', paused ? 'Resume automatic movement' : 'Pause automatic movement');
    control.querySelector('span').textContent = paused ? 'Play' : 'Pause';
    refresh();
  }

  function beginManual() {
    manual = true;
    settling = false;
    clearTimeout(resumeTimer);
    clearTimeout(settleTimer);
    refresh();
  }

  function resumeLater() {
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      manual = false;
      settling = false;
      normalize();
      refresh();
    }, 3500);
  }

  function nearestOffset() {
    const offsets = [...strip.querySelectorAll('.moving-sheet')].map(card => card.offsetLeft - strip.offsetLeft);
    return offsets.reduce((best, offset) => Math.abs(offset - view.scrollLeft) < Math.abs(best - view.scrollLeft) ? offset : best);
  }

  function settle() {
    if (!manual || dragging) return;
    const target = nearestOffset();
    settling = true;
    view.scrollTo({ left: target, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    resumeLater();
  }

  function postponeSettle() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 180);
  }

  control.addEventListener('click', () => setPaused(!paused));
  view.addEventListener('mouseenter', () => { hovered = matchMedia('(hover: hover)').matches; refresh(); });
  view.addEventListener('mouseleave', () => { hovered = false; refresh(); });
  const copyPanel = section.querySelector('.reading-copy');
  copyPanel.addEventListener('mouseenter', () => { hovered = matchMedia('(hover: hover)').matches; refresh(); });
  copyPanel.addEventListener('mouseleave', () => { hovered = false; refresh(); });
  section.addEventListener('focusin', event => { focused = view.contains(event.target) || Boolean(event.target.closest('.reading-copy')); refresh(); });
  section.addEventListener('focusout', event => { focused = Boolean(event.relatedTarget && (view.contains(event.relatedTarget) || event.relatedTarget.closest('.reading-copy'))); refresh(); });
  view.addEventListener('wheel', event => {
    if (Math.abs(event.deltaX) || event.shiftKey) { beginManual(); postponeSettle(); }
  }, { passive: true });

  view.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    beginManual();
    dragging = true;
    suppressClick = false;
    pointer = { id: event.pointerId, x: event.clientX, start: view.scrollLeft, mouse: event.pointerType === 'mouse', moved: false };
  });

  view.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId || !pointer.mouse) return;
    const delta = event.clientX - pointer.x;
    if (!pointer.moved && Math.abs(delta) > 6) {
      pointer.moved = true;
      view.setPointerCapture(event.pointerId);
      view.classList.add('is-dragging');
    }
    if (pointer.moved) view.scrollLeft = pointer.start - delta;
  });

  function endPointer(event) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const moved = pointer.moved || Math.abs(view.scrollLeft - pointer.start) > 6;
    suppressClick = pointer.mouse && pointer.moved;
    dragging = false;
    pointer = null;
    view.classList.remove('is-dragging');
    if (moved) postponeSettle();
    else resumeLater();
    setTimeout(() => { suppressClick = false; }, 0);
  }
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  view.addEventListener('click', event => {
    if (suppressClick) { event.preventDefault(); event.stopPropagation(); }
  }, true);

  view.addEventListener('scroll', () => {
    updateProgress();
    if (manual && !dragging && !settling) postponeSettle();
  }, { passive: true });

  view.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    beginManual();
    normalize();
    const cardStep = cards[1].offsetLeft - cards[0].offsetLeft;
    view.scrollTo({ left: nearestOffset() + (event.key === 'ArrowRight' ? cardStep : -cardStep), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    postponeSettle();
  });

  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    refresh();
  }, { threshold: .12 });
  observer.observe(view);
  new ResizeObserver(measure).observe(view);
  document.addEventListener('visibilitychange', refresh);
  reducedMotion.addEventListener('change', event => setPaused(event.matches));
  measure();
  setPaused(paused);
})();
