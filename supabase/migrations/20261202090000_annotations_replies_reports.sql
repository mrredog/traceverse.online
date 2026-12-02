-- Reader annotations (highlights, notes, bookmarks, quotes), threaded comment replies, post reports.
CREATE TABLE IF NOT EXISTS public.book_annotations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  book_id     text NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  chapter_idx integer NOT NULL,
  para_idx    integer NOT NULL DEFAULT 0,
  kind        text NOT NULL CHECK (kind IN ('highlight','note','bookmark')),
  quote       text NOT NULL DEFAULT '',
  note        text NOT NULL DEFAULT '',
  color       text NOT NULL DEFAULT 'violet',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS book_annotations_user_book_idx ON public.book_annotations(user_id, book_id, chapter_idx);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.book_annotations TO authenticated;
GRANT ALL ON public.book_annotations TO service_role;
ALTER TABLE public.book_annotations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own annotations" ON public.book_annotations FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES public.comments(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS public.post_reports (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id    text NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason     text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);
GRANT SELECT, INSERT ON public.post_reports TO authenticated;
GRANT ALL ON public.post_reports TO service_role;
ALTER TABLE public.post_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "report as yourself" ON public.post_reports FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "see own reports" ON public.post_reports FOR SELECT TO authenticated USING (user_id = auth.uid());
