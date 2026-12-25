BEGIN;

-- The shared catalogue lives in lib/study-curricula.js. Stable session and
-- material identifiers resolve through that catalogue at the service boundary.
-- Personal data is held only in Access, under its internal holder UUID.

CREATE TABLE IF NOT EXISTS study_progress (
  holder_id uuid NOT NULL REFERENCES access_holders(id),
  session_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('in_progress', 'complete')),
  position text NOT NULL CHECK (char_length(position) <= 500),
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (holder_id, session_id)
);

CREATE TABLE IF NOT EXISTS study_annotations (
  holder_id uuid NOT NULL REFERENCES access_holders(id),
  id uuid NOT NULL,
  session_id text NOT NULL,
  material_id text NOT NULL,
  locator text NOT NULL CHECK (char_length(locator) <= 500),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL,
  PRIMARY KEY (holder_id, id)
);
CREATE INDEX IF NOT EXISTS study_annotations_session_idx
  ON study_annotations(holder_id, session_id, created_at, id);

-- Foundations only. A knowledge statement retains provenance and an explicit
-- epistemic basis. Evidence here means a source-backed record by the holder;
-- it does not confer scientific validation or authority to publish.
CREATE TABLE IF NOT EXISTS study_knowledge (
  holder_id uuid NOT NULL REFERENCES access_holders(id),
  id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('concept', 'claim', 'model')),
  basis text NOT NULL CHECK (basis IN ('personal_interpretation', 'scientific_evidence')),
  statement text NOT NULL CHECK (char_length(statement) BETWEEN 1 AND 8000),
  source_session_id text NOT NULL,
  source_material_id text NOT NULL,
  source_locator text NOT NULL CHECK (char_length(source_locator) BETWEEN 1 AND 1000),
  annotation_id uuid,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (holder_id, id),
  FOREIGN KEY (holder_id, annotation_id) REFERENCES study_annotations(holder_id, id)
);

CREATE TABLE IF NOT EXISTS study_questions (
  holder_id uuid NOT NULL REFERENCES access_holders(id),
  id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('research_question', 'hypothesis')),
  statement text NOT NULL CHECK (char_length(statement) BETWEEN 1 AND 8000),
  knowledge_id uuid,
  annotation_id uuid,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (holder_id, id),
  FOREIGN KEY (holder_id, knowledge_id) REFERENCES study_knowledge(holder_id, id),
  FOREIGN KEY (holder_id, annotation_id) REFERENCES study_annotations(holder_id, id)
);

-- A private, holder-authored reference to an existing research object.
-- The target resolver and authorization check must precede any future write API.
CREATE TABLE IF NOT EXISTS study_research_relations (
  holder_id uuid NOT NULL REFERENCES access_holders(id),
  id uuid NOT NULL,
  annotation_id uuid,
  knowledge_id uuid,
  question_id uuid,
  target_kind text NOT NULL CHECK (char_length(target_kind) BETWEEN 1 AND 80),
  target_ref text NOT NULL CHECK (char_length(target_ref) BETWEEN 1 AND 500),
  rationale text NOT NULL CHECK (char_length(rationale) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL,
  PRIMARY KEY (holder_id, id),
  CHECK (num_nonnulls(annotation_id, knowledge_id, question_id) = 1),
  FOREIGN KEY (holder_id, annotation_id) REFERENCES study_annotations(holder_id, id),
  FOREIGN KEY (holder_id, knowledge_id) REFERENCES study_knowledge(holder_id, id),
  FOREIGN KEY (holder_id, question_id) REFERENCES study_questions(holder_id, id)
);

-- Future record kinds receive privileges only when their holder APIs exist.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'access_runtime') THEN
    GRANT SELECT, INSERT ON study_progress, study_annotations TO access_runtime;
    GRANT UPDATE (status, position, updated_at) ON study_progress TO access_runtime;
  END IF;
END;
$$;

COMMIT;
