BEGIN;

-- Imported catalogues retain their source identifiers and material structure.
-- The runtime can read the catalogue; only the database owner imports editions.
CREATE TABLE IF NOT EXISTS study_curricula (
  id text PRIMARY KEY,
  catalogue jsonb NOT NULL CHECK (jsonb_typeof(catalogue) = 'object'
    AND catalogue->>'id' IS NOT NULL AND catalogue->>'id' = id)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'access_runtime') THEN
    GRANT SELECT ON study_curricula TO access_runtime;
  END IF;
END;
$$;

COMMIT;
