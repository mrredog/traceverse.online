import { createFileRoute } from "@tanstack/react-router";
import {
  BookOpen,
  FileText,
  Headphones,
  Image as ImageIcon,
  Mic,
  PenLine,
  Theater,
  ScrollText,
  Sparkles,
  UploadCloud,
  VenetianMask,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";

import { Shell } from "@/components/traceverse/Shell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { processUpload } from "@/lib/uploads.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/create")({
  head: () => ({
    meta: [
      { title: "Create & Publish — TraceVerse" },
      {
        name: "description",
        content:
          "Write, upload and publish books, comics, poems, essays and confessions with the TraceVerse Import Studio.",
      },
      { property: "og:title", content: "Create & Publish — TraceVerse" },
      {
        property: "og:description",
        content: "Upload a PDF and TraceVerse turns it into a native, responsive publication.",
      },
    ],
  }),
  component: CreatePage,
});

const kinds = [
  { icon: BookOpen, label: "Book" },
  { icon: PenLine, label: "Story" },
  { icon: ImageIcon, label: "Comic" },
  { icon: ScrollText, label: "Poem" },
  { icon: Theater, label: "Play" },
  { icon: FileText, label: "Article" },
  { icon: VenetianMask, label: "Confession" },
  { icon: Headphones, label: "Audiobook" },
  { icon: Mic, label: "Podcast" },
];

const pipeline = [
  ["UPLOADED", "Original file stored securely"],
  ["EXTRACTING", "Text, images and tables pulled out"],
  ["STRUCTURING", "Chapters, headings and paragraphs detected"],
  ["PREVIEW_READY", "Responsive HTML chapters + book.json generated"],
  ["AUTHOR_REVIEW", "You approve the native edition"],
  ["PUBLISHED", "Book Page goes live with its community"],
] as const;

