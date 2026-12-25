// Stable identifiers are independent of module order and display titles.
// This is a preparatory programme, authored for STUDY, not a Warwick syllabus.
const session = (id, title, brief, reading) => ({
  id, title,
  materials: [
    { id: 'brief', title: 'Study brief', text: brief },
    { id: 'reading', title: 'Reading', text: reading },
  ],
});

export const curricula = [{
  id: 'warwick-preparation',
  title: 'Neuroscience and Psychology of Mental Health',
  description: 'Preparation for MSc-level study at Warwick. A self-paced programme in five modules.',
  modules: [
    {
      id: 'psychology', title: 'Foundations of Psychology',
      sessions: [
        session('psychological-perspectives', 'Psychological perspectives', 'Identify the major perspectives used to explain behaviour and mental processes.', 'Select an introductory psychology chapter on competing explanations of behaviour. Record the source and reading position.'),
        session('cognition-and-behaviour', 'Cognition and behaviour', 'Establish a working vocabulary for perception, attention, memory and learning.', 'Select a foundational chapter on cognition and behaviour.'),
      ],
    },
    {
      id: 'neuroscience', title: 'Neuroscience',
      sessions: [
        session('nervous-system', 'The nervous system', 'Build a map of nervous system organization and neural communication.', 'Select an introductory neuroscience chapter on neurons, synapses and systems.'),
        session('brain-and-behaviour', 'Brain and behaviour', 'Explore levels of explanation between neural activity and behaviour.', 'Select an introductory chapter on functional neuroanatomy and behaviour.'),
      ],
    },
    {
      id: 'mental-health', title: 'Mental Health Science',
      sessions: [
        session('mental-health-frameworks', 'Frameworks of mental health', 'Compare ways of conceptualizing mental health and distress.', 'Select an introductory mental health science text on explanatory frameworks.'),
        session('mechanisms-and-interventions', 'Mechanisms and interventions', 'Identify how proposed mechanisms relate to the assessment of interventions.', 'Select a review of a mental health intervention and its proposed mechanisms.'),
      ],
    },
    {
      id: 'research-methods', title: 'Research Methods and Critical Thinking',
      sessions: [
        session('research-design', 'Research design and inference', 'Distinguish research questions, designs and the inferences they support.', 'Select an introductory methods chapter on experimental and observational designs.'),
        session('critical-appraisal', 'Critical appraisal', 'Practice examining a scientific claim, its methods and its limitations.', 'Select one empirical paper and identify its question, evidence and limitations.'),
      ],
    },
    {
      id: 'academic-readiness', title: 'Academic Readiness',
      sessions: [
        session('reading-and-synthesis', 'Academic reading and synthesis', 'Develop a repeatable way to record sources, interpretations and questions.', 'Choose two readings from earlier sessions and compare their claims.'),
        session('research-readiness', 'From learning to research', 'Review the programme for concepts and questions worth developing further.', 'Revisit your reading records and select a question to examine alongside PROBNAYA research.'),
      ],
    },
  ],
}];

export function findSession(id, catalogue = curricula) {
  for (const curriculum of catalogue) {
    for (const module of curriculum.modules) {
      const match = module.sessions.find((item) => item.id === id);
      if (match) return match;
    }
  }
  return null;
}
