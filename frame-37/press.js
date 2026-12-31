// All sheets share one clock. Print the first row immediately, then finish
// the edition with its labels on the 37th exposure.
function createFrame37Press(boards, strip, replay) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ticks = Array.from({ length: 37 }, () => strip.appendChild(document.createElement('i')));
  const surfaces = boards.map(button => {
    const canvas = button.querySelector('canvas');
    return { ctx: canvas.getContext('2d'), scale: canvas.width / 1000 };
  });
  let series;
  let frameId = null;
  let started;
  let pass = 0;

  // At thumbnail size, prefilter the fine grid in half-size steps.
  // Some mobile compositors sample just one impression out of every row.
  function proof(ctx) {
    const canvas = ctx.canvas;
    const target = Math.max(1, (canvas.clientWidth || canvas.width) * devicePixelRatio);
    if (canvas.width < target * 1.65) return;
    let src = canvas;
    while (src.width >= target * 1.65) {
      const copy = document.createElement('canvas');
      copy.width = Math.round(src.width / 2);
      copy.height = Math.round(src.height / 2);
      copy.getContext('2d').drawImage(src,0,0,copy.width,copy.height);
      src = copy;
    }
    ctx.drawImage(src,0,0,canvas.width,canvas.height);
  }

  function advance(to) {
    if (to <= pass) return;
    surfaces.slice(0,series.length).forEach(({ ctx, scale }, index) => {
      const data = series[index];
      if (pass < 36) Frame37.printPasses(ctx, data, scale, pass, Math.min(36, to));
      if (to === 37) {
        proof(ctx);
        Frame37.finish(ctx, data, scale);
      }
    });
    for (; pass < to; pass++) ticks[pass].classList.add('exposed');
  }

  function finish() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    advance(37);
    replay.textContent = 'Replay';
  }

  function step(now) {
    if (started === null) started = now;
    const elapsed = now - started;
    if (elapsed >= 1720 || reduced.matches) {
      finish();
      return;
    }
    advance(Math.min(36, 1 + Math.floor(Math.max(0, elapsed - 200) / 38)));
    frameId = requestAnimationFrame(step);
  }

  function play() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    started = null;
    pass = 0;
    for (const tick of ticks) tick.classList.remove('exposed');
    surfaces.slice(0,series.length).forEach(({ ctx, scale }, index) => Frame37.paper(ctx, series[index], scale));
    advance(1);
    replay.textContent = 'Finish';
    frameId = requestAnimationFrame(step);
  }

  function show(posters, animate) {
    series = posters;
    strip.style.setProperty('--frame-ink', series[0].ac);
    if (animate && !reduced.matches) {
      play();
      return;
    }
    pass = 0;
    surfaces.slice(0,series.length).forEach(({ ctx, scale }, index) => Frame37.paper(ctx, series[index], scale));
    finish();
  }

  replay.addEventListener('click', () => frameId === null ? play() : finish());
  reduced.addEventListener('change', () => {
    if (reduced.matches) finish();
  });
  return { show, finish };
}
