'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = name => fs.readFileSync(path.resolve(__dirname, '../frame-37', name + '.js'), 'utf8');
const { Frame37, Frame37Files, makePDF, stencilFrame37, frame37PrintingGuide } = vm.runInNewContext(
  ['core', 'image', 'thread', 'loupe', 'pdf', 'printing-guides', 'export'].map(source).join('\n;\n') +
  '\n;({ Frame37, Frame37Files, makePDF, stencilFrame37, frame37PrintingGuide })',
  { atob, btoa, TextEncoder, Blob }
);

test('Frame 37 accepts euros with either decimal separator and rejects rounded or out-of-range amounts', () => {
  const { parseAmount } = require('../frame-37/support.js');
  for (const [value, cents] of [['0', 0], ['0,00', 0], ['.50', 50], ['0,5', 50],
    [' 3 ', 300], ['4,75', 475], ['3.10', 310], ['999999.99', 99999999]]) {
    assert.equal(parseAmount(value), cents, value);
  }
  for (const invalid of ['', ' ', '.', ',', '3e2', '4.001', '-5', '0.49', '0,01', '1000000', '3,00.1']) {
    assert.equal(parseAmount(invalid), null, invalid);
  }
});

test('the Stripe return strips payment details before shared analytics and carries no studio code', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../frame-37/checkout.html'), 'utf8');
  assert.match(html, /name="referrer" content="no-referrer"[\s\S]*theme\.js/);
  assert.match(html, /support\.js[\s\S]*site\.js/);
  assert.doesNotMatch(html, /samples\.js|studio\.js|export\.js/);
});

function ring() {
  const shape = new Uint8Array(240 * 160);
  for (let y=20; y<140; y++) {
    for (let x=40; x<200; x++) {
      if (x<65 || x>=175 || y<40 || y>=120) shape[y*240+x] = 255;
    }
  }
  return shape;
}

test('Frame 37 preserves the outer edge, counters and transparent margins', () => {
  const mask = ring();
  mask[0] = 255;
  const paths = Frame37.traceMask(mask);
  assert.equal(paths.length, 2);
  assert(paths.flat().every(([x,y]) => Math.abs(x) <= .481 && Math.abs(y) <= .481));
  assert.equal(Frame37.traceMask(new Uint8Array(240 * 160)).length, 0);
});

test('Frame 37 clips the stencil to its crop and respects an existing alpha channel', () => {
  const alpha = new Uint8Array(320 * 320);
  for (let y=0; y<320; y++) alpha.fill(255, y*320, y*320+160);
  const state = { channels: { alpha, light: alpha }, cut: 128, mode: 'alpha' };
  const mask = stencilFrame37(state, 600, 600, 150, 0);
  assert.equal(mask.filter(Boolean).length, 80*160);
  assert.equal(mask[39], 0);
  assert.equal(mask[40], 255);
  assert.equal(mask[120], 0);
  assert.equal(stencilFrame37(state, 900, 600, -450, 0).some(Boolean), false);
});

test('Frame 37 exports only the mask by default and includes a JPEG by explicit choice', async () => {
  const photo = { mask: Frame37.pack(ring()), cut: 128, src: 'data:image/jpeg;base64,AAAA' };
  const gallery = () => Frame37Files.gallery({ photo }, 'TEST', '</script>').text();
  const privateEdition = await gallery();
  assert(!privateEdition.includes(photo.src));
  assert(privateEdition.includes(photo.mask));
  assert(!privateEdition.includes('u2netp.onnx'));
  assert(privateEdition.includes('\\u003c/script>'));
  photo.reveal = true;
  assert((await gallery()).includes(photo.src));
});

test('Frame 37 renders all three prints from the same vector cutout without the source image', async () => {
  const photo = { mask: Frame37.pack(ring()), cut: 128 };
  await Frame37.preparePhoto(photo);
  for (let i=0; i<3; i++) {
    const art = Frame37.art({photo}, i);
    assert.equal(art.glyphs[0].length, 2);
    // Legacy negative prints have supporting rails. A photo needs only
    // the same positions and angles of the actual impressions.
    assert.deepEqual(art.stamps, Frame37.art({}, i).stamps.filter(s => s[6] >= 0));
    const pdf = await (await makePDF(art)).text();
    assert.match(pdf, /\/Subtype \/Form/);
    assert.match(pdf, /\nf\*\n/);
    assert.doesNotMatch(pdf, /\/Subtype \/Image/);
  }
  await assert.rejects(Frame37.preparePhoto({ mask: 'AA==' }), /Invalid silhouette/);
});

