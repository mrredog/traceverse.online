import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Flag, Heart, MessageCircle, Send, Share2, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatCount, type FeedPost } from "@/data/traceverse";
import { useAuth } from "@/hooks/useAuth";
import { catalogueQueryOptions } from "@/lib/catalogue-query";
import {
  addPostComment,
  getPostStates,
  listPostComments,
  removePostComment,
  reportPost,
  setPostLike,
  setPostSave,
  type PostComment,
} from "@/lib/post-actions.functions";
import { cn } from "@/lib/utils";

function Avatar({ name, hue }: { name: string; hue: number }) {
  return (
    <span
      className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-foreground"
      style={{
        backgroundImage: `linear-gradient(140deg, oklch(0.6 0.2 ${hue}), oklch(0.3 0.1 ${hue + 30}))`,
      }}
    >
      {name.slice(0, 1)}
    </span>
  );
}

function ago(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

/** Comments and replies for one post. Signed-out readers can read; signing in lets them reply. */
function CommentsSheet({ post, onClose }: { post: FeedPost | null; onClose: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const load = useServerFn(listPostComments);
  const add = useServerFn(addPostComment);
  const remove = useServerFn(removePostComment);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const key = ["post-comments", post?.id];

  const comments = useQuery({
    queryKey: key,
    queryFn: () => load({ data: { postId: post!.id } }),
    enabled: Boolean(post),
  });
  const send = useMutation({
    mutationFn: () => add({ data: { postId: post!.id, body: text, parentId: replyTo?.id ?? null } }),
    onSuccess: async () => {
      setText("");
      setReplyTo(null);
      await qc.invalidateQueries({ queryKey: key });
      await qc.invalidateQueries({ queryKey: catalogueQueryOptions.queryKey });
      await qc.invalidateQueries({ queryKey: ["community-room"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not post your comment"),
  });
  const del = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: key });
      await qc.invalidateQueries({ queryKey: catalogueQueryOptions.queryKey });
    },
  });

  const all = comments.data ?? [];
  const top = all.filter((c) => !c.parentId);
  const replies = (id: string) => all.filter((c) => c.parentId === id);

  const row = (c: PostComment, nested = false) => (
    <li key={c.id} className={cn("flex gap-3", nested && "ml-9")}>
      <Avatar name={c.author} hue={c.hue} />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold">{c.author}</span>{" "}
          <span className="text-[11px] text-muted-foreground">{ago(c.createdAt)}</span>
        </p>
        <p className="mt-0.5 whitespace-pre-wrap text-sm text-foreground/90">{c.body}</p>
        <div className="mt-1 flex gap-3 text-[11px] text-muted-foreground">
          {user ? (
            <button type="button" className="hover:text-foreground" onClick={() => setReplyTo(c)}>
              Reply
            </button>
          ) : null}
          {user && c.userId === user.id ? (
            <button
              type="button"
              aria-label="Delete my comment"
              className="hover:text-destructive"
              onClick={() => del.mutate(c.id)}
            >
              <Trash2 className="size-3" />
            </button>
          ) : null}
        </div>
      </div>
    </li>
  );

  return (
    <Sheet open={Boolean(post)} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <SheetContent side="bottom" className="flex max-h-[85vh] flex-col rounded-t-3xl">
        <SheetHeader>
          <SheetTitle className="font-display">Comments</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto py-3">
          {comments.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : comments.isError ? (
            <p className="text-sm text-destructive">Could not load comments. Try again.</p>
          ) : top.length === 0 ? (
            <p className="text-sm text-muted-foreground">No comments yet. Start the conversation.</p>
          ) : (
            <ul className="space-y-4">
              {top.map((c) => (
                <div key={c.id} className="space-y-3">
                  {row(c)}
                  {replies(c.id).map((r) => row(r, true))}
                </div>
              ))}
            </ul>
          )}
        </div>
        {user ? (
          <form
            className="space-y-2 border-t border-border pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim() && !send.isPending) send.mutate();
            }}
          >
            {replyTo ? (
              <p className="flex items-center justify-between text-xs text-muted-foreground">
                Replying to {replyTo.author}
                <button type="button" onClick={() => setReplyTo(null)} className="underline">
                  Cancel
                </button>
              </p>
            ) : null}
            <div className="flex gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Add a comment…"
                aria-label="Add a comment"
                className="h-11 min-w-0 flex-1 rounded-full border border-input bg-background px-4 text-sm outline-none focus:border-primary"
              />
              <Button type="submit" size="icon" className="size-11 rounded-full" disabled={send.isPending || !text.trim()} aria-label="Send">
                <Send className="size-4" />
              </Button>
            </div>
          </form>
        ) : (
          <div className="border-t border-border pt-3 text-center">
            <Button asChild className="rounded-full">
              <Link to="/auth">Sign in to comment</Link>
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** One post: like, comment, save, share and report. Works on community pages and Home. */
export function PostList({ posts }: { posts: FeedPost[] }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const ids = useMemo(() => posts.map((p) => p.id), [posts]);
  const states = useServerFn(getPostStates);
  const like = useServerFn(setPostLike);
  const save = useServerFn(setPostSave);
  const report = useServerFn(reportPost);
  const [open, setOpen] = useState<FeedPost | null>(null);
  const stateKey = ["post-states", user?.id ?? "anon", ids.join(",")];

  const st = useQuery({
    queryKey: stateKey,
    queryFn: () => states({ data: { postIds: ids } }),
    enabled: Boolean(user) && ids.length > 0,
  });
  const liked = new Set(st.data?.liked ?? []);
  const saved = new Set(st.data?.saved ?? []);

  const toggleLike = useMutation({
    mutationFn: (p: FeedPost) => like({ data: { postId: p.id, like: !liked.has(p.id) } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["post-states"] });
      await qc.invalidateQueries({ queryKey: catalogueQueryOptions.queryKey });
      await qc.invalidateQueries({ queryKey: ["community-room"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not update your like"),
  });
  const toggleSave = useMutation({
    mutationFn: (p: FeedPost) => save({ data: { postId: p.id, save: !saved.has(p.id) } }),
    onSuccess: async (_r, p) => {
      toast.success(saved.has(p.id) ? "Removed from saved" : "Saved to your profile");
      await qc.invalidateQueries({ queryKey: ["post-states"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save"),
  });

  const needSignIn = () => toast.message("Sign in to join in", { action: { label: "Sign in", onClick: () => (window.location.href = "/auth") } });

  const share = async (p: FeedPost) => {
    const text = p.kind === "quote" ? p.body : `${p.author} on TraceVerse: ${p.body.slice(0, 140)}`;
    const url = `${window.location.origin}/community`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "TraceVerse", text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast.success("Copied to share");
    } catch {
      /* the share sheet was dismissed */
    }
  };

  return (
    <>
      {posts.map((p) => (
        <article key={p.id} className="glass rounded-3xl p-4">
          <div className="flex items-center gap-3">
            <Avatar name={p.author} hue={p.hue} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{p.author}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {p.handle} · {p.time}
                {p.bookTitle ? ` · ${p.bookTitle}` : ""}
              </p>
            </div>
            <span className="ml-auto rounded-full bg-secondary/60 px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              {p.kind}
            </span>
          </div>
          <p
            className={cn(
              "mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90",
              p.kind === "quote" && "border-l-2 border-primary pl-3 font-reading text-base italic",
              p.spoiler && "rounded-2xl bg-secondary/40 p-3 blur-[5px] transition select-none hover:blur-none",
            )}
          >
            {p.body}
          </p>
          {p.spoiler ? <p className="mt-1 text-[11px] text-accent">Spoiler · tap to reveal</p> : null}
          <div className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
            <button
              type="button"
              aria-pressed={liked.has(p.id)}
              aria-label="Like"
              onClick={() => (user ? toggleLike.mutate(p) : needSignIn())}
              className={cn(
                "flex h-10 items-center gap-1.5 rounded-full px-3 transition-transform active:scale-90 hover:text-foreground",
                liked.has(p.id) && "text-pink-500",
              )}
            >
              <Heart className={cn("size-4", liked.has(p.id) && "fill-current")} /> {formatCount(p.likes)}
            </button>
            <button
              type="button"
              aria-label="Comments"
              onClick={() => setOpen(p)}
              className="flex h-10 items-center gap-1.5 rounded-full px-3 hover:text-foreground active:scale-90"
            >
              <MessageCircle className="size-4" /> {formatCount(p.comments)}
            </button>
            <button
              type="button"
              aria-label="Share"
              onClick={() => void share(p)}
              className="grid size-10 place-items-center rounded-full hover:text-foreground active:scale-90"
            >
              <Share2 className="size-4" />
            </button>
            <button
              type="button"
              aria-pressed={saved.has(p.id)}
              aria-label="Save"
              onClick={() => (user ? toggleSave.mutate(p) : needSignIn())}
              className={cn("ml-auto grid size-10 place-items-center rounded-full hover:text-foreground active:scale-90", saved.has(p.id) && "text-primary")}
            >
              <Bookmark className={cn("size-4", saved.has(p.id) && "fill-current")} />
            </button>
            <button
              type="button"
              aria-label="Report"
              onClick={async () => {
                if (!user) return needSignIn();
                try {
                  await report({ data: { postId: p.id, reason: "Reported from feed" } });
                  toast.success("Thanks. Our moderators will take a look.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Could not send your report");
                }
              }}
              className="grid size-10 place-items-center rounded-full hover:text-destructive active:scale-90"
            >
              <Flag className="size-4" />
            </button>
          </div>
        </article>
      ))}
      <CommentsSheet post={open} onClose={() => setOpen(null)} />
    </>
  );
}
