// Map an independently authored curriculum to the existing session/material
// catalogue. All supplied content remains in the operator's import document.
export function importCurriculum(document) {
  const { curriculum, sources } = document;
  if (document.schema_version !== '1.0' || !curriculum || !Array.isArray(sources)) {
    throw new Error('Unsupported curriculum format');
  }
  const sourceById = new Map(sources.map((source) => [source.id, source]));
  if (sourceById.size !== sources.length) throw new Error('Duplicate source ID');
  const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const ids = new Set();
  const stableId = (id) => {
    if (typeof id !== 'string' || !slug.test(id) || ids.has(id)) throw new Error('Invalid or duplicate catalogue ID');
    ids.add(id);
    return id;
  };
  stableId(curriculum.id);
  const material = (id, title, text, more = {}) => ({ id, title, text, ...more });
  const sequence = [...curriculum.modules].sort((a, b) => a.order - b.order);
  let order = 0;
  const modules = sequence.map((module, index) => {
    if (module.order !== index + 1) throw new Error('Unexpected module order');
    return {
      id: stableId(module.id), title: module.title, order: module.order, description: module.description,
      sessions: [...module.sessions].sort((a, b) => a.order - b.order).map((session) => {
        if (session.order !== ++order) throw new Error('Unexpected session order');
        const readings = session.readings.map((reading) => {
          const source = sourceById.get(reading.source_id);
          if (!source || !slug.test(source.id) || new URL(source.url).protocol !== 'https:') throw new Error('Invalid reading source');
          return material('reading-' + source.id, source.title, reading.guidance, {
            url: source.url, priority: reading.priority, sourceId: source.id, sourceType: source.type, sourceNote: source.note,
          });
        });
        if (new Set(readings.map((reading) => reading.id)).size !== readings.length) throw new Error('Duplicate session reading');
        return {
          id: stableId(session.id), order: session.order, title: session.title,
          estimatedMinutes: session.estimated_minutes,
          materials: [
            material('overview', 'Overview', session.overview),
            material('objectives', 'Learning objectives', session.learning_objectives.join('\n'), { format: 'list' }),
            material('lesson', 'Lesson', session.lesson_markdown, { format: 'markdown' }),
            material('key-terms', 'Key terms', session.key_terms.map(({ term, definition }) => term + ' — ' + definition).join('\n'), { format: 'list' }),
            ...readings,
            material('reflection-prompt', 'Optional reflection prompt', session.reflection_prompt),
            material('research-connection', 'Research connection', session.research_connection),
            material('completion-guidance', 'Completion guidance', session.completion_guidance),
          ],
        };
      }),
    };
  });
  return {
    id: curriculum.id, title: curriculum.title, subtitle: curriculum.subtitle,
    description: curriculum.description, language: curriculum.language, edition: curriculum.edition,
    mode: curriculum.mode, learningApproach: curriculum.learning_approach, modules, sources,
  };
}
