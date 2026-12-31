'use strict';

// Every public page carries the same grouped Index and two header controls.
// A family heading marks context; only an exact destination marks a current page.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const surface = path.resolve(__dirname, '..');
const pages = execFileSync('git', ['ls-files', '*.html'], { cwd: surface, encoding: 'utf8' })
  .split('\n').filter(Boolean)
  .map((file) => ({ file, html: fs.readFileSync(path.join(surface, file), 'utf8') }))
  .filter(({ html }) => html.includes('<header class="site-header">'));

function attributes(source) {
  return Object.fromEntries([...source.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map((match) => [match[1], match[2] ?? match[3]]));
}
function elements(html, tag) {
  return [...html.matchAll(new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'g'))]
    .map((match) => ({ attrs: attributes(match[1]), opening: match[1], content: match[2] }));
}
function hasClass(element, name) { return (element.attrs.class || '').split(/\s+/).includes(name); }
function text(html) { return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(); }

const GROUPS = [
  ['instruments', 'Instruments', ['/instrument-0x2f', '/instrument-057']],
  ['human', 'Human', ['https://getchinotto.app/', 'https://heard.probnaya.work/', 'https://fieldwork.probnaya.work/tras-os-montes/']],
  ['objects', 'Objects', ['/instrument-mpa-01', '/frame-37/', '/objects/001', '/objects/probniki']],
];
const ROUTES = ['/lab', '/observations', '/intake'];
const GROUP_DESTINATIONS = GROUPS.flatMap(([, , hrefs]) => hrefs);

function context(file) {
  if (file === 'index.html') return { group: null, link: null };
  if (file === 'instruments.html') return { group: 'instruments', link: null };
  if (/^instrument-(0x2f|057)\.html$/.test(file)) return { group: 'instruments', link: [`/${file.slice(0, -5)}`, 'page'] };
  if (/^instrument-(chinotto|heard)\.html$/.test(file)) return { group: 'human', link: null };
  if (file === 'frame-37/checkout.html') return { group: 'objects', link: ['/frame-37/', 'true'] };
  if (file === 'frame-37/index.html') return { group: 'objects', link: ['/frame-37/', 'page'] };
  if (file === 'instrument-mpa-01.html') return { group: 'objects', link: ['/instrument-mpa-01', 'page'] };
  if (file === 'investigations.html' || file.startsWith('investigations/')) return { group: null, link: ['/investigations', 'page'] };
  if (file === 'objects/index.html') return { group: 'objects', link: null };
  if (file === 'objects/001/index.html') return { group: 'objects', link: ['/objects/001', 'page'] };
  if (file === 'objects/probniki/index.html') return { group: 'objects', link: ['/objects/probniki', 'page'] };
  if (file === 'lab/index.html') return { group: null, link: ['/lab', 'page'] };
  if (file.startsWith('lab/')) return { group: null, link: ['/lab', 'true'] };
  if (file === 'observations.html') return { group: null, link: ['/observations', 'page'] };
  if (/^observations\/\d{3}\/index\.html$/.test(file)) return { group: null, link: ['/observations', 'true'] };
  if (file === 'intake.html') return { group: null, link: ['/intake', 'page'] };
  throw new Error(`No Index context known for ${file}`);
}

test('every public page is covered', () => {
  assert.ok(pages.length >= 17, `${pages.length} pages`);
});

test('theme initializes before styles and has a picker on every surface', () => {
  const standalone = ['instrument-mpa/index.html', 'interior/index.html']
    .map(file => ({ file, html: fs.readFileSync(path.join(surface, file), 'utf8') }));
  for (const { file, html } of [...pages, ...standalone]) {
    const scripts = elements(html, 'script').filter(script => script.attrs.src === '/js/theme.js');
    assert.equal(scripts.length, 1, file);
    assert.doesNotMatch(scripts[0].opening, /\b(?:async|defer|module)\b/, file);
    assert.ok(html.indexOf(scripts[0].opening) < html.search(/<style\b|rel="stylesheet"/), file);
    const headers = elements(html, 'header').filter(h => hasClass(h, 'site-header') || hasClass(h, 'mobile-header'));
    const slots = standalone.some(page => page.file === file) ? [html] : headers.map(h => h.content);
    for (const slot of slots) assert.equal((slot.match(/class="theme-picker"/g) || []).length, 1, file);
  }
});

