function createFrame37(){
const {sin,cos,atan2,hypot,PI}=Math,T=2*PI
const palettes=[
 ['#F7F3E9','#101115','#123AEA','#FE3519'],
 ['#F7F3E9','#101115','#101115','#FF3D1A'],
 ['#F6F1E6','#111217','#E52C14','#1838EE']
]
// Native emoji fonts can substitute a coloured tile for a text arrow on iOS.
function arrow(direction) {
 const paths={
  out:'M3 13 13 3M4 3h9v9',
  up:'M8 15V2M2.5 7.5 8 2l5.5 5.5',
  down:'M8 1v13M2.5 8.5 8 14l5.5-5.5',
  left:'M15 8H2M7.5 2.5 2 8l5.5 5.5',
  right:'M1 8h13M8.5 2.5 14 8l-5.5 5.5',
  swap:'M1 5h13l-3.5-3.5M15 11H2l3.5 3.5',
  replay:'M13.5 6A5.75 5.75 0 1 0 13 11M13.5 1.5V6H9'
 }
 return `<svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true" focusable="false" style="vertical-align:-.13em" fill="none" stroke="currentColor" stroke-width="1.45"><path d="${paths[direction]}"/></svg>`
}
function hash(s){
 let a=2166136261
 for(let c of s){a=Math.imul(a^c.codePointAt(0),16777619)}
 a=Math.imul(a^(a>>>16),0x7feb352d);a=Math.imul(a^(a>>>15),0x846ca68b)
 return (a^(a>>>16))>>>0
}
function rng(seed){
 return ()=>{seed=seed+0x6D2B79F5|0;let z=Math.imul(seed^seed>>>15,1|seed);z=z+Math.imul(z^z>>>7,61|z)^z;return (((z^z>>>14)>>>0)/2147483648)-1}
}
const bez=(A,B,C,D)=>t=>[0,1].map(i=>A[i]*(1-t)**3+3*B[i]*t*(1-t)**2+3*C[i]*(1-t)*t*t+D[i]*t**3)
// Trace the exposed edges once. All scales, including the PDF, share the same
// closed paths. Even-odd fill preserves holes in glasses, hands and lettering.
const photos = new WeakMap()
const maskWidth = 240, maskHeight = 160
function traceMask(mask, cut = 128, smooth = true) {
 const W = maskWidth, H = maskHeight, stride = W + 1
 const edges = new Map()
 function edge(a, b) {
  if (!edges.has(a)) edges.set(a, [])
  edges.get(a).push(b)
 }
 for (let y = 0, i = 0; y < H; y++) {
  for (let x = 0; x < W; x++, i++) {
   if (mask[i] < cut) continue
   const a = i + y, b = a + 1, d = a + stride, c = d + 1
   if (!y || mask[i-W] < cut) edge(a,b)
   if (x === W-1 || mask[i+1] < cut) edge(b,c)
   if (y === H-1 || mask[i+W] < cut) edge(c,d)
   if (!x || mask[i-1] < cut) edge(d,a)
  }
 }
 const loops = []
 let left = W, right = 0, top = H, bottom = 0
 for (const [start] of edges) {
  let prev = start, a = start, area = 0
  const loop = []
  do {
   const ends = edges.get(a), dx = a - prev
   // At a diagonal contact keep the filled pixels on the right.
   const turn = Math.abs(dx) === 1 ? dx * stride : -dx / stride
   const b = ends.splice(ends[1] === a + turn ? 1 : 0, 1)[0]
   if (!ends.length) edges.delete(a)
   const x = a % stride, y = Math.floor(a / stride)
   loop.push([x,y])
   area += x * Math.floor(b / stride) - y * (b % stride)
   prev = a
   a = b
  } while (a !== start)
  if (Math.abs(area) < 10) continue
  for (const [x,y] of loop) {
   left = Math.min(left,x); right = Math.max(right,x)
   top = Math.min(top,y); bottom = Math.max(bottom,y)
  }
  loops.push(loop)
 }
 if (!loops.length) return []
 const scale = .96 * Math.min(W / (right - left), H / (bottom - top))
 return loops.map(points => {
  const n = points.length
  for (let pass = 0; smooth && pass < 3; pass++) {
   points = points.map((p,i) => {
    const a = points[(i+n-1)%n], b = points[(i+1)%n]
    return [(a[0]+2*p[0]+b[0])/4, (a[1]+2*p[1]+b[1])/4]
   })
  }
  // Drop redundant samples on straight stretches, retaining corners.
  const path = []
  for (let i=0; i<n; i++) {
   const p = points[i], a = path.at(-1), b = points[(i+1)%n]
   if (a && i<n-1 && Math.abs((b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0])) < .14) continue
   path.push(p)
  }
  return path.map(([x,y]) => [(x-(left+right)/2)*scale/W, (y-(top+bottom)/2)*scale/H])
 })
}

