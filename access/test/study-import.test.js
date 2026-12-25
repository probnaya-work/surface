import assert from 'node:assert/strict';
import test from 'node:test';
import { importCurriculum } from '../lib/study-import.js';
import { curricula, findSession } from '../lib/study-curricula.js';
import { studyChange } from '../lib/study.js';

const lesson = (order) => ({
  id: 'test-' + order, order, title: 'Session ' + order, estimated_minutes: 45,
  overview: 'Overview', learning_objectives: ['Objective'],
  lesson_markdown: '## Heading\nParagraph', key_terms: [{ term: 'Term', definition: 'Definition' }],
  readings: [{ source_id: 'source', priority: 'core', guidance: 'Read section' }],
  reflection_prompt: 'Reflect', research_connection: 'Question', completion_guidance: 'Read',
});
const document = {
  schema_version: '1.0',
  curriculum: {
    id: 'test-curriculum', title: 'Test', modules: [{ id: 'module', title: 'Module', order: 1, sessions: [lesson(2), lesson(1)] }],
  },
  sources: [{ id: 'source', title: 'Source', url: 'https://example.test/reading', type: 'textbook', note: 'Citation note' }],
};

test('import preserves stable source identifiers, all material kinds and session order', () => {
  const imported = importCurriculum(document);
  assert.deepEqual(importCurriculum(document), imported);
  const sessions = imported.modules[0].sessions;
  assert.deepEqual(sessions.map(s => s.id), ['test-1', 'test-2']);
  const first = sessions[0];
  assert.deepEqual(first.materials.map(m => m.id), ['overview', 'objectives', 'lesson', 'key-terms', 'reading-source', 'reflection-prompt', 'research-connection', 'completion-guidance']);
  assert.equal(first.materials[2].text, lesson(1).lesson_markdown);
  assert.equal(first.materials[4].url, document.sources[0].url);
  const catalogues = [imported, ...curricula];
  assert.equal(findSession('psychological-perspectives', catalogues).id, 'psychological-perspectives');
  assert.equal(studyChange({ action: 'progress', sessionId: 'test-2', status: 'in_progress', position: '' }, catalogues).sessionId, 'test-2');
  assert.equal(studyChange({ action: 'annotation', sessionId: 'test-1', id: '097815be-126c-415f-9866-e7cc4ae636ee', materialId: 'reading-source', locator: '', body: 'Reflection' }, catalogues).materialId, 'reading-source');
});
