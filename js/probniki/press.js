// A 250-unit registration grid matches the approved portraits. Only the
// small moving parts live in the overlay. The downloadable portraits stay intact.
function makeHead(button) {
  const cream='#fcedd7', navy='#12254c', blue='#0039ee', red='#ef4628';
  const fittings={
    probot:[[[78,149,29,22],[168,149,29,22]],[124.5,20,15]],
    signal:[[[76,150,15.6,6.6],[172,150,15.6,6.6]],[125,35,7,blue]],
    arc:[[[78,150,27,13.4],[170,150,27,13.4]],[125,24,14]],
    tide:[[[71,148,31,15.6],[163,148,31,15.6]],[161,43,9,blue]],
    beacon:[[[80,161,29,17.6],[168,161,29,17.6]],[126,20,6]],
    phase:[[[83,152,37,24.8],[176,152,24.2,16.9]],[122,22,10,navy]],
    flux:[[[72,144,31,13.7],[176,144,31,13.7]],[75,20,8,blue],[174,20,8,blue]],
    halo:[[[80,142,32,23],[169,142,32,23]],[125,21,6]],
    prism:[[[78,148,23.1,9.7],[172,148,23.1,9.7]],[125,34,6,navy]],
    bloom:[[[82,141,28.5,16],[167,141,28.5,16]],[125,25,7]],
    sonar:[[],[236,78,3.8]],
    kepler:[[[124,107,30,12.7]],[214,58,4.7,blue]],
    twin:[[[75.5,116,24.7,9],[172,45,25.9,8.7]],[172,225,4.2]],
    pleat:[[],[153,36,3.5]],
    pulse:[[],[52,55,4]],
    fold:[[[70,142,10.6,3.7],[176,125,10.2,3.6]],[124,202,5]],
    reed:[[],[125,111,5]],
    scope:[[[198,137,37.5,18.3,blue]],[67,33,5]],
    bell:[[[113,90,12.1,4.3],[139,90,12.1,4.3]],[61,92,5],[191,92,5]],
    gyro:[[],[77,28,4]]
  };
  const doc='http://www.w3.org/2000/svg';
  function svg(tag, attributes, parent) {
    const node=document.createElementNS(doc,tag);
    for(const [k,v] of Object.entries(attributes))node.setAttribute(k,v);
    parent.append(node);return node;
  }
  const face=svg('svg',{viewBox:'0 0 250 250','aria-hidden':'true',class:'parts'},button);
  let pupils=[],lights=[];
  function mount(key) {
    face.replaceChildren();
    const [eyes,...lamps]=fittings[key];
    pupils=eyes.map(([x,y,r,p,fill=navy])=>{
      const group=svg('g',{transform:'translate('+x+' '+y+')'},face);
      svg('circle',{r,fill:cream},group);
      const pupil=svg('circle',{r:p,fill},group);
      const lid=svg('path',{d:'M-'+(p*.86)+' 0H'+(p*.86),stroke:fill,'stroke-width':Math.max(1.7,.16*p),'stroke-linecap':'round',opacity:0},group);
      return {pupil,lid,range:(r-p)*.86};
    });
    lights=lamps.map(([cx,cy,r,fill=red])=>svg('circle',{cx,cy,r,fill,style:'filter:drop-shadow(0 0 9px '+fill+')'},face));
  }
  function follow(x,y,time){
    const blink=(time+1.15)%4.65<.122;
    const dx=Math.tanh(x*2),dy=Math.tanh(y*2);
    for(const {pupil,lid,range} of pupils){
      pupil.setAttribute('cx',range*dx*.76);pupil.setAttribute('cy',range*dy*.60);
      pupil.setAttribute('opacity',blink?0:1);lid.setAttribute('opacity',blink?1:0);
    }
    for(const light of lights)light.setAttribute('opacity',.51-.48*Math.cos(time*3.9));
  }
  return {mount,follow};
}
// The home canvas, previews, SVG and PNG all read the same vector paths.
function createPress({ standalone = false } = {}) {
  const $ = id=>document.getElementById(id);
  const hero=$('hero'), cv=$('trace-canvas'), gallery=$('probniki');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const works=new Map();
  const [W,H]=PenScores.paper;
  const thumb=$('specimen'), led=$('probot'), pen=$('pen');
  const transport=$('play'),rule=$('press').querySelector('.press-rule div');
  const second=$('second-pen'),axisX=$('crosshair-v'),axisY=$('crosshair-h'),coords=$('readout');
  const head=makeHead(led);
  const pointer={x:0,y:0,dx:0,dy:0,power:0,target:0};
  let S,trace,active,box,observer,visible=true,flushing=false,preview,mode,toastTimer;
  const palette=()=>PenScores.colors[document.documentElement.dataset.theme==='dark'?'dark':'light'];
  const background=()=>getComputedStyle(hero).backgroundColor;
  const clamp=x=>Math.max(0,Math.min(x,1));
  function compose(robot) {
    const seed=Math.floor(Math.random()*4294967296);
    const piece=PenScores.score(robot.slug,seed);
    pace(piece);
    piece.name=robot.name;
    piece.progress=0;
    piece.playing=!media.matches;
    piece.replay=false;
    works.set(robot.slug,piece);
    return piece;
  }
  function specimen(robot) {
    preview=works.get(robot.slug)||compose(robot);
    $('voice').textContent=preview.voice;
    proof();
  }
  function proof() {
    if(!preview)return;
    const ctx=thumb.getContext('2d');
    const scale=matchMedia('(max-width:760px)').matches ? .10 : .24;
    thumb.width=Math.round(W*scale);
    thumb.height=Math.round(H*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,W,H);
    draw(ctx,preview,palette(),preview!==active);
  }
  // An individual pen lays down permanent marks. Only points that have
  // not yet been drawn can be deflected by the visitor.
  function deflect(piece,p,from,to){
    const {x,y,power}=pointer;
    if(power<.001 || piece.replay)return;
    const xy=p.xy;
    for(let k=from*2;k<=to*2;k+=2){
      const dx=xy[k]-x,dy=xy[k+1]-y,d=dx*dx+dy*dy;
      if(piece.key==='probot'){
        const f=.48*Math.exp(-d/51000)*power;
        xy[k]+=dx*f; xy[k+1]+=dy*f;
      } else if(piece.key==='scope'){
        const f=.71*Math.exp(-d/43200)*power;
        xy[k]+=dy*f;xy[k+1]-=dx*f;
      } else if(piece.key==='pulse'){
        xy[k+1]+=Math.sin(dx*.041)*Math.exp(-dx*dx/47100)*58*power;
      }
    }
  }
  // Measure each pass on the same paper as the export. Constant parameter
  // steps used to rush through long loops and creep at the turning points.
  function pace(piece){
    const lengths = new Float64Array(piece.beats);
    for(const p of piece.paths){
      const xy=p.xy, distance=new Float64Array(xy.length/2);
      for(let j=1;j<distance.length;j++) {
        const k=2*j;
        distance[j]=distance[j-1]+Math.hypot(xy[k]-xy[k-2],xy[k+1]-xy[k-1]);
      }
      p.distance=distance;
      p.marked=-1;
      lengths[p.beat]=Math.max(lengths[p.beat],distance[distance.length-1]/(1-p.offset));
    }
    const floor=piece.seconds*2.6/piece.beats;
    const schedule=new Float64Array(piece.beats+1);
    for(let i=0;i<lengths.length;i++)schedule[i+1]=schedule[i]+Math.max(floor,lengths[i]/430);
    piece.schedule=schedule;
    piece.seconds=schedule[piece.beats];
  }
  function advance(piece,progress){
    const time=piece.seconds*progress;
    for(const p of piece.paths){
      const lo=piece.schedule[p.beat], hi=piece.schedule[p.beat+1];
      let t=clamp(((time-lo)/(hi-lo)-p.offset)/(1-p.offset));
      const last=p.distance.length-1;
      if(t<=0||t>=1){
        const end=t<=0?-1:last;
        if(end===p.end)continue;
        if(end>=0 && piece===active) deflect(piece,p,p.marked+1,end);
        p.marked=end;p.end=end;p.tail=null;p.path=null;
        continue;
      }
      if(piece.key==='pulse')t+=.023*Math.sin(6*Math.PI*t);
      else if(piece.key==='reed'||piece.key==='bell')t=.55*t+.45*(1-Math.cos(t*Math.PI))*.5;
      else t-=.021*Math.sin(2*Math.PI*t);
      const target=t*p.distance[last];
      let i=Math.max(0,p.end);
      if(p.distance[i]>target)i=0;
      while(i<last-1 && p.distance[i+1]<=target)i++;
      if(i+1>p.marked && piece===active)deflect(piece,p,p.marked+1,i+1);
      const fraction=clamp((target-p.distance[i])/(p.distance[i+1]-p.distance[i]||1));
      const x=p.xy[2*i],y=p.xy[2*i+1];
      p.tail=[x+(p.xy[2*i+2]-x)*fraction,y+(p.xy[2*i+3]-y)*fraction];
      p.marked=i+1;p.end=i;p.path=null;
    }
    piece.progress=progress;
    if(progress>=1)piece.playing=false;
  }
  function draw(ctx,piece,pens,full=false){
    ctx.lineJoin='round';ctx.lineCap='round';
    for(const p of piece.paths){
      const end=full?p.xy.length/2-1:p.end;
      if(end<0)continue;
      let path=full?null:p.path;
      if(!path){
        path=new Path2D();
        path.moveTo(p.xy[0],p.xy[1]);
        for(let i=1;i<=end;i++)path.lineTo(p.xy[2*i],p.xy[2*i+1]);
        if(!full && p.tail)path.lineTo(...p.tail);
        if(!full)p.path=path;
      }
      ctx.strokeStyle=pens[p.ink];
      ctx.lineWidth=p.width*(ctx.canvas===thumb ? (full?1.65:Math.max(2.4,4.3-3*piece.progress)) : 1);
      ctx.stroke(path);
    }
  }
  function measure(){
    const w=S.w,h=S.h,small=w<=760,low=h<520 && w>550;
    if(standalone){
      const scale=Math.min(w/W,h/H);
      box={scale,x:(w-W*scale)/2,y:(h-H*scale)/2};
      return;
    }
    const title=hero.querySelector('.hero-title');
    const free=title.offsetTop;
    const top=small?12:65;
    let bottom=h-77;
    let cx=w*.5,available=w-28;
    if(small && !low)bottom=free-8;
    else if(w/h>1.17 || low){
      const left=Math.max(title.offsetLeft+title.offsetWidth-50,w*.17);
      available=w-left-10;
      cx=left+available*.5;
      if(low)bottom=h-80;
    }else bottom=Math.min(free,bottom);
    const height=Math.max(95,bottom-top);
    const scale=Math.min(available/W,height/H);
    box={scale,x:cx-W*scale/2,y:top+(height-H*scale)/2};
  }
  function position(p){
    return [box.x+box.scale*p.tail[0],box.y+box.scale*p.tail[1]];
  }
  function updatePens(){
    const end=active.progress>=1;
    const nibs=active.paths.filter(p=>p.tail);
    const first=nibs.find(p=>p.tip===0);
    pen.hidden=axisX.hidden=axisY.hidden=coords.hidden=end || !first;
    const other=nibs.find(p=>p.tip===1);
    second.hidden=end||!other;
    if(end||!first){led.style.removeProperty('--lamp');return;}
    const [x,y]=position(first);
    pen.style.transform='translate('+x+'px,'+y+'px)';
    if(other){
      const [x2,y2]=position(other);
      second.style.transform='translate('+x2+'px,'+y2+'px)';
    }
    axisX.style.transform='translateX('+x+'px)';
    axisY.style.transform='translateY('+y+'px)';
    const rx=x>S.w-168?x-152:x+13;
    coords.style.transform='translate('+rx+'px,'+(y+12)+'px)';
    const fmt=n=>String(Math.round(n)).padStart(4,'0');
    coords.textContent='X '+fmt(x)+'  Y '+fmt(y);
    if(!media.matches && active.playing){
      led.style.setProperty('--lamp',.25+.7*Math.pow(Math.sin(Math.PI*active.progress*active.beats),2));
      const time=active.progress*active.seconds;
      if(standalone)head.follow(x/S.w,y/S.h,time);
      else head.follow((x-S.w+60)/S.w,(y-S.h+56)/S.h,time);
    }
  }
  function sync(){
    const done=active.progress===1;
    const current=done?'Replay':active.playing?'Pause':'Play';
    led.classList.toggle('drawing',active.playing&&!media.matches);
    if(mode===current)return;
    mode=current;
    const icons={
      Pause:'M5 2v14M13 2v14',
      Play:'M4 2l11 7-11 7z',
      Replay:'M3 9a6 6 0 1 1 1 4M3 3v6h6'
    };
    transport.querySelector('svg').innerHTML='<path d="'+icons[current]+'"/>';
    transport.querySelector('span').textContent=current;
    $('press').dataset.state=current;
    if(!active.playing)led.style.removeProperty('--lamp');
  }
  function paint(){
    if(!active||!box)return;
    const {ctx}=S;
    ctx.clearRect(0,0,S.w,S.h);
    ctx.save();ctx.translate(box.x,box.y);ctx.scale(box.scale,box.scale);
    draw(ctx,active,palette());
    ctx.restore();
    rule.style.transform='scaleX('+active.progress+')';
    const percent=(active.progress===1?100:Math.floor(active.progress*100))+'%';
    if($('progress-label').textContent!==percent)$('progress-label').textContent=percent;
    updatePens();sync();
  }
  // Use the site's own trace in classic mode, on the same canvas and clock.
  function installTrace(){
    if(!S)return;
    if(trace)trace.cleanup();
    trace=Apparatus.buildTrace(S,{host:hero,onMove(x,y){
      pen.style.transform='translate('+x+'px,'+y+'px)';
      axisX.style.transform='translateX('+x+'px)';
      axisY.style.transform='translateY('+y+'px)';
      const left=x>S.w-170?x-160:x+14, top=y>S.h-60?y-34:y+12;
      coords.style.transform='translate('+left+'px,'+top+'px)';
      coords.textContent='X '+String(Math.round(x)).padStart(4,'0')+'  Y '+String(Math.round(y)).padStart(4,'0');
    }});
    const frames=media.matches?420:1;
    for(let i=0;i<frames;i++)trace.tick(1/60,1);
  }
  function classic(){
    active=null;
    second.hidden=true;
    pen.hidden=axisX.hidden=axisY.hidden=coords.hidden=false;
    led.classList.remove('drawing');
    led.style.removeProperty('--lamp');
    cv.removeAttribute('role');cv.removeAttribute('aria-label');
    hero.classList.add('classic');
    if(S)S.fit();
  }
  function returnToPaper(){
    if(standalone)return;
    gallery.close();
    window.scrollTo({top:0,behavior:'instant'});
  }
  function show(robot,index,fresh=false){
    if(trace){trace.cleanup();trace=null;}
    hero.classList.remove('classic');
    const piece=(!fresh&&works.get(robot.slug))||compose(robot);
    piece.index=index;
    if(active!==piece) {
      pointer.target=pointer.power=0;
      active=piece;
      head.mount(piece.key);
      if(!piece.progress)advance(piece,media.matches?1:(fresh ? .038 : .17));
    }
    if(standalone)$('voice').textContent=piece.voice;
    cv.setAttribute('role','img');
    cv.setAttribute('aria-label',piece.name+' drawing. '+piece.voice);
    $('press-status').textContent='';
    if(S){measure();paint();}
  }
  function move(e){
    if(!box||!active||!active.playing||gallery.open||e.target.closest('button,#press'))return;
    const rect=cv.getBoundingClientRect();
    const x=(e.clientX-rect.left-box.x)/box.scale;
    const y=(e.clientY-rect.top-box.y)/box.scale;
    if(x<0||x>W||y<0||y>H){pointer.target=0;return;}
    if(pointer.power<.01){pointer.x=x;pointer.y=y;}
    pointer.dx=x;pointer.dy=y;pointer.target=1;
  }
  hero.addEventListener('pointermove',move,{passive:true});
  hero.addEventListener('pointerdown',move,{passive:true});
  for(const event of ['pointerleave','pointercancel','pointerup'])hero.addEventListener(event,()=>{pointer.target=0;});
  $('play').onclick=()=>{
    if(active.progress===1){
      active.replay=true;
      advance(active,.006);
    }
    active.playing=!active.playing;
    paint();
    returnToPaper();
  };
  $('new').onclick=()=>{
    const index=active.index;
    show({name:active.name,slug:active.key},index,true);
    returnToPaper();
  };
  media.addEventListener('change',()=>{
    if(trace)S.fit();
    if(media.matches)for(const p of works.values()){
      if(p.playing){p.playing=false;advance(p,1);}
    }
    paint();
  });
  const canvasObserver=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;});
  canvasObserver.observe(hero);
  Apparatus.mount(cv,state=>{
    S=state;
    S.onFit=()=>{if(hero.classList.contains('classic'))installTrace();else {measure();paint();}proof();};
    S.onFit();
    observer=new ResizeObserver(()=>{
      if(S.w!==cv.clientWidth||S.h!==cv.clientHeight)S.fit();
      else {measure();paint();}
    });
    observer.observe(cv);
    if(!standalone)observer.observe(hero.querySelector('.hero-title'));
    return {
      tick(dt,norm){
        if(!visible||document.hidden||gallery.open||document.documentElement.classList.contains('index-open'))return;
        if(trace){if(!media.matches)trace.tick(dt,norm);return;}
        if(!active?.playing)return;
        const k=1-Math.exp(-dt*9);
        pointer.power+=(pointer.target-pointer.power)*k;
        pointer.x+=(pointer.dx-pointer.x)*k;pointer.y+=(pointer.dy-pointer.y)*k;
        advance(active,Math.min(1,active.progress+dt/active.seconds));
        paint();
      },
      cleanup(){if(trace)trace.cleanup();observer.disconnect();canvasObserver.disconnect();}
    };
  });
  function vector(piece,pens,paper){
    const body=['<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="2400" viewBox="0 0 1200 960">','<title>'+piece.name+' · PROBNAYA / '+piece.seed+'</title>',
      '<rect width="1200" height="960" fill="'+paper+'"/>','<g fill="none" stroke-linecap="round" stroke-linejoin="round">'];
    for(const {xy,end,tail,ink,width} of piece.paths){
      if(end<0)continue;
      let line='';
      for(let j=0;j<=end;j++)line+=(j?' L':'M')+xy[2*j].toFixed(3)+' '+xy[2*j+1].toFixed(3);
      if(tail)line+=' L'+tail[0].toFixed(3)+' '+tail[1].toFixed(3);
      body.push('<path d="'+line+'" stroke="'+pens[ink]+'" stroke-width="'+width+'"/>');
    }
    return body.concat('</g>','</svg>').join('\n');
  }
  function feedback(label){
    const toast=$('press-status');
    clearTimeout(toastTimer);
    toast.textContent=label;
    toastTimer=setTimeout(()=>{toast.textContent='';},2500);
  }
  function save(blob,name){
    if(!blob){feedback('Could not export. Try SVG.');return;}
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=name;
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),45000);
  }
  function snapshot(format){
    const piece=active,pens=palette(),paper=background();
    const name=piece.key+'-'+piece.seed.toString(36)+'-'+Math.round(piece.progress*10000)+'.'+format;
    if(format==='svg'){
      save(new Blob([vector(piece,pens,paper)],{type:'image/svg+xml;charset=utf-8'}),name);
    }else{
      if(flushing)return;
      flushing=true;
      const out=document.createElement('canvas');
      out.width=3000;out.height=2400;
      const ctx=out.getContext('2d');
      ctx.scale(2.5,2.5);ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);
      draw(ctx,piece,pens);
      out.toBlob(blob=>{flushing=false;save(blob,name);},'image/png');
    }
    if(piece.playing){piece.playing=false;paint();feedback('Drawing paused for export');}
  }
  $('save-svg').onclick=()=>snapshot('svg');
  $('save-png').onclick=()=>snapshot('png');
  return {show,specimen,classic};
}
