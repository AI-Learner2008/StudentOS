
-- Extend notes for richer notes + file attachments
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS file_url text,
  ADD COLUMN IF NOT EXISTS file_name text,
  ADD COLUMN IF NOT EXISTS file_type text,
  ADD COLUMN IF NOT EXISTS file_size integer;

-- Private storage bucket for note attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('note-files', 'note-files', false)
ON CONFLICT (id) DO NOTHING;

-- RLS policies: users can only access files inside their own user-id folder
CREATE POLICY "Users read own note files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'note-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users upload own note files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'note-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users update own note files"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'note-files' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users delete own note files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'note-files' AND auth.uid()::text = (storage.foldername(name))[1]);
