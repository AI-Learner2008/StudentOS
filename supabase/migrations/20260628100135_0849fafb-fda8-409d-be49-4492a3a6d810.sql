ALTER TABLE public.notes DROP CONSTRAINT notes_category_check;
ALTER TABLE public.notes ADD CONSTRAINT notes_category_check CHECK (category = ANY (ARRAY['task'::text,'note'::text,'idea'::text,'image'::text,'file'::text]));
ALTER TABLE public.notes ALTER COLUMN category SET DEFAULT 'note';