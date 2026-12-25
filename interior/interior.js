// PROBNAYA — Interior.
//
// The holder's relation with PROBNAYA, organised by its state: CURRENT (open
// now), HELD (issued and retained), HISTORY (no longer current), and RELATION
// (standing, representation, Access condition, session).
//
// Nothing renders until Access confirms a session. An absent session returns to
// Access; an unreachable Access says so and never loops. Keys, recovery, and
// ending the session are Access actions reached by link.

import { representation } from '/js/representation.js';

const Relation = window.ProbnayaRelation;
const root = document.documentElement;
const view = document.getElementById('interior-view');
const holderControl = document.querySelector('.holder-control');
const RECHECK_MS = 60_000;
const ESTABLISHMENT_CURRENT_MS = 24 * 60 * 60_000;

let relation = null;
let checkedAt = 0;
let checking = null;

// ---------- small DOM and format helpers ----------

function h(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === false || value === null || value === undefined) continue;
    if (name === 'class') node.className = value;
    else if (name === 'text') node.textContent = value;
    else node.setAttribute(name, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTHS_LONG = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

function toDate(value) {
  const date = new Date(typeof value === 'string' && /^\d{4}\.\d{2}\.\d{2}$/.test(value) ? value.replaceAll('.', '-') : value);
  return Number.isNaN(date.valueOf()) ? null : date;
}

function day(value, long = false) {
  const date = toDate(value);
  if (!date) return '—';
  return `${String(date.getDate()).padStart(2, '0')} ${(long ? MONTHS_LONG : MONTHS)[date.getMonth()]} ${date.getFullYear()}`;
}

function time(value) {
  const date = toDate(value);
  return date ? `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` : '';
}

function isToday(value) {
  const date = toDate(value);
  return Boolean(date) && date.toDateString() === new Date().toDateString();
}

const count = (n) => String(n).padStart(2, '0');

function recentlyEstablished() {
  const date = toDate(relation.establishedAt);
  return Boolean(date) && Date.now() - date.valueOf() < ESTABLISHMENT_CURRENT_MS;
}

function unread() {
  return relation.correspondence.filter((item) => item.unread);
}

function heldCount() {
  return relation.held.length + (relation.portrait ? 1 : 0);
}

// ---------- shared pieces ----------

function pageHeading(kicker, title, aside) {
  return h('header', { class: 'page-heading' },
    h('div', {}, h('p', { class: 'kicker', text: kicker }), h('h1', { tabindex: '-1', text: title })),
    aside ? h('div', { class: 'heading-aside' }, aside) : null);
}

function sectionRule(title, aside, id) {
  return h('header', { class: 'section-rule' },
    h('h2', { id, text: title }),
    aside instanceof Node ? aside : h('span', { text: aside }));
}

function ledger(rows, className = 'ledger') {
  return h('dl', { class: className }, rows.flatMap(([term, value, signal]) => [
    h('dt', { text: term }),
    h('dd', { class: signal ? 'is-signal' : null, text: value }),
  ]));
}

function foot(left, link) {
  return h('footer', { class: 'interior-foot' }, h('span', { text: left }), link);
}

function publicLink(label = 'PUBLIC PROBNAYA →') {
  return h('a', { href: '/', text: label });
}

function condition(label) {
  return h('span', { class: 'condition' }, h('i', { 'aria-hidden': 'true' }), label);
}

// ---------- CURRENT ----------

function establishmentMatter() {
  return h('section', { class: 'primary-matter', 'aria-labelledby': 'matter-title' },
    h('div', { class: 'matter-index' },
      h('span', { class: 'signal-square', 'aria-hidden': 'true' }),
      h('p', { text: 'RELATION' }),
      h('strong', { text: 'ESTABLISHED' }),
      h('span', { text: `${isToday(relation.establishedAt) ? 'TODAY' : day(relation.establishedAt)} · ${time(relation.establishedAt)}` })),
    h('div', { class: 'matter-body' },
      h('p', { class: 'matter-id', text: relation.holder.publicId }),
      h('h2', { id: 'matter-title', text: 'Relation established.' }),
      ledger([
        ['ACCESS', `${count(relation.keys)} ${relation.keys === 1 ? 'KEY' : 'KEYS'}`],
        ['RECOVERY', relation.recovery ? 'ESTABLISHED' : 'NOT ESTABLISHED', !relation.recovery],
        ['REPRESENTATION', relation.portrait ? relation.portrait.issue : 'UNISSUED'],
      ], 'ledger matter-ledger')));
}

function letterMatter(letter) {
  return h('section', { class: 'primary-matter', 'aria-labelledby': 'matter-title' },
    h('div', { class: 'matter-index' },
      h('span', { class: 'signal-square', 'aria-hidden': 'true' }),
      h('p', { text: 'ADDRESSED TO YOU' }),
      h('strong', { text: `${count(unread().length)} UNREAD` }),
      h('span', { text: `RECEIVED ${day(letter.received)} · ${time(letter.received)}` })),
    h('div', { class: 'matter-body' },
      h('p', { class: 'matter-id', text: `${letter.id} · CORRESPONDENCE` }),
      h('h2', { id: 'matter-title', text: letter.title }),
      letter.deck ? h('p', { class: 'matter-deck', text: letter.deck }) : null,
      letter.excerpt ? h('blockquote', { class: 'matter-excerpt', text: `“${letter.excerpt}”` }) : null,
      h('a', { class: 'text-action', href: `#correspondence/${letter.slug}`, text: 'READ CORRESPONDENCE →' })));
}

function nothingOpen() {
  return h('section', { class: 'condition-block', 'aria-labelledby': 'condition-title' },
    h('div', {},
      h('p', { class: 'matter-id', text: 'CURRENT CONDITION' }),
      h('h2', { id: 'condition-title', text: 'Nothing open.' })),
    ledger([
      ['CORRESPONDENCE', 'NONE UNREAD'],
      ['INVESTIGATIONS', 'NONE OPEN'],
    ]));
}

function openMatter() {
  const open = relation.investigations;
  return h('section', { class: 'open-matter', 'aria-labelledby': 'open-title' },
    sectionRule('OPEN BETWEEN US', open.length ? `${count(open.length)} ${open.length === 1 ? 'INVESTIGATION' : 'INVESTIGATIONS'}` : 'NOTHING OPEN', 'open-title'),
    open.map((item) => h('a', { class: 'work-row', href: `#investigation/${item.slug}` },
      h('span', { class: 'row-id', text: item.id }),
      h('span', { class: 'row-title' }, h('strong', { text: item.title }), h('small', { text: item.summary })),
      h('span', { class: 'row-state', text: item.state }),
      h('span', { class: 'row-arrow', 'aria-hidden': 'true', text: '→' }))));
}

function current() {
  const letters = unread();
  const summary = h('a', { class: 'relation-summary', href: '#relation' },
    h('span', { text: isToday(relation.establishedAt) ? 'RELATION ESTABLISHED TODAY' : `RELATION ESTABLISHED ${day(relation.establishedAt)}` }),
    h('strong', { text: 'ACTIVE' }));
  const body = [];
  if (letters.length) body.push(letterMatter(letters[0]));
  else if (recentlyEstablished() && !relation.investigations.length) body.push(establishmentMatter());
  else if (!relation.investigations.length) body.push(nothingOpen());
  if (letters.length || relation.investigations.length || recentlyEstablished()) body.push(openMatter());
  body.push(studyEntry());
  return h('div', { class: 'interior-page current-page' },
    pageHeading(`${relation.holder.publicId} · ${day(new Date(), true)}`, 'Current', summary),
    body,
    foot(`${relation.holder.publicId} · RELATION ACTIVE`, publicLink('CONTINUE THROUGH PUBLIC PROBNAYA →')));
}

// ---------- HELD ----------

const TRACES = {
  field: ['M1 23h94M1 36h94M1 49h94', 'M18 10v52M48 10v52M78 10v52', 'M1 10h94v52H1z'],
  lanes: ['M1 15h94M1 29h94M1 43h94M1 57h94', 'M20 15v14h22v14h25v14h18', ''],
};

function trace(kind) {
  const [structure, accent, extent] = TRACES[kind] || TRACES.lanes;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 96 72');
  svg.setAttribute('aria-hidden', 'true');
  for (const [d, className] of [[extent, ''], [structure, ''], [accent, 'trace-accent']]) {
    if (!d) continue;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    if (className) path.setAttribute('class', className);
    svg.append(path);
  }
  return h('span', { class: 'object-trace' }, svg);
}

function portraitObject(portrait, { index = '01', size = 232 } = {}) {
  return h('section', { class: 'held-portrait', 'aria-labelledby': 'portrait-title' },
    sectionRule(`${index} · MACHINE PORTRAIT`, 'REPRESENTATION', null),
    h('div', { class: 'portrait-object' },
      h('figure', { class: 'portrait-figure' },
        representation(portrait, size, 'representation plate'),
        h('figcaption', {}, h('span', { text: 'PORTRAIT · CONCENTRIC' }), h('span', { class: 'is-signal', text: `FIDUCIAL COL ${portrait.cell[0]} · ROW ${portrait.cell[1]}` }))),
      h('div', { class: 'portrait-provenance' },
        h('p', { class: 'object-id', text: portrait.issue }),
        h('h2', { id: 'portrait-title', text: 'Machine Portrait' }),
        ledger([
          ['APPARATUS', portrait.apparatus],
          ['ISSUED', day(portrait.issued)],
          ['MEASUREMENT', '16 × 16 · FIVE LEVELS'],
          ['HOLDER', relation.holder.publicId],
        ]),
        h('a', { class: 'text-action', href: `#object/${portrait.slug}`, text: 'VIEW OBJECT →' }))));
}

function held() {
  const total = heldCount();
  const aside = h('p', { class: 'heading-count', text: `${count(total)} ${total === 1 ? 'OBJECT' : 'OBJECTS'}` });
  const body = [];
  if (!total) {
    body.push(h('section', { class: 'condition-block', 'aria-labelledby': 'condition-title' },
      h('div', {}, h('p', { class: 'matter-id', text: 'ISSUED TO THIS RELATION' }), h('h2', { id: 'condition-title', text: 'Nothing issued.' })),
      ledger([['OBJECTS', '00'], ['REPRESENTATION', 'UNISSUED']])));
  } else {
    if (relation.portrait) body.push(portraitObject(relation.portrait));
    if (relation.held.length) {
      const offset = relation.portrait ? 1 : 0;
      body.push(h('section', { class: 'held-register', 'aria-label': 'Other issued objects' },
        sectionRule(relation.portrait ? 'ALSO HELD' : 'ISSUED OBJECTS', `${count(relation.held.length)}`),
        h('ol', {}, relation.held.map((item, i) => h('li', { class: 'held-row' },
          h('span', { class: 'held-number', text: count(i + 1 + offset) }),
          trace(item.trace),
          h('span', { class: 'held-id' }, item.id, h('small', { text: day(item.issued) })),
          h('span', { class: 'held-title' }, item.title, h('small', { text: item.form })),
          h('span', { class: 'held-state', text: 'ISSUED' }))))));
    }
  }
  return h('div', { class: 'interior-page held-page' },
    pageHeading(`${relation.holder.publicId} · ISSUED AND RETAINED`, 'Held', aside),
    body,
    foot(`${count(total)} ${total === 1 ? 'OBJECT' : 'OBJECTS'} HELD`, h('a', { href: '#history', text: 'HISTORY →' })));
}

// ---------- HISTORY ----------

function historyView() {
  // Newest first by calendar day; the establishment of the relation precedes
  // anything else that happened on its day.
  const dayOf = (event) => toDate(event.date)?.toISOString().slice(0, 10) || '';
  const events = [
    ...relation.history,
    { date: relation.establishedAt, id: relation.holder.publicId, title: 'Relation established', state: 'ACTIVE', origin: true },
  ].sort((a, b) => dayOf(b).localeCompare(dayOf(a)) || Number(Boolean(a.origin)) - Number(Boolean(b.origin)));
  return h('div', { class: 'interior-page history-page' },
    pageHeading(`${relation.holder.publicId} · NO LONGER CURRENT`, 'History', h('p', { class: 'heading-count', text: `${count(events.length)} ${events.length === 1 ? 'EVENT' : 'EVENTS'}` })),
    h('ol', { class: 'history-list' }, events.map((event) => h('li', {},
      h('time', { datetime: toDate(event.date)?.toISOString().slice(0, 10), text: day(event.date) }),
      h('span', { text: event.id }),
      h('strong', { text: event.title }),
      h('em', { text: event.state })))),
    foot(`ESTABLISHED ${day(relation.establishedAt)}`, publicLink()));
}

// ---------- RELATION ----------

function relationView() {
  const portrait = relation.portrait;
  const letters = relation.correspondence.length;
  return h('div', { class: 'interior-page relation-page', 'data-title': 'Relation' },
    pageHeading('RELATION', relation.holder.publicId, condition('ACTIVE')),
    h('div', { class: 'relation-layout' },
      h('div', { class: 'relation-identity' },
        h('section', { class: 'relation-representation', 'aria-labelledby': 'representation-title' },
          representation(portrait, 176, 'representation plate'),
          h('div', {},
            h('h2', { id: 'representation-title', class: 'label', text: 'REPRESENTATION' }),
            h('p', { class: 'statement', text: portrait ? portrait.issue : 'UNISSUED' }),
            portrait ? h('p', { class: 'statement is-quiet', text: `MACHINE PORTRAIT · ISSUED ${day(portrait.issued)}` }) : null,
            portrait ? h('a', { class: 'text-action', href: `#object/${portrait.slug}`, text: 'HELD OBJECT →' }) : null)),
        h('section', { class: 'relation-standing', 'aria-labelledby': 'standing-title' },
          h('h2', { id: 'standing-title', class: 'label', text: 'STANDING' }),
          ledger([
            ['ESTABLISHED', day(relation.establishedAt)],
            ['CORRESPONDENCE', letters ? `${count(letters)}${unread().length ? ` · ${count(unread().length)} UNREAD` : ''}` : '00'],
            ['HELD', `${count(heldCount())} ${heldCount() === 1 ? 'OBJECT' : 'OBJECTS'}`],
            ['INVESTIGATIONS', relation.investigations.length ? `${count(relation.investigations.length)} OPEN` : '00'],
          ]))),
      h('div', { class: 'relation-authority' },
        h('section', { class: 'relation-access', 'aria-labelledby': 'access-title' },
          h('h2', { id: 'access-title', class: 'label', text: 'ACCESS' }),
          h('p', { class: 'statement', text: `${count(relation.keys)} ${relation.keys === 1 ? 'KEY' : 'KEYS'}` }),
          h('p', { class: `statement${relation.recovery ? '' : ' is-signal'}`, text: relation.recovery ? 'RECOVERY ESTABLISHED' : 'RECOVERY NOT ESTABLISHED' }),
          h('p', { class: 'statement is-quiet', text: `LAST ENTRY ${day(relation.lastVerifiedAt)} · ${time(relation.lastVerifiedAt)}` }),
          h('a', { class: 'line-action', href: Relation.access.record }, h('span', { text: 'OPEN ACCESS' }), h('span', { text: '→' }))),
        h('section', { class: 'relation-session', 'aria-labelledby': 'session-title' },
          h('h2', { id: 'session-title', class: 'label', text: 'SESSION' }),
          h('a', { class: 'line-action', href: '/' }, h('span', { text: 'PUBLIC PROBNAYA' }), h('span', { text: 'REMAIN RECOGNIZED →' })),
          h('a', { class: 'line-action is-quiet', href: Relation.access.end }, h('span', { text: 'END SESSION' }), h('span', { text: 'ACCESS →' }))))));
}

// ---------- detail views ----------

function detail(back, kicker, title, state, ...body) {
  return h('article', { class: 'interior-page detail-page' },
    h('a', { class: 'back-action', href: `#${back}`, text: `← ${back.toUpperCase()}` }),
    h('header', { class: 'detail-heading' },
      h('div', {}, h('p', { class: 'kicker', text: kicker }), h('h1', { tabindex: '-1', text: title })),
      condition(state)),
    body);
}

function correspondence(slug) {
  const letter = relation.correspondence.find((item) => item.slug === slug && item.body);
  if (!letter) return null;
  const enclosure = relation.investigations.find((item) => item.slug === letter.enclosure);
  return detail('current', `${letter.id} · CORRESPONDENCE`, letter.title, 'RECEIVED',
    h('div', { class: 'reading-layout' },
      h('aside', { class: 'detail-meta' }, ledger([['RECEIVED', day(letter.received)], ['TO', relation.holder.publicId], ['FROM', 'PROBNAYA'], ['FORM', 'LETTER']])),
      h('div', { class: 'letter' },
        h('div', { class: 'letter-head' }, h('span', { text: 'PROBNAYA / CORRESPONDENCE' }), h('span', { text: letter.id })),
        letter.body.map((paragraph) => h('p', { text: paragraph })),
        h('p', { class: 'signoff' }, 'PROBNAYA', h('br'), day(letter.received, true)),
        enclosure ? h('a', { class: 'enclosure', href: `#investigation/${enclosure.slug}` }, h('span', { text: `ENCLOSURE · ${enclosure.id}` }), h('span', { text: 'OPEN →' })) : null)));
}

function investigation(slug) {
  const item = relation.investigations.find((entry) => entry.slug === slug);
  if (!item) return null;
  return detail('current', `${item.id} · COMMISSIONED INVESTIGATION`, item.title, item.state,
    h('div', { class: 'reading-layout' },
      h('aside', { class: 'detail-meta' }, ledger([['ACCEPTED', day(item.accepted)], ['RELATION', relation.holder.publicId], ['DISCLOSURE', item.disclosure], ['FIELD NOTES', count(item.notes.length)]])),
      h('div', { class: 'investigation-body' },
        h('p', { class: 'lede', text: item.question }),
        h('section', {}, sectionRule('CURRENT FINDING', ''), h('p', { text: item.finding })),
        h('section', {}, sectionRule('AVAILABLE TO THIS RELATION', 'BEFORE DISCLOSURE'),
          item.notes.map((note) => h('div', { class: 'field-note' }, h('span', { text: `${note.id} · ${day(note.date)}` }), h('strong', { text: note.title })))))));
}

function object(slug) {
  const portrait = relation.portrait;
  if (!portrait || portrait.slug !== slug) return null;
  return detail('held', `${portrait.issue} · ISSUED OBJECT`, 'Machine Portrait', 'HELD',
    h('div', { class: 'object-layout' },
      h('figure', { class: 'portrait-figure is-large' },
        representation(portrait, 448, 'representation plate'),
        h('figcaption', {}, h('span', { text: 'PORTRAIT · CONCENTRIC · MEASURED' }), h('span', { class: 'is-signal', text: `FIDUCIAL COL ${portrait.cell[0]} · ROW ${portrait.cell[1]}` }))),
      h('div', { class: 'object-copy' },
        h('p', { class: 'lede', text: `One fixed measurement, issued through ${portrait.apparatus}.` }),
        ledger([
          ['ISSUE', portrait.issue],
          ['ISSUED', day(portrait.issued)],
          ['APPARATUS', portrait.apparatus],
          ['DERIVATION', portrait.derivation],
          ['MEASUREMENT', '16 × 16 · FIVE LEVELS'],
          ['POPULATIONS', portrait.populations.join(' / ')],
          ['HOLDER', relation.holder.publicId],
        ]),
        h('section', { class: 'representations' },
          sectionRule('ISSUED REPRESENTATIONS', '03'),
          ['PORTRAIT', 'RECORD', 'MARKS'].map((name, i) => h('p', {}, h('span', { text: `${count(i + 1)} · ${name}` }), h('span', { text: 'ISSUED' })))))));
}

// ---------- STUDY (a personal practice reached through CURRENT) ----------

function studyEntry() {
  return h('section', { class: 'open-matter', 'aria-label': 'Personal practice' },
    sectionRule('PERSONAL PRACTICE', 'PRIVATE'),
    studyRow('#study', 'STUDY', 'Study', 'Curricula, sessions and reflections', 'OPEN'));
}

function studyRow(href, id, title, summary, state) {
  return h('a', { class: 'work-row', href },
    h('span', { class: 'row-id', text: id }),
    h('span', { class: 'row-title' }, h('strong', { text: title }), summary && h('small', { text: summary })),
    h('span', { class: 'row-state', text: state }),
    h('span', { class: 'row-arrow', 'aria-hidden': 'true', text: '→' }));
}

function studyPath(curriculum, session) {
  return '#study/' + curriculum.id + (session ? '/' + session.id : '');
}

function curriculumSessions(curriculum) {
  return curriculum.modules.flatMap((module) => module.sessions);
}

function studyProgress(data, session) {
  return data.progress.find((record) => record.sessionId === session.id);
}

function progressLabel(record) {
  return record?.status === 'complete' ? 'COMPLETE' : record ? 'IN PROGRESS' : 'NOT STARTED';
}

function resumeSession(data, curriculum) {
  const sessions = curriculumSessions(curriculum);
  // Progress is already ordered by last saved activity.
  const active = data.progress.find((record) => record.status === 'in_progress' && sessions.some((session) => session.id === record.sessionId));
  return active ? sessions.find((session) => session.id === active.sessionId)
    : sessions.find((session) => studyProgress(data, session)?.status !== 'complete');
}

async function studyRequest({ sessionId, change, csrf } = {}) {
  const endpoint = new URL('/api/study', Relation.access.entry);
  if (sessionId) endpoint.searchParams.set('session', sessionId);
  const response = await fetch(endpoint, {
    credentials: 'include', mode: 'cors', cache: 'no-store',
    ...(change ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-PROBNAYA-STUDY-CSRF': csrf }, body: JSON.stringify(change) } : {}),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) {
    const error = new Error('Study request failed');
    error.status = response.status;
    throw error;
  }
  return result.study;
}

async function readStudy(holderId, sessionId) {
  let data;
  try {
    data = await studyRequest({ sessionId });
  } catch (error) {
    if (error.status !== 401) throw error;
    // Access can rotate the session in another browser tab during a read.
    await new Promise((resolve) => setTimeout(resolve, 350));
    data = await studyRequest({ sessionId });
  }
  if (relation?.holder.publicId !== holderId) throw new Error('View changed');
  if (data.holder.publicId !== holderId) {
    // Never reveal a response issued after a different holder presented a key.
    withdraw();
    await verify({ initial: true });
    throw new Error('Holder changed');
  }
  return data;
}

async function saveStudy(holderId, change, form) {
  // Obtain authority for this exact holder immediately before each write.
  // A token from this endpoint cannot authorize Access management actions.
  const data = await readStudy(holderId);
  if (!form.isConnected || relation?.holder.publicId !== holderId) throw new Error('View changed');
  await studyRequest({ change, csrf: data.csrf });
}

async function studyFailure(error, message) {
  if (error.status === 401) await verify();
  if (message.isConnected) message.textContent = error.status === 429
    ? 'Please wait before trying again.'
    : 'Unable to save. Your input is still here. Try again.';
}

function studyHome(data) {
  return [
    pageHeading(relation.holder.publicId + ' · PERSONAL PRACTICE', 'Study', condition('PRIVATE')),
    h('p', { class: 'study-intro', text: 'Learning into reflection, knowledge and research.' }),
    sectionRule('CURRICULA', count(data.curricula.length)),
    data.curricula.map((curriculum) => {
      const sessions = curriculumSessions(curriculum);
      const completed = sessions.filter((session) => studyProgress(data, session)?.status === 'complete').length;
      return studyRow(studyPath(curriculum), 'PROGRAMME', curriculum.title, curriculum.description, count(completed) + ' / ' + count(sessions.length) + ' COMPLETE');
    }),
    foot('HOLDER-PRIVATE · SELF-PACED', h('a', { href: '#current', text: '← CURRENT' })),
  ];
}

function studyCurriculum(data, curriculum) {
  const sessions = curriculumSessions(curriculum);
  const resume = resumeSession(data, curriculum);
  const completed = sessions.filter((session) => studyProgress(data, session)?.status === 'complete').length;
  return [
    h('a', { class: 'back-action', href: '#study', text: '← STUDY' }),
    pageHeading('STUDY · PREPARATORY PROGRAMME', curriculum.title, condition(count(completed) + ' / ' + count(sessions.length) + ' COMPLETE')),
    curriculum.subtitle && h('p', { class: 'statement', text: curriculum.subtitle }),
    h('p', { class: 'study-intro', text: curriculum.description }),
    curriculum.learningApproach?.guidance && h('p', { class: 'study-intro', text: curriculum.learningApproach.guidance }),
    resume && h('a', { class: 'line-action study-resume', href: studyPath(curriculum, resume) },
      h('span', { text: (studyProgress(data, resume) ? 'RESUME · ' : 'CONTINUE · ') + resume.title }), h('span', { text: '→' })),
    curriculum.modules.map((module, index) => h('section', { class: 'study-module' },
      sectionRule(count(index + 1) + ' · ' + module.title, count(module.sessions.length) + ' SESSIONS'),
      module.sessions.map((session, sessionIndex) => studyRow(studyPath(curriculum, session),
        session.order ? count(session.order) : count(index + 1) + '.' + count(sessionIndex + 1), session.title, null, progressLabel(studyProgress(data, session)))))),
    foot('PROGRESS BELONGS TO THIS HOLDER', h('a', { href: '#study', text: '← STUDY' })),
  ];
}

function studyProgressForm(data, session) {
  const holderId = data.holder.publicId;
  const record = studyProgress(data, session);
  const state = h('p', { class: 'statement is-signal', text: progressLabel(record) });
  const status = h('select', { name: 'status', 'aria-label': 'Session state' },
    h('option', { value: 'in_progress', text: 'In progress' }),
    h('option', { value: 'complete', text: 'Complete' }));
  status.value = record?.status || 'in_progress';
  const position = h('textarea', { name: 'position', rows: 4, maxlength: 500, placeholder: 'Reading, page, or next step' }, record?.position || '');
  const feedback = h('p', { class: 'study-feedback', role: 'status' });
  const button = h('button', { type: 'submit', class: 'line-action' }, h('span', { text: 'SAVE PROGRESS' }), h('span', { text: '→' }));
  const form = h('form', { class: 'study-form' },
    h('h2', { class: 'label', text: 'PROGRESS' }), state,
    h('label', {}, 'Session state', status),
    h('label', {}, 'Resume point', position),
    button, feedback);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    feedback.textContent = 'Saving…';
    const change = { action: 'progress', sessionId: session.id, status: status.value, position: position.value };
    try {
      await saveStudy(holderId, change, form);
      state.textContent = progressLabel(change);
      feedback.textContent = 'Progress saved.';
    } catch (error) {
      await studyFailure(error, feedback);
    } finally { button.disabled = false; }
  });
  return form;
}

function annotationList(session, records) {
  return records.length ? records.map((record) => h('article', { class: 'study-annotation' },
    h('p', { class: 'label', text: 'PERSONAL REFLECTION · ' + day(record.createdAt) + ' · ' + time(record.createdAt) }),
    h('p', { class: 'study-source', text: session.materials.find((material) => material.id === record.materialId)?.title || record.materialId }),
    record.locator && h('p', { class: 'study-source', text: record.locator }),
    h('p', { class: 'study-note', text: record.body })))
    : [h('p', { class: 'study-muted', text: 'No reflections recorded for this session.' })];
}

function studyAnnotations(data, session) {
  const holderId = data.holder.publicId;
  const list = h('div', {}, annotationList(session, data.annotations));
  const material = h('select', { name: 'material', 'aria-label': 'Material' }, session.materials.map((item) => h('option', { value: item.id, text: item.title })));
  const locator = h('input', { name: 'locator', type: 'text', maxlength: 500, placeholder: 'Citation, page, or passage' });
  const note = h('textarea', { name: 'annotation', rows: 6, maxlength: 4000, required: true });
  const feedback = h('p', { class: 'study-feedback', role: 'status' });
  const button = h('button', { type: 'submit', class: 'line-action' }, h('span', { text: 'RECORD REFLECTION' }), h('span', { text: '→' }));
  const form = h('form', { class: 'study-form' },
    h('label', {}, 'Material', material),
    h('label', {}, 'Source or location (optional)', locator),
    h('label', {}, 'Personal reflection', note),
    button, feedback);
  let pending = null;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!note.value.trim()) { feedback.textContent = 'Enter a reflection.'; return; }
    const change = { action: 'annotation', sessionId: session.id, materialId: material.value, locator: locator.value, body: note.value };
    const signature = JSON.stringify(change);
    if (pending?.signature !== signature) pending = { signature, id: crypto.randomUUID() };
    button.disabled = true;
    feedback.textContent = 'Recording…';
    try {
      await saveStudy(holderId, { ...change, id: pending.id }, form);
      pending = null;
      if (note.value === change.body && locator.value === change.locator && material.value === change.materialId) {
        note.value = '';
        locator.value = '';
      }
      feedback.textContent = 'Reflection recorded.';
    } catch (error) {
      await studyFailure(error, feedback);
      button.disabled = false;
      return;
    }
    try {
      const latest = await readStudy(holderId, session.id);
      if (list.isConnected) list.replaceChildren(...annotationList(session, latest.annotations));
    } catch (error) {
      if (error.status === 401) await verify();
      if (feedback.isConnected) feedback.textContent = 'Reflection recorded. Reopen this session to refresh.';
    } finally { button.disabled = false; }
  });
  return h('section', { class: 'study-reflections' },
    sectionRule('ANNOTATIONS', 'PERSONAL REFLECTIONS'),
    list,
    form);
}