function CreatePage() {
  const [kind, setKind] = useState("Book");
  const [mode, setMode] = useState<"file" | "paste">("file");
  const [title, setTitle] = useState("");
  const [pasted, setPasted] = useState("");
  const form = kind === "Poem" ? "poetry" : kind === "Play" ? "play" : "prose";
  const [status, setStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const navigate = Route.useNavigate();
  const run = useServerFn(processUpload);
  const qc = useQueryClient();

  /** Upload with real byte-level progress, then hand the file to the processor. */
  const uploadWithProgress = (file: File, path: string, token: string) =>
    new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const base = import.meta.env["VITE_SUPABASE_URL"] as string;
      xhr.open("POST", `${base}/storage/v1/object/book-uploads/${path}`);
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      xhr.setRequestHeader(
        "apikey",
        import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string,
      );
      xhr.setRequestHeader("x-upsert", "true");
      if (file.type) xhr.setRequestHeader("Content-Type", file.type);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(new Error("We could not store your file. Please try again."));
      xhr.onerror = () => reject(new Error("Network problem while uploading."));
      xhr.send(file);
    });

  const onFile = async (file: File | null) => {
    if (!user) {
      navigate({ to: "/auth" });
      return;
    }
    const finalTitle = title.trim() || (file ? file.name.replace(/\.[^.]+$/, "") : "");
    if (!finalTitle) {
      setStatus("Add a title for your work first.");
      return;
    }
    if (!file && pasted.trim().length < 50) {
      setStatus("Paste at least a few lines of text.");
      return;
    }
    setBusy(true);
    setProgress(0);
    setStatus(file ? `UPLOADING · storing ${file.name} securely…` : "PROCESSING · reading your text…");
    try {
      let path: string | undefined;
      if (file) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (!token) throw new Error("Please sign in again.");
        const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        path = `${user.id}/${Date.now()}-${safe}`;
        await uploadWithProgress(file, path, token);
      }

      setProgress(100);
      setStatus(
        form === "poetry"
          ? "PROCESSING · finding each poem and keeping every line break…"
          : form === "play"
            ? "PROCESSING · finding acts, scenes and speakers…"
            : "PROCESSING · extracting text and detecting preface and chapters…",
      );
      const res = await run({
        data: {
          ...(path ? { path } : { pasteText: pasted }),
          filename: file?.name ?? "pasted-text.txt",
          mime: file?.type ?? "text/plain",
          sizeBytes: file?.size ?? pasted.length,
          title: finalTitle,
          kind: kind.toLowerCase(),
          form,
        },
      });
      await qc.invalidateQueries({ queryKey: ["catalogue"] });
      if (res.status === "ready") {
        setStatus(`PREVIEW READY · ${res.message}`);
        navigate({ to: "/publish/$bookId", params: { bookId: res.bookId } });
      } else {
        setStatus(res.message);
      }
    } catch (err) {
      setStatus(err instanceof Error ? `Upload failed — ${err.message}` : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="Create">
      <section className="px-4 pt-5">
        <h1 className="font-display text-2xl font-semibold">Your first story starts here.</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose what you are publishing. Everything becomes a native TraceVerse publication.
        </p>
      </section>

      <section className="mt-5 grid grid-cols-3 gap-2 px-4 sm:grid-cols-5">
        {kinds.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => setKind(k.label)}
            className={cn(
              "flex flex-col items-center gap-2 rounded-2xl p-3 text-[11px] transition-colors",
              kind === k.label
                ? "trace-gradient text-primary-foreground shadow-glow"
                : "bg-secondary/50 text-muted-foreground hover:text-foreground",
            )}
          >
            <k.icon className="size-5" />
            {k.label}
          </button>
        ))}
      </section>

      <section className="mt-6 px-4">
        <div className="glass flex flex-col items-center gap-3 rounded-3xl border-dashed p-8 text-center">
          <span className="grid size-14 place-items-center rounded-2xl trace-gradient text-primary-foreground shadow-glow">
            <UploadCloud className="size-6" />
          </span>
          <p className="font-display text-base font-semibold">Import Studio</p>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={`Title of your ${kind.toLowerCase()}`}
            aria-label="Title"
            className="h-11 w-full max-w-sm rounded-2xl border border-border bg-background/60 px-4 text-center text-sm outline-none focus:border-primary"
          />
          <div role="tablist" className="flex rounded-full bg-secondary/60 p-1 text-xs">
            {(["file", "paste"] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-full px-4 py-1.5 font-medium transition-colors",
                  mode === m ? "trace-gradient text-primary-foreground" : "text-muted-foreground",
                )}
              >
                {m === "file" ? "Upload a file" : "Paste text"}
              </button>
            ))}
          </div>
          <p className="max-w-sm text-xs text-muted-foreground">
            {form === "poetry"
              ? "Each poem becomes its own page. Line breaks and stanzas are kept exactly as you wrote them."
              : form === "play"
                ? "Acts and scenes become sections, with speaker names and stage directions styled."
                : "We find the preface, chapters and epilogue and build a clean, numbered, responsive edition."}{" "}
            TraceVerse also saves the text so Trace AI can answer readers' questions about it.
          </p>
          {mode === "file" ? (
            <>
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept=".pdf,.epub,.docx,.txt,.md,.markdown,.html,.htm"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void onFile(f);
                }}
              />
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f && !busy) void onFile(f);
                }}
                className="w-full max-w-sm rounded-2xl border border-dashed border-primary/40 p-4 text-xs text-muted-foreground"
              >
                Drop a PDF, EPUB, DOCX, TXT, Markdown or HTML file here
              </div>
              <Button className="rounded-2xl" disabled={busy} onClick={() => inputRef.current?.click()}>
                {busy ? "Working…" : "Choose a file"}
              </Button>
            </>
          ) : (
            <>
              <textarea
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                rows={9}
                placeholder={form === "poetry" ? "Paste your poems. Put each title on its own line, then the stanzas." : "Paste your text here…"}
                aria-label="Your text"
                className="w-full rounded-2xl border border-border bg-background/60 p-3 text-left text-sm outline-none focus:border-primary"
              />
              <Button className="rounded-2xl" disabled={busy} onClick={() => void onFile(null)}>
                {busy ? "Working…" : "Create my edition"}
              </Button>
            </>
          )}
          {busy && progress > 0 && progress < 100 ? (
            <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-secondary">
              <div className="h-full trace-gradient transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          ) : null}
          {status ? <p role="status" className="text-[11px] text-primary">{status}</p> : null}
          <p className="text-[11px] text-muted-foreground">
            You confirm you hold the rights to publish this work.
          </p>
        </div>
      </section>

      <section className="mt-7 px-4">
        <h2 className="font-display text-lg font-semibold">How your upload becomes a book</h2>
        <p className="text-xs text-muted-foreground">
          Processing runs in the background — keep browsing, we'll notify you.
        </p>
        <ol className="mt-4 space-y-2">
          {pipeline.map(([state, desc], i) => (
            <li key={state} className="glass flex items-center gap-3 rounded-2xl p-3.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-secondary/70 text-xs font-semibold">
                {i + 1}
              </span>
              <div>
                <p className="text-xs font-semibold tracking-wider text-primary">{state}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-7 px-4">
        <div className="glass rounded-3xl p-5">
          <p className="flex items-center gap-2 font-display text-base font-semibold">
            <Sparkles className="size-4 text-primary" /> Trace AI Creator Studio
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Ask Trace AI to design your cover on the next screen. Titles, descriptions, translation, readability, age-rating suggestions — every
            suggestion stays editable. You stay in control.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              "Suggest a title",
              "Write my description",
              "Generate a cover",
              "Check readability",
              "Suggest age rating",
            ].map((s) => (
              <span
                key={s}
                className="rounded-2xl border border-border bg-secondary/40 px-3 py-1.5 text-xs text-muted-foreground"
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      </section>
    </Shell>
  );
}
