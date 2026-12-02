import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface Annotation {
  id: string;
  chapterIdx: number;
  paraIdx: number;
  kind: "highlight" | "note" | "bookmark";
  quote: string;
  note: string;
  color: string;
  createdAt: string;
}

const COLORS = new Set(["violet", "amber", "rose", "teal"]);

/** All of the signed-in reader's highlights, notes and bookmarks for one book. */
export const listAnnotations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { bookId: string }) => {
    if (!input?.bookId?.trim()) throw new Error("Missing book");
    return { bookId: input.bookId.trim() };
  })
  .handler(async ({ data, context }): Promise<Annotation[]> => {
    const { data: rows, error } = await context.supabase
      .from("book_annotations")
      .select("id, chapter_idx, para_idx, kind, quote, note, color, created_at")
      .eq("user_id", context.userId)
      .eq("book_id", data.bookId)
      .order("chapter_idx")
      .order("para_idx")
      .order("created_at");
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => ({
      id: r.id,
      chapterIdx: r.chapter_idx,
      paraIdx: r.para_idx,
      kind: r.kind as Annotation["kind"],
      quote: r.quote,
      note: r.note,
      color: r.color,
      createdAt: r.created_at,
    }));
  });

export const addAnnotation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      bookId: string;
      chapterIdx: number;
      paraIdx: number;
      kind: "highlight" | "note" | "bookmark";
      quote?: string;
      note?: string;
      color?: string;
    }) => {
      if (!input?.bookId?.trim()) throw new Error("Missing book");
      if (!["highlight", "note", "bookmark"].includes(input.kind)) throw new Error("Unknown kind");
      return {
        bookId: input.bookId.trim(),
        chapterIdx: Math.max(1, Math.floor(Number(input.chapterIdx) || 1)),
        paraIdx: Math.max(0, Math.floor(Number(input.paraIdx) || 0)),
        kind: input.kind,
        quote: (input.quote ?? "").trim().slice(0, 1500),
        note: (input.note ?? "").trim().slice(0, 2000),
        color: COLORS.has(input.color ?? "") ? (input.color as string) : "violet",
      };
    },
  )
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    if ((data.kind === "highlight" || data.kind === "note") && !data.quote) {
      throw new Error("Select some text first");
    }
    const { data: row, error } = await context.supabase
      .from("book_annotations")
      .insert({
        user_id: context.userId,
        book_id: data.bookId,
        chapter_idx: data.chapterIdx,
        para_idx: data.paraIdx,
        kind: data.kind,
        quote: data.quote,
        note: data.note,
        color: data.color,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const updateAnnotationNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; note: string }) => {
    if (!input?.id) throw new Error("Missing id");
    return { id: input.id, note: (input.note ?? "").trim().slice(0, 2000) };
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("book_annotations")
      .update({ note: data.note })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeAnnotation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!input?.id) throw new Error("Missing id");
    return { id: input.id };
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("book_annotations")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Post a passage from a book to a community as a quote. */
export const postQuoteToCommunity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { communityId: string; bookId: string; quote: string; thought?: string }) => {
      if (!input?.communityId?.trim()) throw new Error("Choose a community");
      if (!input?.quote?.trim()) throw new Error("Select some text first");
      return {
        communityId: input.communityId.trim(),
        bookId: input.bookId.trim(),
        quote: input.quote.trim().slice(0, 1500),
        thought: (input.thought ?? "").trim().slice(0, 1000),
      };
    },
  )
  .handler(async ({ data, context }): Promise<{ postId: string }> => {
    const { supabase, userId } = context;
    const { data: member } = await supabase
      .from("community_members")
      .select("user_id")
      .eq("user_id", userId)
      .eq("community_id", data.communityId)
      .maybeSingle();
    if (!member) throw new Error("Join this community first, then you can post here");

    const [{ data: profile }, { data: book }] = await Promise.all([
      supabase.from("profiles").select("display_name, handle, hue").eq("id", userId).maybeSingle(),
      supabase.from("books").select("title").eq("id", data.bookId).maybeSingle(),
    ]);
    const body = data.thought ? `“${data.quote}”\n\n${data.thought}` : `“${data.quote}”`;
    const { data: post, error } = await supabase
      .from("posts")
      .insert({
        user_id: userId,
        community_id: data.communityId,
        book_id: data.bookId,
        book_title: book?.title ?? null,
        kind: "quote",
        body,
        author_name: profile?.display_name ?? "Reader",
        handle: profile?.handle ?? "reader",
        hue: profile?.hue ?? 280,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("community_id", data.communityId)
      .eq("hidden", false);
    await supabaseAdmin.from("communities").update({ posts: count ?? 0 }).eq("id", data.communityId);
    return { postId: post.id };
  });

/** Communities the reader belongs to, for the "post to a community" picker. */
export const listMyCommunities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ id: string; name: string }[]> => {
    const { data: rows, error } = await context.supabase
      .from("community_members")
      .select("community_id, communities(name)")
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => {
      const c = r.communities as unknown as { name: string } | null;
      return { id: r.community_id, name: c?.name ?? "Community" };
    });
  });