function studyMaterialBody(material) {
  const body = material.format === 'markdown'
    ? material.text.split(/\n\n+/).flatMap((block) => {
        if (block.startsWith('## ')) {
          const [heading, ...lines] = block.split('\n');
          return [h('h3', { text: heading.slice(3) }), lines.length ? h('p', { text: lines.join('\n') }) : null];
        }
        // The imported lessons use emphasis only for an academic English label.
        const emphasis = block.match(/^\*\*([^*]+)\*\*(.*)$/s);
        return emphasis ? h('p', {}, h('strong', { text: emphasis[1] }), emphasis[2]) : h('p', { text: block });
      })
    : material.format === 'list'
      ? h('ul', {}, material.text.split('\n').map((line) => h('li', { text: line })))
      : h('p', { text: material.text });
  return [
    body,
    material.sourceNote && h('p', { class: 'study-source', text: material.sourceNote }),
    material.url && new URL(material.url).protocol === 'https:' && h('a', {
      class: 'text-action', href: material.url, target: '_blank', rel: 'noopener noreferrer',
      text: 'OPEN READING →',
    }),
  ].flat().filter(Boolean);
}

function studySessionPage(data, curriculum, session) {
  const module = curriculum.modules.find((item) => item.sessions.some((entry) => entry.id === session.id));
  const sessions = curriculumSessions(curriculum);
  const index = sessions.findIndex((entry) => entry.id === session.id);
  const next = sessions[index + 1];
  return [
    h('a', { class: 'back-action', href: studyPath(curriculum), text: '← CURRICULUM' }),
    h('header', { class: 'detail-heading' },
      h('div', {}, h('p', { class: 'kicker', text: module.title.toUpperCase() + ' · SESSION ' + count(index + 1) + (session.estimatedMinutes ? ' · ' + session.estimatedMinutes + ' MIN' : '') }), h('h1', { tabindex: '-1', text: session.title })),
      condition('PRIVATE')),
    h('div', { class: 'reading-layout study-reading' },
      h('div', { class: 'study-materials' },
        session.materials.map((material, index) => h('section', { class: 'study-material' },
          sectionRule(material.title.toUpperCase(), material.priority ? material.priority.toUpperCase() : count(index + 1)),
          studyMaterialBody(material)))),
      h('aside', { class: 'detail-meta study-progress' },
        studyProgressForm(data, session),
        next ? h('a', { class: 'line-action', href: studyPath(curriculum, next) }, h('span', { text: 'NEXT SESSION' }), h('span', { text: '→' }))
          : h('a', { class: 'line-action', href: studyPath(curriculum) }, h('span', { text: 'RETURN TO CURRICULUM' }), h('span', { text: '→' }))),
      studyAnnotations(data, session)),
    foot('STUDY · HOLDER-PRIVATE', h('a', { href: studyPath(curriculum), text: '← CURRICULUM' })),
  ];
}

