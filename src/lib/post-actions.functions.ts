import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface PostComment {
  id: string;
  parentId: string | null;
  body: string;
  author: string;
  handle: string;
  hue: number;
  createdAt: string;
  userId: string;
}

const needPost = (input: { postId: string }) => {
  if (!input?.postId?.trim()) throw new Error("Missing post");
  return { postId: input.postId.trim() };
};

/** Which of these posts the reader has liked or saved. */
export const getPostStates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postIds: string[] }) => ({
    postIds: (input?.postIds ?? []).filter(Boolean).slice(0, 200),
  }))
  .handler(async ({ data, context }): Promise<{ liked: string[]; saved: string[] }> => {
    if (!data.postIds.length) return { liked: [], saved: [] };
    const [likes, saves] = await Promise.all([
      context.supabase
        .from("reactions")
        .select("post_id")
        .eq("user_id", context.userId)
        .is("comment_id", null)
        .in("post_id", data.postIds),
      context.supabase
        .from("post_saves")
        .select("post_id")
        .eq("user_id", context.userId)
        .in("post_id", data.postIds),
    ]);
    return {
      liked: (likes.data ?? []).map((r) => r.post_id as string),
      saved: (saves.data ?? []).map((r) => r.post_id as string),
    };
  });

export const setPostLike = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string; like: boolean }) => ({
    ...needPost(input),
    like: Boolean(input.like),
  }))
  .handler(async ({ data, context }): Promise<{ liked: boolean; likes: number }> => {
    const { supabase, userId } = context;
    // The unique key ignores NULL comment ids, so clear first to avoid duplicate likes.
    await supabase
      .from("reactions")
      .delete()
      .eq("user_id", userId)
      .eq("post_id", data.postId)
      .is("comment_id", null)
      .eq("emoji", "heart");
    if (data.like) {
      const { error } = await supabase
        .from("reactions")
        .insert({ user_id: userId, post_id: data.postId, emoji: "heart" });
      if (error) throw new Error(error.message);
    }
    const { data: post } = await supabase.from("posts").select("likes").eq("id", data.postId).maybeSingle();
    return { liked: data.like, likes: post?.likes ?? 0 };
  });

export const setPostSave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string; save: boolean }) => ({
    ...needPost(input),
    save: Boolean(input.save),
  }))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = data.save
      ? await supabase
          .from("post_saves")
          .upsert({ user_id: userId, post_id: data.postId }, { onConflict: "user_id,post_id" })
      : await supabase.from("post_saves").delete().eq("user_id", userId).eq("post_id", data.postId);
    if (error) throw new Error(error.message);
    return { saved: data.save };
  });

/** Comments and replies for one post, oldest first. */
export const listPostComments = createServerFn({ method: "GET" })
  .inputValidator(needPost)
  .handler(async ({ data }): Promise<PostComment[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("comments")
      .select("id, parent_id, body, user_id, created_at")
      .eq("post_id", data.postId)
      .eq("hidden", false)
      .order("created_at")
      .limit(300);
    if (error) throw new Error(error.message);
    const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
    const { data: profiles } = ids.length
      ? await supabaseAdmin.from("profiles").select("id, display_name, handle, hue").in("id", ids)
      : { data: [] };
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
    return (rows ?? []).map((r) => {
      const p = byId.get(r.user_id);
      return {
        id: r.id,
        parentId: r.parent_id,
        body: r.body,
        author: p?.display_name ?? "Reader",
        handle: p?.handle ?? "reader",
        hue: p?.hue ?? 280,
        createdAt: r.created_at,
        userId: r.user_id,
      };
    });
  });

export const addPostComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string; body: string; parentId?: string | null }) => {
    if (!input?.body?.trim()) throw new Error("Write something first");
    return {
      ...needPost(input),
      body: input.body.trim().slice(0, 2000),
      parentId: input.parentId || null,
    };
  })
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("comments")
      .insert({ post_id: data.postId, user_id: userId, body: data.body, parent_id: data.parentId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    // Tell the post's author (best effort; never blocks the comment).
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const [{ data: post }, { data: me }] = await Promise.all([
        supabaseAdmin.from("posts").select("user_id, community_id").eq("id", data.postId).maybeSingle(),
        supabaseAdmin.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
      ]);
      if (post?.user_id && post.user_id !== userId) {
        await supabaseAdmin.from("notifications").insert({
          user_id: post.user_id,
          kind: "comment",
          title: `${me?.display_name ?? "A reader"} replied to your post`,
          body: data.body.slice(0, 140),
          link: post.community_id ? `/community/${post.community_id}` : "/community",
        });
      }
    } catch (err) {
      console.error("[comments] notify failed", err);
    }
    return { id: row.id };
  });

export const removePostComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!input?.id) throw new Error("Missing comment");
    return { id: input.id };
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("comments")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const reportPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string; reason?: string }) => ({
    ...needPost(input),
    reason: (input.reason ?? "").trim().slice(0, 500),
  }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("post_reports")
      .upsert(
        { post_id: data.postId, user_id: context.userId, reason: data.reason },
        { onConflict: "post_id,user_id" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
