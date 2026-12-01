-- Book form (prose / poetry / play) and the per-book knowledge base used by Trace AI Q&A.
ALTER TABLE public.books ADD COLUMN IF NOT EXISTS form text NOT NULL DEFAULT 'prose'
  CHECK (form IN ('prose','poetry','play'));

CREATE TABLE IF NOT EXISTS public.book_knowledge (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  book_id     text NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  chapter_idx integer NOT NULL,
  chunk_idx   integer NOT NULL,
  heading     text NOT NULL DEFAULT '',
  content     text NOT NULL,
  tsv         tsvector GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS book_knowledge_book_idx ON public.book_knowledge(book_id, chapter_idx, chunk_idx);
CREATE INDEX IF NOT EXISTS book_knowledge_tsv_idx ON public.book_knowledge USING gin(tsv);

ALTER TABLE public.book_knowledge ENABLE ROW LEVEL SECURITY;

-- Readers can search published books; owners can see their own drafts. Writes happen only through the server (service role).
CREATE POLICY "knowledge readable for published or own books" ON public.book_knowledge
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.books b WHERE b.id = book_id AND (b.status = 'published' OR b.owner_id = auth.uid()))
  );

-- Ranked passage search for one book.
CREATE OR REPLACE FUNCTION public.search_book_knowledge(p_book_id text, p_query text, p_limit int DEFAULT 6)
RETURNS TABLE (chapter_idx int, chunk_idx int, heading text, content text, rank real)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT k.chapter_idx, k.chunk_idx, k.heading, k.content,
         ts_rank(k.tsv, websearch_to_tsquery('simple', p_query)) AS rank
  FROM public.book_knowledge k
  WHERE k.book_id = p_book_id
    AND k.tsv @@ websearch_to_tsquery('simple', p_query)
  ORDER BY rank DESC
  LIMIT GREATEST(1, LEAST(p_limit, 12));
$$;