function studyPage(curriculumId, sessionId) {
  const holderId = relation.holder.publicId;
  const page = h('div', { class: 'interior-page study-page' });
  function show(...children) {
    if (!page.isConnected || relation?.holder.publicId !== holderId) return;
    const focused = document.activeElement === page.querySelector('h1');
    page.replaceChildren(...children.flat(Infinity).filter(Boolean));
    document.title = page.querySelector('h1').textContent + ' — ' + holderId + ' — PROBNAYA';
    if (focused) page.querySelector('h1').focus({ preventScroll: true });
  }
  async function load() {
    try {
      const data = await readStudy(holderId, sessionId);
      if (!page.isConnected || relation?.holder.publicId !== holderId) return;
      const curriculum = data.curricula.find((item) => item.id === curriculumId);
      const session = curriculum && curriculumSessions(curriculum).find((item) => item.id === sessionId);
      if (!curriculumId) show(studyHome(data));
      else if (session) show(studySessionPage(data, curriculum, session));
      else if (curriculum && !sessionId) show(studyCurriculum(data, curriculum));
      else show(pageHeading('STUDY', 'Record unavailable'), h('a', { class: 'line-action', href: '#study', text: 'RETURN TO STUDY →' }));
    } catch (error) {
      if (error.status === 401) await verify();
      const retry = h('button', { type: 'button', class: 'line-action' }, h('span', { text: 'TRY AGAIN' }), h('span', { text: '→' }));
      retry.addEventListener('click', () => { retry.disabled = true; load(); });
      show(pageHeading('STUDY', 'Study unavailable'), retry,
        h('a', { class: 'line-action', href: '#current', text: 'RETURN TO CURRENT →' }));
    }
  }
  page.append(pageHeading('PERSONAL PRACTICE', 'Study', condition('PRIVATE')), h('p', { class: 'study-muted', role: 'status', text: 'Reading study records…' }));
  load();
  return page;
}

