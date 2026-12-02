import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface CreatorBookStats {
  id: string;
  title: string;
  status: string;
  followers: number;
  rating: number;
  started: number;
  finished: number;
  completionRate: number;
  saves: number;
  highlights: number;
  discussions: number;
}

/** Real numbers for the books the signed-in creator owns. Nothing is estimated. */
export const getMyCreatorStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CreatorBookStats[]> => {
    const { data: books, error } = await context.supabase
      .from("books")
      .select("id, title, status, followers, rating")
      .eq("owner_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    if (!books?.length) return [];

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ids = books.map((b) => b.id);
    const [prog, saves, notes, posts] = await Promise.all([
      supabaseAdmin.from("reading_progress").select("book_id, progress").in("book_id", ids),
      supabaseAdmin.from("bookmarks").select("book_id").in("book_id", ids),
      supabaseAdmin.from("book_annotations").select("book_id").in("book_id", ids).neq("kind", "bookmark"),
      supabaseAdmin.from("posts").select("book_id").in("book_id", ids).eq("hidden", false),
    ]);
    const count = <T extends { book_id: string | null }>(rows: T[] | null, id: string) =>
      (rows ?? []).filter((r) => r.book_id === id).length;

    return books.map((b) => {
      const mine = (prog.data ?? []).filter((r) => r.book_id === b.id);
      const finished = mine.filter((r) => Number(r.progress) >= 0.98).length;
      return {
        id: b.id,
        title: b.title,
        status: String(b.status),
        followers: b.followers,
        rating: Number(b.rating),
        started: mine.length,
        finished,
        completionRate: mine.length ? Math.round((finished / mine.length) * 100) : 0,
        saves: count(saves.data, b.id),
        highlights: count(notes.data, b.id),
        discussions: count(posts.data, b.id),
      };
    });
  });
