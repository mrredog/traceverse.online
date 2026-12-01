import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type BookForm = "prose" | "poetry" | "play";

function formForKind(form: string, kind: string): BookForm {
  if (form === "poetry" || form === "play" || form === "prose") return form;
  return kind === "poem" ? "poetry" : "prose";
}

export interface ProcessUploadInput {
  /** Storage path of an uploaded file. Omit when `pasteText` is used. */
  path?: string;
  /** Text typed or pasted by the author instead of a file. */
  pasteText?: string;
  /** Layout: prose (default), poetry or play. */
  form?: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  title: string;
  kind: string;
}

export interface ProcessUploadResult {
  bookId: string;
  chapters: number;
  status: "ready" | "failed";
  message: string;
}




/**
 * Turns a stored original upload into a native TraceVerse edition:
 * structured blocks JSON + responsive HTML chapters.
 */
export const processUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: ProcessUploadInput) => {
    if (!input?.path && !input?.pasteText?.trim()) throw new Error("Add a file or paste your text");
    if (!input.title?.trim()) throw new Error("Missing title");
    return { ...input, pasteText: input.pasteText?.slice(0, 2_000_000) };
  })
  .handler(async ({ data, context }): Promise<ProcessUploadResult> => {
    const { supabase, userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Pasted text is saved as a .txt original so every book keeps its source.
    let sourcePath = data.path ?? "";
    let sourceName = data.filename || "upload";
    let sourceMime = data.mime || "";
    let sourceSize = data.sizeBytes || 0;
    if (data.pasteText?.trim()) {
      sourcePath = `${userId}/${Date.now()}-pasted.txt`;
      sourceName = "pasted-text.txt";
      sourceMime = "text/plain";
      const bytes = new TextEncoder().encode(data.pasteText);
      sourceSize = bytes.length;
      const { error: pErr } = await supabaseAdmin.storage
        .from("book-uploads")
        .upload(sourcePath, bytes, { contentType: "text/plain", upsert: true });
      if (pErr) throw pErr;
    }
    if (!sourcePath.startsWith(`${userId}/`)) throw new Error("Forbidden");

    // Only Professional accounts can publish uploads.
    const { data: acct } = await supabase
      .from("profiles")
      .select("account_type")
      .eq("id", userId)
      .maybeSingle();
    if (acct?.account_type !== "professional") {
      throw new Error(
        "Uploading is a Professional feature. Switch to a free Professional account on your profile to publish.",
      );
    }

    const { data: uploadRow, error: uploadErr } = await supabase
      .from("uploads")
      .insert({
        user_id: userId,
        path: sourcePath,
        filename: sourceName,
        mime: sourceMime || "application/octet-stream",
        size_bytes: sourceSize,
        status: "processing",
      })
      .select("id")
      .single();
    if (uploadErr) throw uploadErr;

    // Ensure the creator has an author identity.
    const { data: profile } = await supabase
      .from("profiles")
      .select("author_id, display_name, handle, hue, bio, country")
      .eq("id", userId)
      .maybeSingle();

    let authorId = profile?.author_id ?? null;
    if (!authorId) {
      authorId = `a-${userId.slice(0, 8)}`;
      await supabaseAdmin.from("authors").upsert(
        {
          id: authorId,
          user_id: userId,
          name: profile?.display_name ?? "New author",
          handle: profile?.handle ?? `u${userId.slice(0, 8)}`,
          verified: false,
          bio: profile?.bio ?? "",
          country: profile?.country ?? null,
          hue: profile?.hue ?? 280,
        },
        { onConflict: "id" },
      );
      await supabaseAdmin.from("profiles").update({ author_id: authorId }).eq("id", userId);
    }

    const { detectKind, extractUploadText } = await import("./extract.server");
    const bookId = `b-${crypto.randomUUID().slice(0, 12)}`;
    const kindOfFile = detectKind(sourceName, sourceMime);
    const isTextual = kindOfFile !== "unsupported";

    const { error: bookErr } = await supabaseAdmin.from("books").insert({
      id: bookId,
      owner_id: userId,
      title: data.title.trim(),
      author_id: authorId,
      kind: (["book", "story", "comic", "poem", "article", "essay", "confession", "series"].includes(
        data.kind,
      )
        ? data.kind
        : "book") as never,
      genre: "Fiction",
      language: "English",
      age_rating: "everyone" as never,
      rating: 0,
      readers: 0,
      followers: 0,
      year: new Date().getFullYear(),
      hue: profile?.hue ?? 280,
      summary: "",
      tags: [],
      audiobook: false,
      status: isTextual ? "processing" : "draft",
      source_path: sourcePath,
      source_kind: sourceName.split(".").pop()?.toLowerCase() ?? "bin",
      form: formForKind(data.form ?? "", data.kind),
    });
    if (bookErr) throw bookErr;

    const fail = async (message: string) => {
      await supabaseAdmin
        .from("books")
        .update({ processing_error: message, status: "draft" })
        .eq("id", bookId);
      await supabaseAdmin
        .from("uploads")
        .update({ status: "failed", book_id: bookId })
        .eq("id", uploadRow.id);
      await supabaseAdmin.from("notifications").insert({
        user_id: userId,
        kind: "upload",
        title: "Upload needs attention",
        body: `${sourceName}: ${message}`,
        link: `/book/${bookId}`,
      });
    };

    if (!isTextual) {
      const message = "Unsupported file type. Use PDF, EPUB, DOCX, TXT, Markdown or HTML.";
      await fail(message);
      return { bookId, chapters: 0, status: "failed", message };
    }

    const { data: file, error: dlErr } = await supabaseAdmin.storage
      .from("book-uploads")
      .download(sourcePath);
    if (dlErr || !file) throw dlErr ?? new Error("Could not read the uploaded file");

    let text = "";
    try {
      const extracted = await extractUploadText(
        await file.arrayBuffer(),
        sourceName,
        sourceMime,
      );
      text = extracted.text;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "We could not read text from this file.";
      await fail(message);
      return { bookId, chapters: 0, status: "failed", message };
    }

    if (text.replace(/\s/g, "").length < 200) {
      const message =
        "No readable text found — this file may be a scanned image. Try a text-based PDF or DOCX.";
      await fail(message);
      return { bookId, chapters: 0, status: "failed", message };
    }

    const { structureByForm, renderSectionHtml, sectionText, chunkText } = await import("./book-form");
    const form = formForKind(data.form ?? "", data.kind);
    const chapters = structureByForm(text, data.title.trim(), form).slice(0, 300);

    const rows = chapters.map((c, i) => {
      // Poems keep line breaks inside one paragraph per stanza; other forms use one paragraph per block.
      const paras = c.stanzas?.length ? c.stanzas.map((st) => st.join("\n")) : c.paragraphs.filter(Boolean);
      const words = paras.join(" ").split(/\s+/).length;
      return {
        book_id: bookId,
        idx: i + 1,
        title: c.title,
        minutes: Math.max(1, Math.round(words / 220)),
        discussions: 0,
        excerpt: (paras[0] ?? "").slice(0, 240),
        body_html: renderSectionHtml(c, i + 1),
        blocks: [
          { type: "section", section: c.section },
          ...paras.map((p) => ({ type: "paragraph", text: p })),
        ],
      };
    });

    if (rows.length) {
      const { error: chErr } = await supabaseAdmin.from("chapters").insert(rows);
      if (chErr) throw chErr;
    }

    // Knowledge base: keep the extracted text so Trace AI can answer questions about this book later.
    try {
      await supabaseAdmin.from("book_knowledge").delete().eq("book_id", bookId);
      const knowledge = chapters.flatMap((c, i) =>
        chunkText(sectionText(c)).map((content, k) => ({
          book_id: bookId,
          chapter_idx: i + 1,
          chunk_idx: k,
          heading: c.title,
          content,
        })),
      );
      for (let i = 0; i < knowledge.length; i += 200) {
        await supabaseAdmin.from("book_knowledge").insert(knowledge.slice(i, i + 200));
      }
    } catch (err) {
      console.error("[upload] knowledge store failed", err);
    }

    await supabaseAdmin
      .from("books")
      .update({
        status: "draft",
        processing_error: null,
        summary: (rows[0]?.excerpt ?? "").slice(0, 400),
      })
      .eq("id", bookId);
    await supabaseAdmin
      .from("uploads")
      .update({ status: "complete", book_id: bookId })
      .eq("id", uploadRow.id);
    await supabaseAdmin.from("notifications").insert({
      user_id: userId,
      kind: "upload",
      title: "Your book is ready to review",
      body: `${data.title} was converted into ${rows.length} chapters.`,
      link: `/publish/${bookId}`,
    });

    return {
      bookId,
      chapters: rows.length,
      status: "ready",
      message: `Converted into ${rows.length} responsive chapters.`,
    };
  });