function paintShape(ctx, paths, color) {
 ctx.fillStyle = color
 ctx.beginPath()
 for (const path of paths) {
  ctx.moveTo(...path[0])
  for (let i=1; i<path.length; i++) ctx.lineTo(...path[i])
  ctx.closePath()
 }
 ctx.fill('evenodd')
}

function pack(mask) {
 return btoa(String.fromCharCode(...mask))
}

// Compatibility for saved editions from the earlier frame-and-bar sample.
// Keep the original 16-unit registration grid until the mask is traced.
// Match the actual mask so an offline gallery and a saved print need no
// new flags, assets or special handling of personal images.
function plateMask(part) {
 const mask=new Uint8Array(maskWidth*maskHeight)
 function rect(x,y,w,h,ink=255) {
  for(let row=10*y; row<10*(y+h); row++){
   const start=row*maskWidth+40+x*10
   mask.fill(ink,start,start+w*10)
  }
 }
 if(part!=='bar'){
  rect(2,1,9,14)
  rect(3,2,7,12,0)
 }
 if(part!=='frame')rect(6,7,9,2)
 return pack(mask)
}
const plates=['frame','bar','mark'].map(plateMask)
function legacyPlates(){
 return plates.map(mask=>({mask,cut:128,demo:true}))
}

// A pre-silhouette favourite contains only a matted JPEG. Recover its ink on
// first open. Newly shared galleries always include the finished binary mask.
function legacyMask(image) {
 const c = document.createElement('canvas')
 c.width = maskWidth; c.height = maskHeight
 const ctx = c.getContext('2d')
 ctx.drawImage(image, 0, 0, c.width, c.height)
 const {data} = ctx.getImageData(0,0,c.width,c.height)
 const light = new Uint8Array(c.width*c.height)
 let border = 0
 for (let i=0; i<light.length; i++) {
  light[i] = Math.round(data[i*4]*.2126 + data[i*4+1]*.7152 + data[i*4+2]*.0722)
  if (i<c.width || i>=light.length-c.width) border += light[i]
 }
 return light.map(v => (v >= 128) !== (border >= 256*c.width) ? 255 : 0)
}

async function preparePhoto(photo) {
 if (!photo || photos.has(photo)) return
 let image
 if (photo.src) {
  image = new Image()
  image.src = photo.src
  await image.decode()
  if (image.naturalWidth !== 900 || image.naturalHeight !== 600) throw new Error('Invalid frame size')
 }
 if (!photo.mask && image) {
  photo.mask = pack(legacyMask(image))
  photo.cut = 128
 }
 const mask = Uint8Array.from(atob(photo.mask), ch => ch.charCodeAt(0))
 if (mask.length !== maskWidth * maskHeight) throw new Error('Invalid silhouette')
 const plate = plates.indexOf(photo.mask)
 const paths = traceMask(mask, photo.cut, plate < 0)
 if (!paths.length) throw new Error('Empty silhouette')
 // A slim portrait leaves most of a landscape slot empty. Space up to
 // three figures inside it without stretching them or changing the curves.
 let width = 0
 for (const path of paths) for (const [x] of path) width = Math.max(width, 2*Math.abs(x))
 const count = Math.max(1, Math.min(3, Math.floor(.86/width)))
 const glyph = []
 for (let i=0; i<count; i++) {
  const offset = (i+.5)/count - .5
  for (const path of paths) glyph.push(path.map(([x,y]) => [x+offset,y]))
 }
 photos.set(photo, {image,paths,glyph,plate,id:hash(photo.mask),width,profile:measure(mask)})
}

