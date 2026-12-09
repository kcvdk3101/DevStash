-- Helper function in pg_temp because PostgreSQL forbids subqueries directly inside ALTER COLUMN ... USING
CREATE FUNCTION pg_temp.parse_json_tags(raw TEXT)
RETURNS TEXT[]
LANGUAGE plpgsql
AS $$
DECLARE
  parsed JSONB;
  result TEXT[];
BEGIN
  IF raw IS NULL OR btrim(raw) = '' THEN
    RETURN ARRAY[]::TEXT[];
  END IF;

  parsed := raw::jsonb;
  IF jsonb_typeof(parsed) <> 'array' THEN
    RETURN ARRAY[]::TEXT[];
  END IF;

  SELECT COALESCE(
    array_agg(lower(btrim(t.elem)) ORDER BY t.ord),
    ARRAY[]::TEXT[]
  )
  INTO result
  FROM jsonb_array_elements_text(parsed) WITH ORDINALITY AS t(elem, ord)
  WHERE btrim(t.elem) <> '';

  RETURN result;
EXCEPTION
  WHEN others THEN
    RETURN ARRAY[]::TEXT[];
END;
$$;

-- Drop old text default ('[]') before changing column type
ALTER TABLE "Snippet" ALTER COLUMN "tags" DROP DEFAULT;

-- Convert existing JSON array strings into normalized lowercase TEXT[] without dropping the column
ALTER TABLE "Snippet"
ALTER COLUMN "tags" TYPE TEXT[]
USING pg_temp.parse_json_tags("tags");

-- Set native PostgreSQL array default
ALTER TABLE "Snippet" ALTER COLUMN "tags" SET DEFAULT ARRAY[]::TEXT[];

DROP FUNCTION pg_temp.parse_json_tags(TEXT);