for (const { file, html } of pages) {
  test(`${file} carries the grouped Index and no bottom bar`, () => {
    assert.doesNotMatch(html, /class="bottom-nav|class="nav-link|class="mobile-lab-link|class="crumb"|data-standing/);
    assert.match(html, /<span class="brand-tag">INDEPENDENT COMPUTATIONAL LABORATORY<\/span>/);
    const toggles = elements(html, 'button').filter(button => hasClass(button, 'index-toggle'));
    assert.equal(toggles.length, 2, 'one control in each header');
    for (const toggle of toggles) {
      assert.equal(toggle.attrs.type, 'button');
      assert.equal(toggle.attrs['aria-expanded'], 'false');
      assert.equal(toggle.attrs['aria-controls'], 'site-index');
    }

    const panels = elements(html, 'nav').filter(nav => nav.attrs.id === 'site-index');
    assert.equal(panels.length, 1, 'one Index panel');
    const panel = panels[0];
    assert.ok(hasClass(panel, 'site-index'));
    assert.equal(panel.attrs['aria-label'], 'Index');
    assert.match(panel.opening, /\bhidden(?:\s|$)/);
    const links = elements(panel.content, 'a');
    const probniki = links.find(link => link.attrs.href === '/objects/probniki');
    assert.ok(probniki, 'link to the Probniki collection');
    assert.equal(text(probniki.content), 'Probniki');
    assert.equal(probniki.attrs['aria-haspopup'], undefined, 'Index navigates directly to the collection');
    assert.equal(probniki.attrs['aria-controls'], undefined, 'only the corner button controls the dialog');
    const registerVisible = ['index.html', 'lab/index.html', 'investigations.html'].includes(file)
      || file.startsWith('investigations/');
    const routes = registerVisible ? ['/investigations', ...ROUTES] : ROUTES;
    assert.deepEqual(links.map(link => link.attrs.href), [...GROUP_DESTINATIONS, ...routes], 'all direct destinations in reading order');
    assert.deepEqual(links.filter(link => hasClass(link, 'index-route')).map(link => link.attrs.href), routes);
    assert.ok(hasClass(links.find(link => link.attrs.href === '/intake'), 'action'));
    assert.doesNotMatch(panel.content, /Naturalista|index-space/, 'no unrelated credit or superseded split layout');

    const groupLabels = elements(panel.content, 'span').filter(span => hasClass(span, 'index-group')).map(span => text(span.content));
    assert.deepEqual(groupLabels, ["THE LABORATORY'S OWN WORK", 'ARRIVES FROM OUTSIDE']);
    const groups = elements(panel.content, 'section').filter(section => hasClass(section, 'index-section'));
    assert.equal(groups.length, GROUPS.length);
    groups.forEach((group, index) => {
      const [family, title, hrefs] = GROUPS[index];
      const titleId = `index-${family}-title`;
      assert.equal(group.attrs['aria-labelledby'], titleId, 'each group has an accessible name');
      const headings = elements(group.content, 'h2');
      assert.equal(headings.length, 1);
      assert.equal(headings[0].attrs.id, titleId);
      assert.equal(text(headings[0].content), title);
      assert.equal(elements(headings[0].content, 'a').length, 0, 'a group is a label, not an invented destination');
      assert.deepEqual(elements(group.content, 'a').map(link => link.attrs.href), hrefs, `${title} contains its own works`);
    });

    const current = context(file);
    const markedGroups = groups.filter(group => group.attrs['aria-current']);
    assert.deepEqual(markedGroups.map(group => [group.attrs['aria-labelledby'], group.attrs['aria-current']]),
      current.group ? [[`index-${current.group}-title`, 'true']] : []);
    const markedLinks = links.filter(link => link.attrs['aria-current']);
    assert.deepEqual(markedLinks.map(link => [link.attrs.href, link.attrs['aria-current']]), current.link ? [current.link] : []);

    const positions = elements(html, 'span').filter(span => hasClass(span, 'pos'));
    assert.equal(positions.length, file === 'index.html' ? 0 : 2, 'both headers state context, except at home');
    assert.match(html, /<a href="mailto:mail@probnaya\.work">mail@probnaya\.work<\/a>/);
  });
}

test('the Objects workshop and sitemap link to the canonical Probniki page', () => {
  const route = '/objects/probniki';
  const workshop = fs.readFileSync(path.join(surface, 'objects/index.html'), 'utf8');
  const main = elements(workshop, 'main').find(el => hasClass(el, 'workshop'));
  assert.ok(main, 'Objects workshop');
  assert.ok(elements(main.content, 'a').some(a => a.attrs.href === route),
    'Probniki is reachable from the workshop itself');
  const sitemap = fs.readFileSync(path.join(surface, 'sitemap.xml'), 'utf8');
  assert.equal(elements(sitemap, 'loc').filter(loc => loc.content === 'https://probnaya.work' + route).length, 1);
});

test('the Probniki page shares its canonical URL and 1200 × 630 image', () => {
  const html = fs.readFileSync(path.join(surface, 'objects/probniki/index.html'), 'utf8');
  const url = 'https://probnaya.work/objects/probniki';
  const image = 'assets/og-probniki-1200x630.png';
  const links = [...html.matchAll(/<link\b([^>]*)>/g)].map(m => attributes(m[1]));
  assert.deepEqual(links.filter(link => link.rel === 'canonical').map(link => link.href), [url]);
  const tags = [...html.matchAll(/<meta\b([^>]*)>/g)].map(m => attributes(m[1]));
  const meta = Object.fromEntries(tags.map(tag => [tag.property || tag.name, tag.content]));
  assert.equal(meta['og:url'], url);
  assert.equal(meta['og:image:width'], '1200');
  assert.equal(meta['og:image:height'], '630');
  assert.equal(meta['twitter:card'], 'summary_large_image');
  for (const card of ['og', 'twitter']) {
    assert.match(meta[card + ':title'], /Probniki/i);
    assert.ok(meta[card + ':description']?.trim(), card + ' description');
    assert.equal(meta[card + ':image'], 'https://probnaya.work/' + image);
    assert.ok(meta[card + ':image:alt']?.trim(), card + ' image description');
  }
  assert.equal(meta['og:image:alt'], meta['twitter:image:alt']);
  const png = fs.readFileSync(path.join(surface, image));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});

test('the homepage presents the five latest investigations in register order', () => {
  const home = pages.find(page => page.file === 'index.html').html;
  const register = pages.find(page => page.file === 'investigations.html').html;
  const entries = elements(register, 'article').filter(entry => hasClass(entry, 'inv-entry'));
  const section = elements(home, 'section').find(section => section.attrs.id === 'investigations');
  const cards = elements(section.content, 'article');
  const route = entry => elements(entry.content, 'a')[0].attrs.href;
  const date = entry => elements(entry.content, 'time')[0].attrs.datetime;
  const latest = entries.slice(0, 5);
  assert.deepEqual(cards.map(route), latest.map(route));
  assert.deepEqual(cards.map(date), latest.map(date));
  const links = elements(section.content, 'a');
  assert.ok(links.some(link => link.attrs.href === '/investigations'));
  assert.equal(links.find(link => link.attrs.id === 'reading-link').attrs.href, route(latest[0]));
});

test('published investigations have a register link, a matching page and a sitemap entry', () => {
  const register = pages.find(page => page.file === 'investigations.html').html;
  const entries = elements(register, 'article').filter(article => hasClass(article, 'inv-entry'));
  const links = entries.map(entry => elements(entry.content, 'a')[0].attrs.href);
  assert.ok(links.includes('/investigations/the-task-is-not-the-session'));
  assert.ok(links.includes('/investigations/attention-as-autonomy'));
  const published = pages.filter(({ file }) => file.startsWith('investigations/'));
  assert.deepEqual([...links].sort(), published.map(({ file }) => `/${file.slice(0, -5)}`).sort());
  const sitemap = fs.readFileSync(path.join(surface, 'sitemap.xml'), 'utf8');
  const origin = 'https://probnaya.work';
  assert.deepEqual(elements(sitemap, 'loc').map(loc => loc.content)
    .filter(url => url === `${origin}/investigations` || url.startsWith(`${origin}/investigations/`))
    .sort(), [`${origin}/investigations`, ...links.map(route => origin + route)].sort());
  for (const route of links) {
    const page = pages.find(({ file }) => file === `${route.slice(1)}.html`);
    assert.ok(page, `${route} has a published page`);
    assert.ok(page.html.includes(`<link rel="canonical" href="${origin}${route}">`));
  }
  const { redirects } = JSON.parse(fs.readFileSync(path.join(surface, 'vercel.json'), 'utf8'));
  assert.ok(!redirects.some(redirect => redirect.source === '/investigations'));
  assert.deepEqual(redirects.find(redirect => redirect.source === '/record'), {
    source: '/record', destination: '/lab', permanent: false,
  });
});

test('an Observation sheet never shows its archival number as a position', () => {
  for (const { file, html } of pages.filter(page => /^observations\/\d{3}\//.test(page.file))) {
    const positions = elements(html, 'span').filter(span => hasClass(span, 'pos'));
    for (const position of positions) assert.doesNotMatch(text(position.content), /\d/, file);
  }
});