function source(ctx,data,editing=false) {
 if (data.photo) {
  const {image,paths} = photos.get(data.photo)
  if (image && (editing || data.photo.reveal)) {
   ctx.drawImage(image,-.5,-.5,1,1)
  } else {
   ctx.fillStyle = data.bg
   ctx.fillRect(-.5,-.5,1,1)
   paintShape(ctx,paths,data.fg)
  }
  return
 }
 ctx.fillStyle=data.fg
 ctx.fillRect(-.5,-.5,1,1)
 glyph(ctx,data.glyphs[0],data.bg)
}

function sample(){
 return [[[-.33,.16],[-.11,-.18],[.01,.07],[.28,-.21]],
         [[-.18,.26],[.32,.16]]]
}

// Sample the cutout from its crown to its base. Each band of the print
// inherits the width and lean of one slice, including negative space.
function measure(mask) {
 const W = maskWidth, H = maskHeight
 let x0=W, x1=-1, y0=H, y1=-1, area=0
 const rows = Array.from({length:H}, () => ({l:W,r:-1,m:0}))
 for (let y=0; y<H; y++) for (let x=0; x<W; x++) {
  if (mask[y*W+x] < 128) continue
  const row=rows[y]
  row.l=Math.min(row.l,x); row.r=x; row.m++
  x0=Math.min(x0,x); x1=Math.max(x1,x)
  y0=Math.min(y0,y); y1=y; area++
 }
 const w=x1-x0+1, h=y1-y0+1
 const clamp = n => Math.max(0, Math.min(1,n))
 const span=[], lean=[]
 for(let j=0; j<=36; j++){
  let a=0,b=0,c=0
  for(let y=y0; y<=y1; y++){
   const weight=Math.max(0, 1-Math.abs((y-y0+.5)/h-j/36)*10)
   const {l,r,m}=rows[y]
   if (m) {
    a+=weight*(.8*(r-l+1)+.2*m)/w
    b+=weight*(r+l-x1-x0)/w
   }
   c+=weight
  }
  span.push(a/(c||1)); lean.push(b/(c||1))
 }
 const sample = (list,t) => {
  const pos = clamp(t)*36, i = Math.min(35,Math.floor(pos))
  return list[i]+(list[i+1]-list[i])*(pos-i)
 }
 return {
  span:t=>sample(span,t), lean:t=>sample(lean,t),
  shape: Math.tanh(Math.log(w/h)), mass:area/(w*h),
  taper:span[30]-span[7], tilt:lean[6]-lean[28]
 }
}