test('Together prints exactly the same figures at both sides of the physical join', async () => {
  const first = ring();
  const second = ring();
  for (let y=20; y<80; y++) second.fill(0, y*240, y*240 + 130);
  const items = [first,second].map(mask => ({mask:Frame37.pack(mask),cut:128}));
  await Promise.all(items.map(Frame37.preparePhoto));
  for (const take of [1,37,999]) {
    const recipe = {photo:items[0],partner:items[1],take,story:true};
    const left=Frame37.art(recipe,0), right=Frame37.art(recipe,1);
    assert.equal(left.serial, right.serial);
    assert.equal(left.passes.length,37);
    assert.equal(right.passes.length,37);
    assert.equal(left.threadY(1000),right.threadY(1000));
    const seam = (page,dx) => page.stamps.filter(([x,,,,,accent]) =>
      accent && Math.abs(x+dx-1000)<8).map(([x,y,a,w,h,,k])=>
        [Math.round((x+dx)*10000),y,a,w,h,page.index ? 1-k : k]);
    const samples = seam(left,0);
    assert(samples.length>0);
    assert.equal(new Set(samples.map(s=>s.at(-1))).size,2);
    assert.deepEqual(samples,seam(right,1000));
  }
});

test('Solo uncovers negative details in the thread first, then in every figure', async () => {
  const photo = {mask:Frame37.pack(ring()),cut:128};
  await Frame37.preparePhoto(photo);
  const [trace,crossing,last] = [0,1,2].map(i=>Frame37.art({photo,story:true},i));
  assert.equal(trace.glyphs[1].length,1);
  assert(trace.stamps.every(s=>s[6]===1));
  assert(crossing.stamps.every(s=>s[6]===1-s[5]));
  assert(last.stamps.every(s=>s[6]===0));
  assert.equal(last.glyphs[0].length,2);
  assert.equal(trace.serial,last.serial);
});

test('Together keeps each photograph private independently, even in a shared gallery',async()=>{
  const first = {src:'data:image/jpeg;base64,AAAA',mask:Frame37.pack(ring()),cut:128};
  const second = {...first,src:'data:image/jpeg;base64,BBBB',reveal:true};
  const gallery = await Frame37Files.gallery({photo:first,partner:second,story:true},'ABCD').text();
  assert(!gallery.includes(first.src));
  assert(gallery.includes(second.src));
  assert.equal((gallery.match(/<figure>/g)||[]).length,2);
  assert(gallery.includes('Follow the thread'));
});

test('Different contours change the path independently of the stamp artwork',async()=>{
  const thin=ring();
  for(let y=20;y<100;y++) thin.fill(0,y*240,y*240+145);
  const photos=[thin,ring()].map(mask=>({mask:Frame37.pack(mask),cut:128}));
  await Promise.all(photos.map(Frame37.preparePhoto));
  const trace=photos.map(photo=>Frame37.art({story:true,photo},0));
  assert.notDeepEqual(trace[0].stamps[0].slice(0,3),trace[1].stamps[0].slice(0,3));
  assert.notEqual(trace[0].serial,trace[1].serial);
});

