import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Highlighter, NotebookPen, Quote, Share2, StickyNote, Trash2 } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  addAnnotation,
  listAnnotations,
  listMyCommunities,
  postQuoteToCommunity,
  removeAnnotation,
  updateAnnotationNote,
  type Annotation,
} from "@/lib/annotations.functions";
import { cn } from "@/lib/utils";

/** The reader's highlights, notes and bookmarks for one book (signed-in only). */
export function useAnnotations(bookId: string, userId: string | undefined) {
  const qc = useQueryClient();
  const list = useServerFn(listAnnotations);
  const add = useServerFn(addAnnotation);
  const upd = useServerFn(updateAnnotationNote);
  const del = useServerFn(removeAnnotation);
  const key = ["annotations", bookId, userId ?? "anon"];
  const query = useQuery({
    queryKey: key,
    queryFn: () => list({ data: { bookId } }),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong");
  return {
    items: query.data ?? [],
    loading: query.isLoading,
    add: useMutation({ mutationFn: (v: Parameters<typeof add>[0]["data"]) => add({ data: v }), onSuccess: refresh, onError: fail }),
    update: useMutation({ mutationFn: (v: { id: string; note: string }) => upd({ data: v }), onSuccess: refresh, onError: fail }),
    remove: useMutation({ mutationFn: (id: string) => del({ data: { id } }), onSuccess: refresh, onError: fail }),
  };
}

/** Wrap each saved passage that appears in this paragraph in a <mark>. */
export function markParagraph(text: string, items: Annotation[]): ReactNode {
  const hits = items
    .filter((a) => (a.kind === "highlight" || a.kind === "note") && a.quote && !a.quote.includes("\n"))
    .map((a) => ({ a, at: text.indexOf(a.quote) }))
    .filter((h) => h.at >= 0)
    .sort((x, y) => x.at - y.at);
  if (!hits.length) return text;
  const out: ReactNode[] = [];
  let pos = 0;
  hits.forEach(({ a, at }, i) => {
    if (at < pos) return; // overlapping passages: keep the first
    out.push(<Fragment key={`t${i}`}>{text.slice(pos, at)}</Fragment>);
    out.push(
      <mark
        key={a.id}
        title={a.note || undefined}
        className={cn(
          "rounded-sm px-0.5 text-inherit",
          a.kind === "note" ? "bg-accent/30 underline decoration-accent decoration-dotted underline-offset-4" : "bg-primary/30",
        )}
      >
        {a.quote}
      </mark>,
    );
    pos = at + a.quote.length;
  });
  out.push(<Fragment key="end">{text.slice(pos)}</Fragment>);
  return out;
}

export function shareQuote(quote: string, title: string, author: string) {
  const text = `“${quote}”\n— ${author}, ${title}`;
  const url = window.location.origin;
  return (async () => {
    try {
      if (navigator.share) await navigator.share({ title: "TraceVerse", text, url });
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        toast.success("Quote copied");
      }
    } catch {
      /* the share sheet was dismissed */
    }
  })();
}

/** Floating actions shown while a passage is selected. */
export function SelectionActions({
  userId,
  busy,
  onHighlight,
  onNote,
  onQuote,
  onShare,
}: {
  userId?: string;
  busy: boolean;
  onHighlight: () => void;
  onNote: () => void;
  onQuote: () => void;
  onShare: () => void;
}) {
  const need = (fn: () => void) => () => {
    if (!userId) {
      toast.message("Sign in to save highlights and notes", {
        action: { label: "Sign in", onClick: () => (window.location.href = "/auth") },
      });
      return;
    }
    fn();
  };
  const btn = "grid size-9 place-items-center rounded-full text-foreground hover:bg-secondary/70 active:scale-90 disabled:opacity-50";
  return (
    <>
      <button type="button" aria-label="Highlight" disabled={busy} className={btn} onClick={need(onHighlight)}>
        <Highlighter className="size-4" />
      </button>
      <button type="button" aria-label="Add a note" className={btn} onClick={need(onNote)}>
        <StickyNote className="size-4" />
      </button>
      <button type="button" aria-label="Post as a quote" className={btn} onClick={need(onQuote)}>
        <Quote className="size-4" />
      </button>
      <button type="button" aria-label="Share" className={btn} onClick={onShare}>
        <Share2 className="size-4" />
      </button>
    </>
  );
}

/** Write a note for the selected passage. */
export function NoteSheet({
  quote,
  onClose,
  onSave,
  saving,
}: {
  quote: string | null;
  onClose: () => void;
  onSave: (note: string) => void;
  saving: boolean;
}) {
  const [note, setNote] = useState("");
  return (
    <Sheet open={quote !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="rounded-t-3xl">
        <SheetHeader>
          <SheetTitle className="font-display">Add a note</SheetTitle>
        </SheetHeader>
        <p className="mt-2 line-clamp-3 border-l-2 border-primary pl-3 font-reading text-sm italic text-muted-foreground">{quote}</p>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          autoFocus
          placeholder="What does this make you think?"
          aria-label="Your note"
          className="mt-3 w-full rounded-2xl border border-input bg-background p-3 text-sm outline-none focus:border-primary"
        />
        <Button
          className="mt-3 w-full rounded-2xl"
          disabled={saving}
          onClick={() => {
            onSave(note.trim());
            setNote("");
          }}
        >
          {saving ? "Saving…" : "Save note"}
        </Button>
      </SheetContent>
    </Sheet>
  );
}

/** Post the selected passage to one of the reader's communities. */
export function QuotePostSheet({
  quote,
  bookId,
  preferredCommunityId,
  onClose,
}: {
  quote: string | null;
  bookId: string;
  preferredCommunityId?: string;
  onClose: () => void;
}) {
  const mine = useServerFn(listMyCommunities);
  const post = useServerFn(postQuoteToCommunity);
  const [thought, setThought] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const comms = useQuery({ queryKey: ["my-communities"], queryFn: () => mine(), enabled: quote !== null });
  const choice = picked ?? (comms.data?.find((c) => c.id === preferredCommunityId)?.id ?? comms.data?.[0]?.id ?? null);
  const send = useMutation({
    mutationFn: () => post({ data: { communityId: choice!, bookId, quote: quote!, thought } }),
    onSuccess: () => {
      toast.success("Posted to your community");
      setThought("");
      onClose();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not post this quote"),
  });
  return (
    <Sheet open={quote !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="rounded-t-3xl">
        <SheetHeader>
          <SheetTitle className="font-display">Post as a quote</SheetTitle>
        </SheetHeader>
        <p className="mt-2 line-clamp-4 border-l-2 border-primary pl-3 font-reading text-base italic">“{quote}”</p>
        {comms.isLoading ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading your communities…</p>
        ) : (comms.data ?? []).length === 0 ? (
          <div className="mt-3 rounded-2xl bg-secondary/50 p-3 text-sm text-muted-foreground">
            Join a community first, then you can post quotes there.{" "}
            <Link to="/community" className="font-semibold text-primary underline">
              Find communities
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Community">
              {comms.data!.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={choice === c.id}
                  onClick={() => setPicked(c.id)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs",
                    choice === c.id ? "trace-gradient border-transparent text-primary-foreground" : "border-border bg-secondary/40",
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <textarea
              value={thought}
              onChange={(e) => setThought(e.target.value)}
              rows={3}
              placeholder="Add your thoughts (optional)"
              aria-label="Your thoughts"
              className="mt-3 w-full rounded-2xl border border-input bg-background p-3 text-sm outline-none focus:border-primary"
            />
            <Button className="mt-3 w-full rounded-2xl" disabled={!choice || send.isPending} onClick={() => send.mutate()}>
              {send.isPending ? "Posting…" : "Post to community"}
            </Button>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Everything the reader has saved in this book: bookmarks, highlights and notes. */
export function AnnotationsSheet({
  open,
  onOpenChange,
  items,
  userId,
  onJump,
  onRemove,
  onEditNote,
  onQuote,
  bookTitle,
  authorName,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  items: Annotation[];
  userId?: string;
  onJump: (a: Annotation) => void;
  onRemove: (id: string) => void;
  onEditNote: (id: string, note: string) => void;
  onQuote: (quote: string) => void;
  bookTitle: string;
  authorName: string;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const groups: { title: string; kind: (a: Annotation) => boolean }[] = [
    { title: "Bookmarks", kind: (a) => a.kind === "bookmark" },
    { title: "Highlights and notes", kind: (a) => a.kind !== "bookmark" },
  ];
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="flex max-h-[85vh] flex-col rounded-t-3xl">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 font-display">
            <NotebookPen className="size-4 text-primary" /> My notes
          </SheetTitle>
        </SheetHeader>
        <div className="flex-1 space-y-5 overflow-y-auto py-3">
          {!userId ? (
            <p className="text-sm text-muted-foreground">
              <Link to="/auth" className="font-semibold text-primary underline">Sign in</Link> to keep bookmarks, highlights and notes.
            </p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing saved yet. Select a passage to highlight it, add a note or post it as a quote. Tap the bookmark icon to mark a page.
            </p>
          ) : (
            groups.map((g) => {
              const rows = items.filter(g.kind);
              if (!rows.length) return null;
              return (
                <section key={g.title}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{g.title}</h3>
                  <ul className="space-y-2">
                    {rows.map((a) => (
                      <li key={a.id} className="rounded-2xl border border-border bg-secondary/30 p-3">
                        <button type="button" className="block w-full text-left" onClick={() => onJump(a)}>
                          {a.kind === "bookmark" ? (
                            <span className="flex items-center gap-2 text-sm font-semibold">
                              <Bookmark className="size-4 fill-current text-primary" /> {a.quote || `Page ${a.paraIdx + 1}`}
                            </span>
                          ) : (
                            <span className="line-clamp-3 font-reading text-sm italic">“{a.quote}”</span>
                          )}
                        </button>
                        {editing === a.id ? (
                          <div className="mt-2 flex gap-2">
                            <input
                              value={draft}
                              onChange={(e) => setDraft(e.target.value)}
                              aria-label="Edit note"
                              className="h-10 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-sm"
                            />
                            <Button size="sm" className="rounded-xl" onClick={() => { onEditNote(a.id, draft); setEditing(null); }}>
                              Save
                            </Button>
                          </div>
                        ) : a.note ? (
                          <p className="mt-1.5 text-sm text-muted-foreground">{a.note}</p>
                        ) : null}
                        <div className="mt-2 flex items-center gap-1 text-muted-foreground">
                          {a.kind !== "bookmark" ? (
                            <>
                              <button type="button" aria-label="Edit note" className="grid size-9 place-items-center rounded-full hover:text-foreground" onClick={() => { setEditing(a.id); setDraft(a.note); }}>
                                <StickyNote className="size-4" />
                              </button>
                              <button type="button" aria-label="Post as a quote" className="grid size-9 place-items-center rounded-full hover:text-foreground" onClick={() => onQuote(a.quote)}>
                                <Quote className="size-4" />
                              </button>
                              <button type="button" aria-label="Share" className="grid size-9 place-items-center rounded-full hover:text-foreground" onClick={() => void shareQuote(a.quote, bookTitle, authorName)}>
                                <Share2 className="size-4" />
                              </button>
                            </>
                          ) : null}
                          <button type="button" aria-label="Delete" className="ml-auto grid size-9 place-items-center rounded-full hover:text-destructive" onClick={() => onRemove(a.id)}>
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