// A photograph steers the curves as well as supplying the tiny figures.
// A shared normalised phase lets adjacent prints meet at the trim line.
function storyArt(state,index) {
 const {photo,partner,take=1,palette=0}=state
 const pair=!!partner, right=pair && index===1
 const a=photos.get(photo), b=pair?photos.get(partner):a
 const main=right?b:a, guest=right?a:b
 const frameFirst=a.plate===0
 const registered=pair && ((frameFirst && b.plate===1) || (a.plate===1 && b.plate===0))
 const soloMark=!pair && a.plate===2
 const p=main.profile
 const seed=hash(JSON.stringify(['f37.6',a.id,b.id,pair,take]))
 const id=hash(seed+'-'+palette+'-continuous').toString(16).padStart(8,'0').toUpperCase()
 const serial=id.slice(0,4)+'-'+id.slice(4)
 const rand=rng(seed), swing=rand(), phase=rand(), bend=rand()
 const [paper,ink,field,ac]=palettes[palette]
 const registration=registered ? {frame:frameFirst?ink:field, bar:frameFirst?field:ink} : null
 const negative=!pair && index===1
 const bg=negative?field:paper, fg=negative?paper:(right?field:ink)
 const stamps=[], passes=[0]
 // Clockwise outlines are solids. Interior cuts become visible first
 // on the Crossing thread, then across the entire Return spiral.
 const glyphs=[main.paths]
 if(pair) glyphs.push(guest.paths)
 else if(index!==2){
  const outside=main.paths.filter(loop => {
   let area=0, prev=loop.at(-1)
   for(const point of loop){
    area+=prev[0]*point[1]-point[0]*prev[1]
    prev=point
   }
   return area>0
  })
  glyphs.push(outside.length?outside:main.paths)
 }
 // Ease extreme contours back inside the type margins.
 const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
 function margin(y) {
  const d=y-700
  return Math.abs(d)<404 ? y : 700+Math.sign(d)*(404+115*Math.tanh((Math.abs(d)-404)/115))
 }
 const peak=x=>sin(PI*x)**2
 const aspect = shape => clamp(1.5*shape.width,.32,1.48)
 // A tight fold may carry many strands through the same spot. Keep
 // individual impressions legible in both the loupe and the physical print.
 // Search neighbouring cells in the local axes of the incoming silhouette.
 const fieldCells=new Map(), signalCells=new Map()
 const breadth=Math.max(.38,aspect(main))
 function crowded(x,y,angle,h,colour){
  const grid=colour?signalCells:fieldCells
  const key=Math.floor(x/16)+256*Math.floor(y/16)
  const c=cos(angle), s=sin(angle)
  for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
   const nearby=grid.get(key+row*256+col)
   if(!nearby)continue
   for(const [px,py,ph] of nearby){
    const dx=x-px,dy=y-py
    const u=(dx*c+dy*s)/breadth, v=dy*c-dx*s
    const gap=(h+ph)*(colour?.42:.35)
    if(u*u+v*v<gap*gap)return true
   }
  }
  if(!grid.has(key))grid.set(key,[])
  grid.get(key).push([x,y,h])
  return false
 }
 // Equal arc-length spacing keeps each silhouette intact at tight bends.
 function strand(curve,height,colour=0,band=null){
  const clip=band!==null
  const n=clip?600:164, pts=[],dist=[0]
  for(let j=0;j<=n;j++){
   const v=curve(j/n), prev=pts.at(-1)
   v[1]=margin(v[1])
   if(prev) dist.push(dist.at(-1)+hypot(v[0]-prev[0],v[1]-prev[1]))
   pts.push(v)
  }
  const length=dist[n]
  const register=clip && registered
  const pitch=register ? height*1.56 : height*(clip ? (aspect(a)+aspect(b))/2+.18 : aspect(main)+.12)
  const count=register ? 2*Math.round((length/pitch-1)/2)+1 :
    clip ? 4*Math.round((length/pitch-2)/4)+2 : Math.max(1,Math.round(length/pitch))
  let k=1
  for(let i=0;i<count;i++){
   const d=(i+.5)*length/count
   while(k<n && dist[k]<d)k++
   const [x0,y0]=pts[k-1], [x1,y1]=pts[k]
   const f=(d-dist[k-1])/(dist[k]-dist[k-1]||1)
   const angle=atan2(y1-y0,x1-x0)
   const shift=clip?band*10.4:0
   const x=x0+(x1-x0)*f-shift*sin(angle)-(clip?index*1000:0)
   const y=y0+(y1-y0)*f+shift*cos(angle)
   if(clip && (x < -48 || x > 1048))continue
   // Leave the common thread clear of both fields. Its figures alternate
   // along each row, with the same phase on either side of the join.
   const global=x+index*1000
   if(pair && !clip && Math.abs(y-threadY(global))<68*threadWidth(global))continue
   if(register){
    // Within the shared thread the two impressions come into register
    // at the trim. Both pieces are nine units wide. The bar is fitted by
    // width in a 3:2 tile, the frame by height, so scale it back to match.
    const ease=clamp((Math.abs(global-1000)-36)/420,0,1)
    const offset=height*(.96*2/14+.27*ease*ease*(3-2*ease))
    const dx=offset*cos(angle), dy=offset*sin(angle)
    const k=Number(right===frameFirst), barHeight=height*9/14/1.5
    stamps.push([x-dx,y-dy,angle,height*1.5,height,colour,k])
    stamps.push([x+dx,y+dy,angle,barHeight*1.5,barHeight,colour,1-k])
    continue
   }
   // The diptych thread has its own continuous spacing on both sheets.
   if(!clip && !registered && crowded(x,y,angle,height,colour))continue
   const outline=!pair && (index===0 || (index===1 && !colour))
   const who=clip ? (i + Math.abs(band) + index)%2 : Number(outline)
   stamps.push([x,y,angle,height*1.5,height,colour,who])
  }
 }
 const joint = 693+53*swing+38*(a.profile.shape-b.profile.shape)
 // Both artists share the same thread. The two masks alternate through
 // the seam, so the partner appears as a guest on the other sheet.
 const threadY=x=>margin(thread((x+40)/2080)[1])
 const threadWidth=x=>hypot(1, (threadY(x+1)-threadY(x-1))/2)
 function thread(t){
  const x=t*2080-40, u=x/1000
  const y=joint + (215+phase*66)*sin(PI*(u-1)) + (64+bend*24)*sin(T*(u-1))
    + 58*(a.profile.taper+b.profile.taper)*sin(PI*u)**2
  return [x,y]
 }
 function fan(u,t){
  const v=right?1-u:u, side=right?1:-1
  const tension=peak(v)
  const offset=.4*p.shape + .45*p.taper + .23*phase
  const roll=PI*(v+.095*sin(T*v)*offset)
  const center=joint+side*(154+55*swing)*sin(T*v)
      +tension*(155*p.shape+85*p.tilt+60*bend+120*(p.span(v)-.5))
  const width=269*cos(roll)+tension*(228*(p.span(v)-.46)+72*offset)
  const depth=sin(roll)**2*(135+88*p.mass+36*phase)
  const twist=sin(PI*v)**2*(t*t-.5)*140*offset
  return [1000*u,center+t*width+depth*(t*t-.55)+twist+82*tension*p.lean((t+1)/2)]
 }
 // Trace opens a sheet of lines. They turn around a common axis in
 // Crossing, then coil around the last exposure in Return.
 const entry=685+60*phase, exit=700-58*bend
 const cx=502+58*p.tilt+32*phase, cy=698+43*swing
 function coil(t,angle){
  const u=(1+cos(angle))/2
  const radius=t*(400+34*bend+62*p.shape+94*(p.span(u)-.56))
  const spiral=angle+(.32+.20*phase)*t
  return [cx+radius*cos(spiral)+t*(56*p.lean(u)+42*swing*sin(spiral*2)),
   cy+radius*(1.12-.13*p.shape)*sin(spiral)+t*(80*p.taper*sin(2*spiral)+17*bend)]
 }
 function path(u,t){
  if(index===0){
   const f=peak(u), span=p.span(u)
   const z=PI*(u+.10*phase)
   const y=734-(256+130*p.taper)*sin(z)+164*sin(2*z)
     +(t-.5)*((720+190*p.shape)*cos(z)+f*200*(span-.55))
     +f*(128*p.lean(t)+78*bend+110*(span-.5))
   return [u*1100-50,700+(y-590)*.80]
  }
  if(index===1){
   const theta=T*u+PI*.5+t*(.8+phase*.6)
   const s=(1-cos(theta))/2
   const r=(.32+.68*t)*(397+70*(p.span(s)-.5)+51*p.shape)
   const lobe=sin(3*theta+.7*phase)*(.16+.075*bend)
   const a=theta+t*(1.5+.62*p.taper)
   return [cx+r*cos(a)*(1+lobe)+p.lean(s)*67, cy+r*sin(a)*(1.12-lobe)+t*54*sin(2*a)*swing]
  }
  return coil(.095+.84*t,T*u+2.6*t)
 }
 function signal(u,d){
  const z = clamp((u*1040-20)/1000,0,1)
  if(index===0) return [u*1040-20,entry+238*sin(PI*z*1.6+.5)*peak(z)+d]
  if(index===1) return [u*1040-20,entry+(exit-entry)*z+sin(T*z)*sin(PI*z)*(190+74*p.shape)+d]
  if(u<.36) {
   const z=u/.36, end=coil(.96,PI)
   return [-20+(end[0]+20)*z,exit+(end[1]-exit)*z*z+d]
  }
  const v=(u-.36)/.64
  return coil(.96-.95*v+d/485,PI+T*v*1.17)
 }
 for(let j=0;j<36;j++){
  for(let i=0; i<2; i++){
   const z=(j*2+i)/71
   if(pair) strand(u=>fan(u,2*z-1),7.8+1.6*cos(T*z))
   else strand(u=>path(u,z),7.25+1.3*sin(PI*z))
  }
  if(j===35){
   if(pair){
    for(let i=-6; i<=6; i++)strand(thread,8.35,1,i)
   }else{
    const rows=[3,7,9][index]
    for(let i=0; i<rows;i++)strand(u=>signal(u,(i-(rows-1)/2)*7),9.2,1)
   }
  }
  passes.push(stamps.length)
 }
 return {story:true,pair,registration,soloMark,threadY,bg,fg,ac,stamps,glyphs,photo:right?partner:photo,
  passes,index,title:'Frame 37',mark:'0'+(index+1)+'    /    0'+(pair?2:3),
  caption:pair?(right?'TOGETHER    II':'TOGETHER    I'):['TRACE','CROSSING','RETURN'][index],serial}
}