test('Studio and gallery use drawn arrows without an emoji fallback', async () => {
  const page = fs.readFileSync(path.resolve(__dirname, '../frame-37/index.html'), 'utf8');
  assert.match(page, /id="open37"[^>]*>Open frame 37 <i data-f37-arrow="out"/);
  for (const dir of ['out','left','right','up','down','swap','replay']) {
    assert.match(Frame37.arrow(dir), /^<svg .*stroke="currentColor".*<path d="M/);
  }
  const gallery = await Frame37Files.gallery({photo:Frame37.legacyPlates()[2],story:true},'ABCD').text();
  assert(gallery.includes(Frame37.arrow('out')));
  assert.doesNotMatch(gallery, /[↗↘↙↖]/u);
});

test('Each print set includes its own single-page printing guide', async () => {
  for (const mode of ['Together', 'Solo']) {
    const file = frame37PrintingGuide(mode === 'Together');
    assert.equal(file.type, 'application/pdf');
    const pdf = Buffer.from(await file.arrayBuffer()).toString('latin1');
    assert.match(pdf, /^%PDF-/);
    assert(pdf.includes('/Title (Frame 37 / ' + mode + ' / Printing guide)'));
    assert.match(pdf, /\/Count 1\b/);
    assert.match(pdf, /%%EOF\s*$/);
  }
});

test('Saved frame-and-bar plates still register at the join and separate along the thread', async () => {
  const [frame,bar,mark] = Frame37.legacyPlates();
  await Promise.all([frame,bar,mark].map(Frame37.preparePhoto));
  for (const [photo,partner] of [[frame,bar],[bar,frame]]) {
    const recipe={story:true,photo,partner};
    const left=Frame37.art(recipe,0), right=Frame37.art(recipe,1);
    assert(left.registration);
    assert.deepEqual(left.registration,right.registration);
    assert.equal(left.registration.frame,photo===frame?left.fg:right.fg);
    const seam = (page,dx) => page.stamps.filter(([x,,,,,ink]) =>
      ink && Math.abs(x+dx-1000)<6).map(([x,y,a,w,h,,k]) =>
        [Math.round((x+dx)*10000),y,a,w,h,page.index ? 1-k : k]);
    assert.deepEqual(seam(left,0),seam(right,1000));
    const gaps=[];
    for (let i=0; i<left.stamps.length; i++) {
      const [x,y,,w,h,accent,k] = left.stamps[i];
      if (!accent) continue;
      const [bx,by,,,bh,,bk] = left.stamps[++i];
      assert.notEqual(k,bk);
      assert(Math.abs(bh*1.5 - h*9/14) < 1e-8);
      gaps.push(Math.hypot(bx-x,by-y)/h);
    }
    assert(Math.abs(Math.min(...gaps)-.96*4/14)<1e-8);
    assert(Math.max(...gaps)>.8);
  }
  assert(Frame37.art({story:true,photo:mark},0).soloMark);
  const own = {mask:Frame37.pack(ring()),cut:128};
  await Frame37.preparePhoto(own);
  assert.equal(Frame37.art({story:true,photo:own,partner:bar},0).registration,null);
});

test('the Muybridge pair alternates both poses and keeps replacement images private', async () => {
  const [left,right] = vm.runInNewContext(source('samples')+';frame37Samples()');
  assert.notEqual(left.src,right.src);
  assert.notEqual(left.mask,right.mask);
  for (const photo of [left,right]) {
    assert(photo.demo && photo.reveal);
    assert(photo.src.startsWith('data:image/jpeg;base64,/9j/'));
    const mask = Uint8Array.from(Buffer.from(photo.mask,'base64'));
    assert.equal(mask.length,240*160);
    assert(Frame37.traceMask(mask).length > 1);
  }
  const [photo,partner] = [left,right].map(({mask,cut})=>({mask,cut}));
  await Promise.all([photo,partner].map(Frame37.preparePhoto));
  for (const index of [0,1]) {
    const sheet = Frame37.art({photo,partner,story:true,take:1,palette:0},index);
    const poses = sheet.stamps.filter(stamp=>stamp[5]).map(stamp=>stamp[6]);
    assert.deepEqual([...new Set(poses)].sort(),[0,1]);
  }
  const own = {mask:Frame37.pack(ring()),cut:128,src:'data:image/jpeg;base64,USER'};
  const mixed = await Frame37Files.gallery({photo:own,partner:right,story:true},'ABCD').text();
  assert(mixed.includes(right.src));
  assert(!mixed.includes(left.src));
  assert(!mixed.includes(own.src));
});

test('Subject exposes highlights inside the silhouette and preserves its ink rim', () => {
  const W = 240;
  const light = new Uint8Array(W*W).fill(240);
  const subject = new Uint8Array(W*W);
  for (let y=56; y<184; y++) {
    subject.fill(255, y*W+20, y*W+220);
    light.fill(29, y*W+20, y*W+110);
    light.fill(184, y*W+110, y*W+220);
  }
  const state={mode:'subject',channels:{light,subject},cut:178,detail:68};
  const ink = () => stencilFrame37(state,900,900,0,-150);
  const mask=ink(), line=80*W;
  assert.equal(mask[line+60],255);
  assert.equal(mask[line+160],0);
  assert.equal(mask[line+219],255);
  assert.equal(mask[line+220],0);
  for (let i=0; i<subject.length; i++) if(!subject[i]) light[i]=0;
  assert.deepEqual(ink(),mask);
  state.detail=0;
  assert.equal(ink()[line+160],255);
});

test('The 37th step labels the print without covering any of the original shapes', async () => {
  const originals = vm.runInNewContext(source('samples')+';frame37Samples()');
  const stamps = originals.map(({mask,cut})=>({mask,cut}));
  await Promise.all(stamps.map(Frame37.preparePhoto));
  for (const pair of [true,false]) {
    const recipe = {photo:stamps[0],partner:pair ? stamps[1] : null,story:true};
    for (let i=0; i<(pair ? 2 : 3); i++) {
      const print = Frame37.art(recipe,i);
      assert(!('frame' in print));
      assert.equal(print.passes.length,37);
      assert(print.stamps.some(s=>s[5]===1));
      assert(print.stamps.every(s=>s[6]>=0 && print.glyphs[s[6]]?.length));
      const labels=[];
      Frame37.finish({save(){},restore(){},setTransform(){},fillText(t){labels.push(t)}},print,1);
      assert(labels.includes('Frame 37'));
      const pdf = await (await makePDF(print)).text();
      assert(!pdf.includes('-.584 -.417'));
      assert(!pdf.includes('-.5 -.333333'));
      assert(!pdf.includes('/Subtype /Image'));
    }
    const gallery=await Frame37Files.gallery(recipe,'ABCD').text();
    assert(!gallery.includes('f37-target'));
    assert(gallery.includes('id="loupe"') && gallery.includes('id="open37"'));
    assert(gallery.includes('f37-closeup'));
  }
});
