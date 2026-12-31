const Frame37Files = (() => {
  const sheets = ['Trace', 'Crossing', 'Return'];
  const namesFor = recipe => recipe.partner ? ['Left','Right'] : recipe.story ? sheets : ['Sweep','Turn','Orbit'];
  const sheetNumber = index => String(index + 1).padStart(2, '0');

  async function png(width, height, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    try {
      paint(canvas.getContext('2d'));
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG encoding failed');
      return blob;
    } finally {
      canvas.width = canvas.height = 0;
    }
  }

  function posterPng(poster) {
    return png(2000, 2800, ctx => Frame37.paint(ctx, poster, 2));
  }

  function overview(posters) {
    const width = 900, height = 1260, gap = posters.length === 2 ? 0 : 40;
    return png(posters.length * width + (posters.length-1)*gap + 80, height + 80, ctx => {
      ctx.fillStyle = '#DCDAD4';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      posters.forEach((poster, index) => {
        const x = 40 + index * (width + gap);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, 40, width, height);
        ctx.clip();
        Frame37.paint(ctx, poster, 0.9, x, 40);
        ctx.restore();
      });
    });
  }

  // This function also runs as ordinary inline JavaScript in the downloaded gallery.
  async function openEdition(recipe, note) {
    await Promise.all([recipe.photo,recipe.partner].map(Frame37.preparePhoto));
    const join = document.querySelector('#join');
    const posters = [];
    const detail = document.querySelector('#thread');
    const closeThread = join ? bindFrame37Thread(detail,document.querySelector('#thread-panel'),()=>posters) : null;
    if (join) join.addEventListener('click', () => {
      const apart = document.querySelector('main').classList.toggle('apart');
      closeThread();
      detail.hidden = apart;
      join.textContent = apart ? 'Join prints' : 'Separate';
      join.setAttribute('aria-pressed',String(!apart));
    });
    const prints = document.querySelectorAll('figure');
    const sheets = [...document.querySelectorAll('figure .sheet')];
    const current = () => sheets.find(button => button.clientWidth);
    const reset = bindFrame37Loupe(sheets,button => posters[sheets.indexOf(button)],current);
    document.getElementById('open37').addEventListener('click', () => {
      reset();
      const index = sheets.indexOf(current());
      revealFrame37(posters[index], note, join ? posters[1-index] : null);
    });
    prints.forEach((figure, index) => {
      const poster = Frame37.art(recipe, index);
      posters.push(poster);
      const button = figure.querySelector('.sheet');
      const canvas = button.querySelector('canvas');
      Frame37.paint(canvas.getContext('2d'), poster, canvas.width / 1000);
      const view = figure.querySelector('figcaption button');
      function toggle() {
        reset();
        const enlarged = figure.classList.toggle('enlarged');
        prints.forEach(other => { other.hidden = enlarged && other !== figure; });
        if (join) {
          closeThread();
          detail.hidden = enlarged || document.querySelector('main').classList.contains('apart');
          join.hidden = enlarged;
        }
        view.setAttribute('aria-expanded', String(enlarged));
        (enlarged ? button : view).focus({ preventScroll: true });
        figure.scrollIntoView({ block: 'nearest' });
      }
      view.addEventListener('click', toggle);
      figure.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !event.defaultPrevented && figure.classList.contains('enlarged')) toggle();
      });
    });
  }

  function gallery(recipe, serial, note = '') {
    const pair = Boolean(recipe.partner);
    const cards = namesFor(recipe).map((name, index) => `<figure>
      <div class="print">
        <button class="sheet" type="button" aria-label="Inspect ${name}">
          <canvas width="1000" height="1400"></canvas>
        </button>
      </div>
      <figcaption><button type="button" aria-expanded="false">
        <span>${sheetNumber(index)} · ${name}</span><span class="expand" aria-hidden="true">${Frame37.arrow('out')}</span><span class="back">${Frame37.arrow('left')} ${pair?'Both':'All three'}</span>
      </button></figcaption>
    </figure>`).join('\n');
    const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Frame 37 · ${serial} — PROBNAYA</title>
<style>
*{box-sizing:border-box}body{max-width:1450px;margin:auto;padding:clamp(16px,3vw,48px);font:16px/1.45 Helvetica,Arial,sans-serif;background:#eae9e5;color:#16181c}
header,footer{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid;padding-bottom:12px}
h1{font-size:clamp(32px,5vw,64px);line-height:1;letter-spacing:-.05em;margin:0;font-weight:500}small,figcaption{font:12px/1.5 ui-monospace,monospace}
main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(14px,2vw,38px);padding-block:26px}figure{margin:0}figure.enlarged{grid-column:1/-1;width:min(100%,max(42%,55svh));margin:auto}
figcaption button{display:flex;align-items:center;justify-content:space-between;font:inherit;width:100%;min-height:44px;padding:0;border:0;background:transparent;color:inherit;cursor:zoom-in}
figcaption button:hover{color:#123aea}figcaption .back,.enlarged .expand{display:none}.enlarged .back{display:inline}.enlarged figcaption button{cursor:zoom-out}
.print{position:relative}.sheet{display:block;position:relative;padding:0;border:0;width:100%;background:transparent;cursor:zoom-in;touch-action:pinch-zoom;user-select:none;-webkit-touch-callout:none}
button:focus-visible{outline:2px solid #2233cc;outline-offset:4px}canvas{display:block;width:100%;height:auto}
.f37-lens,.f37-point{position:fixed;pointer-events:none;z-index:60;box-sizing:border-box;border-radius:50%;box-shadow:0 6px 24px #0003}
.f37-lens{display:block;height:auto;border:3px solid white;outline:1px solid #16181c40}
.f37-point{width:9px;height:9px;transform:translate(-50%,-50%);background:#fff;border:1px solid #16181c}
.f37-lens[hidden],.f37-point[hidden],#zoom[hidden]{display:none}
.f37-closeup{box-sizing:border-box;width:min(94vw,940px,122svh);max-width:94vw;max-height:96svh;background:var(--paper,#eae9e5);color:var(--ink,#16181c);padding:0 14px 14px;border:0}
.f37-closeup::backdrop{background:rgb(8 10 16 / 63%);backdrop-filter:blur(4px)}
.f37-closeup form{display:flex;justify-content:space-between;align-items:center;margin:0;font:11px/1.5 var(--mono,monospace);letter-spacing:.045em}
.f37-closeup form button{border:0;width:44px;height:44px;margin-right:-10px;background:transparent;color:inherit;font:24px/1 var(--sans,sans-serif);cursor:pointer}
.f37-closeup canvas{display:block;width:100%;height:auto}
.f37-reveal button.f37-next{font:13px var(--sans,sans-serif);text-decoration:underline;text-underline-offset:.2em;width:auto;padding-inline:8px;color:var(--blue,#123aea)}
#loupe{display:inline-flex;align-items:center;gap:5px;min-height:44px;padding:0;cursor:pointer;font:14px var(--sans,sans-serif);text-decoration:underline;text-underline-offset:.2em;border:none;background:none;color:var(--blue,#123aea)}
#loupe[aria-pressed=true]{color:inherit;text-decoration:none}
#zoom{width:clamp(74px,26vw,162px);height:34px;margin:0;accent-color:var(--blue,#123aea)}
.inspect{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.inspect #open37{border:0;cursor:pointer;background:none;font:14px Helvetica,Arial,sans-serif;color:#123aea;text-decoration:underline;text-underline-offset:.2em;min-height:44px;padding:0}
.inspect #zoom{flex:1;min-width:55px;max-width:155px}
.f37-reveal{background:#eae9e5;color:#16181c;border:0;padding:20px 24px;width:min(92vw,460px);max-height:90svh;overscroll-behavior:contain}
.f37-reveal::backdrop{background:rgb(8 10 16 / 62%)}
.f37-reveal form,.f37-reveal div{display:flex;align-items:center;justify-content:space-between;gap:12px;font:11px ui-monospace,monospace}
.f37-reveal form{padding-bottom:10px}.f37-reveal div{padding-top:18px}.f37-reveal h2{margin:0;font:inherit;letter-spacing:.08em}
.f37-reveal button{border:0;background:transparent;cursor:pointer;font-size:26px;width:44px;height:44px}
.f37-reveal p{white-space:pre-wrap;text-wrap:balance;overflow-wrap:anywhere;font:italic 24px/1.3 Georgia,serif;margin:20px 0 0}
[hidden]{display:none!important}main{padding-bottom:10px}footer{border:0;border-top:1px solid;padding-top:12px;font-size:14px}
@media(max-width:700px){main{gap:7px}figcaption{font-size:10px}}
main.pair{grid-template-columns:repeat(2,minmax(0,1fr));gap:0;max-width:1060px;margin:auto}main.pair.apart{gap:7%}.pair figcaption{padding:0 6px}
#join{font:inherit;text-decoration:underline;text-underline-offset:.2em;color:#123aea;cursor:pointer;background:none;padding:0;border:none;min-height:44px}
.f37-reveal button.f37-replay{font-size:22px}
@media(prefers-reduced-motion:no-preference){main{transition:gap .65s}}
.f37-series,main.pair{position:relative}
#thread{position:absolute;left:50%;bottom:0;transform:translateX(-50%);border:0;padding:0 6px;background:transparent;min-height:44px;cursor:pointer;font:14px Helvetica,Arial,sans-serif;color:var(--blue,#123aea);text-decoration:underline;text-underline-offset:.2em}
#thread-panel{max-width:680px;margin:6px auto 12px}
#thread-panel canvas{display:block;width:100%;height:auto;touch-action:pan-y;cursor:grab}
#thread-panel canvas:active{cursor:grabbing}
#thread-panel input{accent-color:var(--thread-ink);display:block;width:100%;height:34px;margin:0}
@media(max-width:480px){#thread{font-size:12px;min-height:40px}}

main.pair{padding-bottom:0}main.pair figure:not(.enlarged) .expand{display:none}main.pair figure:nth-child(2):not(.enlarged) figcaption button{justify-content:flex-end}
</style></head><body><header><h1>${pair?'Together':'Frame 37'}</h1>${pair?'<button id="join" aria-pressed="true">Separate</button>':''}<small>PROBNAYA · ${serial}</small></header>
<p>${pair?"Look along the shared thread to find both silhouettes.":"Follow one line through Trace, Crossing and Return."}</p>
<main class="${pair?'pair':''}">${cards}${pair?'<button id="thread" type="button" aria-controls="thread-panel" aria-expanded="false">Follow the thread</button>':''}</main>${pair?'<div id="thread-panel" hidden>          <canvas width="960" height="526" aria-label="Detail of the shared thread"></canvas>          <input type="range" min="430" max="1570" value="1000" aria-label="Position along the thread">        </div>':''}<div class="inspect"><button id="loupe" type="button" aria-pressed="false" aria-controls="zoom"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="6.6" cy="6.6" r="5.1"/><path d="M10.3 10.3l4.6 4.6"/></svg>Loupe</button>
          <input type="range" id="zoom" aria-label="Magnification" min="1" max="5" value="3" hidden>
          <button type="button" aria-haspopup="dialog" id="open37">Open frame 37 ${Frame37.arrow('out')}</button>
        </div><footer><span>Drag on a print to magnify it. Tap for a close-up or tap the title to enlarge the print.</span><small>50 × 70 cm</small></footer>`;
    // Keep user text out of HTML parsing, even if it contains a closing script tag.
    // Only the finished cutout is public unless the maker opts in to the reveal.
    const share = photo => photo && {
      mask: photo.mask, cut: photo.cut,
      ...(photo.src && photo.reveal ? {src:photo.src,reveal:true} : {})
    };
    const shared = { ...recipe, photo: share(recipe.photo), partner: share(recipe.partner) };
    const settings = JSON.stringify([shared, note]).replace(/</g, '\\u003c');
    const program = [createFrame37, bindFrame37Thread, revealFrame37, bindFrame37Loupe, openEdition]
      .map(fn => fn.toString()).join('\n');
    return new Blob([page, '<script>\n', program, '\nconst Frame37 = createFrame37();\nopenEdition(...', settings, ');\n</script></body></html>'], {type: 'text/html;charset=utf-8'});
  }

  // Store-only UTF-8 ZIP writer from the F37.1 edition.
  async function archive(files){
   const encoder=new TextEncoder()
   let chunks=[],index=[],offset=0,length=0
   const word=(n,l=2)=>Array.from({length:l},(_,i)=>(n>>>(8*i))&255),num=n=>word(n,4)
   let table=Array.from({length:256},(_,c)=>{for(let k=8;k;k--)c=c&1?0xedb88320^(c>>>1):c>>>1;return c})
   for(const [name,file] of files){
    let bytes=new Uint8Array(await file.arrayBuffer()),crc=-1
    for(let n of bytes)crc=(crc>>>8)^table[(crc^n)&255]
    let path=encoder.encode(name)
    let common=[20,0,0,8,0,0,0,0,33,0,...num(~crc),...num(bytes.length),...num(bytes.length),...word(path.length),0,0]
    let head=new Uint8Array([80,75,3,4,...common,...path])
    let hdr=new Uint8Array([80,75,1,2,20,0,...common,0,0,0,0,0,0,0,0,0,0,...num(offset),...path])
    chunks.push(head,bytes);index.push(hdr);offset+=head.length+bytes.length;length+=hdr.length
   }
   return new Blob([...chunks,...index,new Uint8Array([80,75,5,6,0,0,0,0,...word(files.length),...word(files.length),...num(length),...num(offset),0,0])],{type:'application/zip'})
  }

  async function fullSet(recipe, posters, onProgress, note = '') {
    const root = 'PROBNAYA-37-' + posters[0].serial;
    const entries = [
      [root + '/00 Printing Guide.pdf', frame37PrintingGuide(Boolean(recipe.partner))],
      [root + '/Frame 37.html', gallery(recipe, posters[0].serial, note)]
    ];
    onProgress('Preparing the set preview…');
    entries.push([root + '/Preview.png', await overview(posters)]);
    for (const [index, poster] of posters.entries()) {
      onProgress('Preparing print ' + (index + 1) + ' of ' + posters.length + '…');
      const name = root + '/Print PDFs/Frame-37-' + sheetNumber(index) + '-50x70cm.pdf';
      entries.push([name, await makePDF(poster)]);
    }
    return archive(entries);
  }

  return { sheets, namesFor, sheetNumber, posterPng, gallery, fullSet };
})();
