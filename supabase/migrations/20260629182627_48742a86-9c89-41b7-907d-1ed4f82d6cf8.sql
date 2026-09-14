ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS owner_id uuid,
  ADD COLUMN IF NOT EXISTS original_filename text,
  ADD COLUMN IF NOT EXISTS extension text,
  ADD COLUMN IF NOT EXISTS size bigint,
  ADD COLUMN IF NOT EXISTS uploaded_at timestamptz,
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.notes
  ALTER COLUMN category SET DEFAULT 'note';

ALTER TABLE public.notes
  DROP CONSTRAINT IF EXISTS notes_category_check;

ALTER TABLE public.notes
  ADD CONSTRAINT notes_category_check
  CHECK (category = ANY (ARRAY['task'::text, 'note'::text, 'idea'::text, 'image'::text, 'file'::text]));

CREATE OR REPLACE FUNCTION public.normalize_note_upload_metadata()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.owner_id IS NULL THEN
    NEW.owner_id := NEW.user_id;
  END IF;

  IF NEW.tags IS NULL THEN
    NEW.tags := '{}'::text[];
  END IF;

  IF NEW.file_url IS NOT NULL THEN
    IF NEW.uploaded_at IS NULL THEN
      NEW.uploaded_at := now();
    END IF;

    IF NEW.original_filename IS NULL THEN
      NEW.original_filename := NEW.file_name;
    END IF;

    IF NEW.size IS NULL AND NEW.file_size IS NOT NULL THEN
      NEW.size := NEW.file_size;
    END IF;

    IF NEW.extension IS NULL AND COALESCE(NEW.original_filename, NEW.file_name) IS NOT NULL THEN
      NEW.extension := lower(regexp_replace(COALESCE(NEW.original_filename, NEW.file_name), '^.*\.([^.]*)$', '\1'));
      IF NEW.extension = lower(COALESCE(NEW.original_filename, NEW.file_name)) THEN
        NEW.extension := NULL;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS normalize_note_upload_metadata_before_write ON public.notes;
CREATE TRIGGER normalize_note_upload_metadata_before_write
BEFORE INSERT OR UPDATE ON public.notes
FOR EACH ROW
EXECUTE FUNCTION public.normalize_note_upload_metadata();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
GRANT ALL ON public.notes TO service_role;