// ---------- routing ----------

const SECTIONS = { current, held, history: historyView, relation: relationView };
const DETAILS = { correspondence, investigation, object };
const OWNER = { correspondence: 'current', investigation: 'current', object: 'held' };

function route() {
  let parts;
  try { parts = decodeURIComponent(location.hash.slice(1)).split('/'); } catch { return null; }
  const [name, slug, sessionId] = parts;
  if (name === 'study' && parts.length <= 3) return { section: 'current', render: () => studyPage(slug, sessionId) };
  if (SECTIONS[name]) return { section: name, render: SECTIONS[name] };
  if (DETAILS[name] && slug) return { section: OWNER[name], render: () => DETAILS[name](slug) };
  return null;
}

function render({ focus = true } = {}) {
  let target = route();
  let page = target?.render();
  if (!page) {
    history.replaceState(null, '', '#current');
    target = route();
    page = target.render();
  }
  view.replaceChildren(page);
  for (const link of document.querySelectorAll('[data-section]')) {
    const active = link.dataset.section === target.section;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const heading = view.querySelector('h1');
  const name = view.firstElementChild?.dataset.title || heading?.textContent || 'Interior';
  document.title = `${name} — ${relation.holder.publicId} — PROBNAYA`;
  scrollTo({ top: 0, behavior: 'instant' });
  if (focus) (heading || view).focus({ preventScroll: true });
}

function renderIdentity() {
  holderControl.querySelector('[data-holder-id]').textContent = relation.holder.publicId;
  holderControl.querySelector('[data-holder-mark]').replaceChildren(representation(relation.portrait, 20, 'representation mark'));
  holderControl.setAttribute('aria-label', `Relation — ${relation.holder.publicId}`);
  holderControl.hidden = false;
}

function unavailable() {
  root.dataset.state = 'unavailable';
  const retry = h('button', { class: 'line-action', type: 'button' }, h('span', { text: 'ASK ACCESS AGAIN' }), h('span', { text: '→' }));
  retry.addEventListener('click', () => verify({ initial: true }));
  view.replaceChildren(h('div', { class: 'interior-page' },
    h('section', { class: 'condition-block is-unavailable', 'aria-labelledby': 'condition-title' },
      h('div', {}, h('p', { class: 'matter-id', text: 'ACCESS.PROBNAYA.WORK' }), h('h1', { id: 'condition-title', tabindex: '-1', text: 'Access unreachable.' })),
      h('div', { class: 'unavailable-actions' }, retry, h('a', { class: 'line-action', href: '/' }, h('span', { text: 'PUBLIC PROBNAYA' }), h('span', { text: '→' }))))));
  view.querySelector('h1').focus({ preventScroll: true });
}

// ---------- session ----------

async function verify({ initial = false } = {}) {
  if (checking) return checking;
  const wasHinted = Relation.hinted();
  checking = (async () => {
    const result = await Relation.read({ force: true });
    checkedAt = Date.now();
    if (result.state === 'absent') {
      root.dataset.state = 'leaving';
      view.replaceChildren();
      location.replace(wasHinted || relation ? Relation.access.expired : Relation.access.entry);
      return false;
    }
    if (result.state === 'unavailable') {
      if (initial || !relation || view.querySelector('.study-page')) { withdraw(); unavailable(); }
      return false;
    }
    const first = !relation || initial || relation.holder.publicId !== result.relation.holder.publicId;
    relation = result.relation;
    root.dataset.state = 'present';
    renderIdentity();
    if (first) render({ focus: false });
    return true;
  })();
  try {
    return await checking;
  } finally {
    checking = null;
  }
}

addEventListener('hashchange', () => {
  if (!relation) return;
  render();
  if (Date.now() - checkedAt > RECHECK_MS) verify();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && relation) verify();
});

// Returning through browser history (for example after ending the session) must
// not show a cached relation before Access has been asked again, so the page is
// emptied as it is hidden and asks again when it is shown.
function withdraw() {
  root.dataset.state = 'verifying';
  relation = null;
  view.replaceChildren();
  holderControl.hidden = true;
  document.title = 'Interior — PROBNAYA';
}

addEventListener('pagehide', (event) => { if (event.persisted) withdraw(); });
addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  withdraw();
  verify({ initial: true });
});

if (!location.hash) history.replaceState(null, '', '#current');
verify({ initial: true });
