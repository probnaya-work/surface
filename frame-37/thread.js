// The close-up samples the actual print coordinates on both sides of the
// trim. The slider follows the centreline even as a variation changes it.
function bindFrame37Thread(button, panel, getPair) {
  const canvas = panel.querySelector('canvas');
  const g = canvas.getContext('2d');
  const slider = panel.querySelector('input');
  let frame = 0;
  let drag = null;

  function draw() {
    frame = 0;
    const pair = getPair();
    if (panel.hidden || !pair[0]?.pair) return;
    const {width, height} = canvas;
    const x = Number(slider.value), y = pair[0].threadY(x);
    // Rotate the magnifier to the tangent. The same stamps that meet on
    // the paper now read upright, with the two subjects facing each other.
    const slope = (pair[0].threadY(x+1)-pair[0].threadY(x-1))/2;
    const theta = Math.atan(slope), scale = 18;
    const c = Math.cos(theta), s = Math.sin(theta);
    g.setTransform(1,0,0,1,0,0);
    g.fillStyle = pair[0].bg;
    g.fillRect(0,0,width,height);
    const poster = pair[x<1000 ? 0 : 1];
    // Both halves include 48 units of the adjacent shared thread.
    const localX = x<1000 ? x : x-1000;
    for (const [px,py,a,w,h,accent,k] of poster.stamps) {
      if (!accent || Math.abs(px-localX)>45 || Math.abs(py-y)>45) continue;
      const dx = (px-localX)*scale, dy = (py-y)*scale;
      const cos = Math.cos(a-theta), sin = Math.sin(a-theta);
      g.setTransform(w*scale*cos,w*scale*sin,-h*scale*sin,h*scale*cos,
        width/2 + c*dx + s*dy, height/2 - s*dx + c*dy);
      Frame37.paintShape(g,poster.glyphs[k],poster.ac);
    }
    g.resetTransform();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function show(open) {
    panel.hidden = !open;
    button.textContent = open ? 'Close detail' : 'Follow the thread';
    button.setAttribute('aria-expanded', String(open));
    if (open) {
      panel.style.setProperty('--thread-ink', getPair()[0].ac);
      slider.value = 1000;
      draw();
    }
  }
  slider.addEventListener('input',schedule);
  button.addEventListener('click',()=>show(panel.hidden));
  canvas.addEventListener('pointerdown',e=>{
    if (e.button !== 0 || drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id:e.pointerId, start:e.clientX, x:Number(slider.value) };
  });
  canvas.addEventListener('pointermove',e=>{
    if (drag?.id !== e.pointerId) return;
    slider.value = drag.x + (drag.start-e.clientX)*240/canvas.clientWidth;
    schedule();
  });
  canvas.addEventListener('lostpointercapture',()=>{ drag=null; });
  return () => show(false);
}