function art(state,index){
 if(state.story && state.photo) return storyArt(state,index)
 const {palette=0,take=1,lines=[],photo=null}=state
 const base=take===1&&!lines.length
 // A note travels with the gallery only. The print serial describes the artwork.
 const key=JSON.stringify(photo?['f37.silhouette.1',photos.get(photo).id,palette,take]
  :[lines.length?'f37.2':'f37.sample.1',lines,palette,take,!!state.year])
 const passes = [0]
 // A photo replaces the mark inside each impression. The same variation
 // keeps the sample's paths and spacing for every image.
 const seed=hash('f37:'+JSON.stringify([lines,take])),rand=rng(seed)
 let code=hash(key).toString(16).padStart(8,'0').toUpperCase()
 let serial=code.slice(0,4)+'-'+code.slice(4),stamps=[]
 const glyphs=photo?[photos.get(photo).glyph]:[stroke(lines.length?lines:sample())]
 let [paper,ink,field,ac]=palettes[palette]
 let bg=index===1?field:paper,fg=index===1?paper:ink
 function strip(F,step,h){
  let n=420,pts=[],ds=[],length=0
  for(let j=0;j<=n;j++){
   let p=F(j/n)
   if(j)length+=hypot(p[0]-pts[j-1][0],p[1]-pts[j-1][1])
   pts.push(p);ds.push(length)
  }
  let count=Math.max(1,Math.round(length/step)),j=1
  for(let u=0;u<count;u++){
   let d=(u+.5)*length/count
   while(ds[j]<d&&j<n)j++
   let a=pts[j-1],b=pts[j],r=(d-ds[j-1])/(ds[j]-ds[j-1])
   let x=a[0]+r*(b[0]-a[0]),y=a[1]+r*(b[1]-a[1])
   let w=length/count*.874
   stamps.push([x,y,atan2(b[1]-a[1],b[0]-a[0]),w,h,0,0])
  }
 }
 if(index===0){
  let a=rand(),b=rand(),c=rand(),d=rand(),u=base?0:Math.min(1,.16+(1+a)*.49)
  for(let j=0;j<36;j++){
   let t=j/35
   let f=bez([-30,315-112*u+t*(738+140*u)],
    [930+u*(510-436*t)+72*u*c,194+t*845+u*(942-t*1808)+u*b*45],
    [388+647*t-u*(137+200*t),752+221*t+u*(-295+169*t)],
    [250+t*630+u*(71-53*t),1176-131*t+u*(33-31*t)+u*d*42])
   strip(f,13.2,8.35)
   passes.push(stamps.length)
  }
 }else if(index===1){
  let a=rand(),b=rand(),c=rand(),d=rand(),s=base?0:1
  let rot=-.655+.36*s*a, sweep=2.35+.76*s*b, dx=160+64*c*s,dy=31+88*s*d
  let mx=0
  for(let j=0;j<36;j++){
   let t=j/36,r=rot+t*sweep,w=(730-60*s*a)*(1-t*.865),h=w/1.5
   function proj(x,y){x+=t*dx;y+=t*dy;return [500+x*cos(r)-y*sin(r),679+x*sin(r)+y*cos(r)]}
   let thickness=j%4===0?7:4.7
   for(let side=0;side<4;side++){
    let [x,y]=proj([0,w/2,0,-w/2][side],[h/2,0,-h/2,0][side])
    // Retain the original trim margin for both treatments. Only hand-drawn
    // negatives use a continuous rail behind the impressions.
    const angle = r + side * PI / 2
    const length = side % 2 ? h : w
    mx=Math.max(mx,Math.abs(x-500)+Math.abs(cos(angle))*(length+thickness)/2+Math.abs(sin(angle))*thickness/2)
    if(!photo) stamps.push([x, y, angle, length + thickness, thickness, 0, -1])
    const stampHeight = thickness * 0.8
    const stampWidth = stampHeight * 1.5
    const count = Math.max(1, Math.floor((length - thickness) / (stampWidth * 1.45)))
    for (let i = 0; i < count; i++) {
     const offset = ((i + 0.5) / count - 0.5) * (length - thickness)
     const px = x + offset * cos(angle)
     const py = y + offset * sin(angle)
     stamps.push([px, py, angle, stampWidth, stampHeight, 0, 0])
    }
   }
   passes.push(stamps.length)
  }
  if(mx>464){
   const f=464/mx
   for(const q of stamps){
    q[0]=500+(q[0]-500)*f
    q[1]=679+(q[1]-679)*f
    q[3]*=f
    q[4]*=f
   }
  }
 }else{
  let a=rand(),b=rand(),c=rand(),d=rand(),s=base?0:1
  let dx=284-s*(83+81*a),dy=74+s*(104+103*b),r=434-22*s*c,ry=447+43*s*d
  const bend=base?0:(.5+a*.5)*85
  const tilt=base?0:rand()*.41
  for(let j=0;j<36;j++){
   let t=j/35
   const f=v=>[500+r*cos(T*v)*(1-.874*t)+dx*t-bend*sin(t*PI),698+ry*sin(T*v+tilt*(1-t))*(1-.878*t)+dy*t]
   strip(f,13,8.05)
   passes.push(stamps.length)
  }
 }
 return {bg,fg,ac,stamps,glyphs,photo,passes,index,title:'Frame 37',mark:'0'+(index+1)+'    /    03',caption:state.year?'NEW YEAR    2027':'EDITION    1 / 1',serial}
}
function stroke(lines){
 let poly=[]
 for(let line of lines){
  let parts=line.length===1?[line[0],line[0]]:line
  for(let i=1;i<parts.length;i++){
   let a=parts[i-1],b=parts[i],angle=atan2((b[1]-a[1])*2,(b[0]-a[0])*3)
   let p=[]
   for(let j=0;j<12;j++){
    let u=j<6?b:a,t=angle+PI*(j%6)/5+(j<6?-PI/2:PI/2)
    p.push([u[0]+.024*cos(t),u[1]+.036*sin(t)])
   }
   poly.push(p)
  }
 }
 return poly
}
function label(g,data){
 function type(t,x,y,size,font,k=data.fg,space=0,align='left'){
  g.font=font.replace('*',size+'px');g.textAlign=align;g.fillStyle=k;g.letterSpacing=space+'px';g.fillText(t,x,y);g.letterSpacing='0px'
 }
 type('PROBNAYA',81,94,27,'bold * Helvetica Neue, Arial, sans-serif',data.fg,-1.13)
 type(data.mark,917,93,12,'* Menlo, monospace',data.fg,0,'right')
 type(data.title,81,1316,40,'italic * "Bodoni 72", Georgia, serif',data.fg,-1.16)
 type(data.caption,501,1316,12,'* Menlo, monospace')
 type(data.serial,918,1316,12,'* Menlo, monospace',data.fg,0,'right')
}
function glyph(g,polys,k){
 g.fillStyle=k
 for(let shape of polys){g.beginPath();for(let i=0;i<shape.length;i++)g[i?'lineTo':'moveTo'](...shape[i]);g.closePath();g.fill()}
}
const memo=new WeakMap()
function tiles(data,w){
 let m=memo.get(data)||{}
 if(!m[w]){
  const items = data.story ? [...data.glyphs, ...data.glyphs] : data.glyphs
  m[w]=items.map((paths,i)=>{
   let c=typeof document==='undefined'?newCanvas(w,Math.round(w/1.5)):document.createElement('canvas')
   c.width=w;c.height=Math.round(w/1.5)
   let g=c.getContext('2d')
   g.setTransform(w,0,0,c.height,w/2,c.height/2)
   if(data.photo){
    const color=data.story && i>=data.glyphs.length ? data.ac : data.fg
    paintShape(g,paths,color)
   }else{
    g.fillStyle=data.fg;g.fillRect(-.5,-.5,1,1)
    glyph(g,paths,data.bg)
   }
   return c
  })
  memo.set(data,m)
 }
 return m[w]
}
// A pass is one entire curve, rectangle or orbit. Use the same ordered
// impressions for the live build, the magnifier and every exported print.
function printPasses(g, data, scale, start, end, ox=0, oy=0, limit=null) {
 // In the loupe draw only the visible vector outlines at the new scale.
 const direct = limit && data.photo
 const cards = direct ? null : tiles(data, scale > 5 ? 228 : scale >= 2 ? 72 : 36)
 g.save()
 g.imageSmoothingEnabled = true
 g.imageSmoothingQuality = 'high'
 for (let i = data.passes[start]; i < data.passes[end]; i++) {
  const [x,y,t,w,h,accent,k] = data.stamps[i]
  if (limit && (Math.abs(x-limit[0]) > limit[2]+w || Math.abs(y-limit[1]) > limit[2]+w)) continue
  const c = cos(t)*scale, s = sin(t)*scale
  g.setTransform(c,s,-s,c,ox+x*scale,oy+y*scale)
  if (k === -1) {
   g.fillStyle = accent ? data.ac : data.fg
   g.fillRect(-w/2,-h/2,w,h)
  } else if (direct) {
   g.scale(w,h)
   paintShape(g,data.glyphs[k],accent ? data.ac : data.fg)
  } else {
   g.drawImage(cards[k+(accent && data.story ? data.glyphs.length : 0)],-w/2,-h/2,w,h)
  }
 }
 g.restore()
}

function paper(g, data, scale, ox=0, oy=0) {
 g.save()
 g.setTransform(scale,0,0,scale,ox,oy)
 g.fillStyle = data.bg
 g.fillRect(-500,-600,2000,2600)
 g.restore()
}

function finish(g, data, scale, ox=0, oy=0) {
 g.save()
 g.setTransform(scale,0,0,scale,ox,oy)
 label(g,data)
 g.restore()
}

function paint(g, data, scale, ox=0, oy=0, limit=null) {
 paper(g, data, scale, ox, oy)
 printPasses(g, data, scale, 0, 36, ox, oy, limit)
 finish(g, data, scale, ox, oy)
}

return {arrow,legacyPlates,art,paint,hash,glyph,palettes,stroke,paper,printPasses,finish,source,preparePhoto,traceMask,paintShape,pack,maskWidth,maskHeight,sample,maxPhotoLength:1050000}
}
const Frame37 = createFrame37()
