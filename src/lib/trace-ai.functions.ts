import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

export type TraceAITask =
  | "chat"
  | "summary"
  | "analysis"
  | "explain"
  | "recommend"
  | "quiz"
  | "flashcards"
  | "translate"
  | "creator";

export interface TraceAIInput {
  task: TraceAITask;
  prompt: string;
  /** Human-readable context label (book, chapter, profile…). */
  context?: string;
  /** Optional passage/excerpt the model should ground its answer in. */
  passage?: string;
  /** Target language for translate tasks. */
  language?: string;
  contextRef?: string;
  /** When set, answers are grounded in the stored text of this book (published, or your own). */
  bookId?: string;
}

export interface TraceAIResult {
  text: string;
  task: TraceAITask;
  limited?: boolean;
}

const SYSTEM: Record<TraceAITask, string> = {
  chat: "Answer the reader's question about the work. Be warm, concise and spoiler-aware.",
  summary: "Summarise clearly in short paragraphs, no spoilers beyond what is provided.",
  analysis: "Analyse themes, structure, characters and craft. Be specific and grounded.",
  explain: "Explain the passage in plain language a curious reader would enjoy.",
  recommend: "Recommend 3-5 titles with one sentence each on why they fit.",
  quiz: "Write 5 comprehension questions with answers, numbered.",
  flashcards: "Write 8 flashcards as 'Q: … / A: …' lines.",
  translate: "Translate faithfully, preserving tone and literary register.",
  creator: "Help the creator with titles, blurbs, readability and age-rating advice.",
};

/** Free-tier daily message allowance for signed-in readers. */
const FREE_DAILY_MESSAGES = 40;

/**
 * Trace AI gateway. The frontend never sees provider keys or model names —
 * the underlying model can be swapped here without touching any UI.
 */
export const askTraceAI = createServerFn({ method: "POST" })
  .inputValidator((input: TraceAIInput) => {
    if (!input?.prompt?.trim()) throw new Error("Empty prompt");
    return { ...input, prompt: input.prompt.slice(0, 4000) };
  })
  .handler(async ({ data }): Promise<TraceAIResult> => {
    const apiKey = process.env["AI_API_KEY"] || process.env["LOVABLE_API_KEY"];
    const baseUrl = (
      process.env["AI_BASE_URL"] ||
      (process.env["AI_API_KEY"] ? "https://openrouter.ai/api/v1" : "https://ai.gateway.lovable.dev/v1")
    ).replace(/\/$/, "");
    if (!apiKey) {
      return { text: "Trace AI is not configured yet.", task: data.task };
    }

    // Optional identity: Trace AI works signed-out, but usage is metered per user.
    let userId: string | null = null;
    const authHeader = getRequestHeader("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      try {
        const { createClient } = await import("@supabase/supabase-js");
        const url = process.env["SUPABASE_URL"]!;
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
        const anon = createClient(url, key, {
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
        });
        const token = authHeader.slice(7);
        const { data: claims } = await anon.auth.getClaims(token);
        userId = (claims?.claims?.sub as string | undefined) ?? null;
      } catch {
        userId = null;
      }
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (userId) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count } = await supabaseAdmin
        .from("ai_usage")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", since);
      if ((count ?? 0) >= FREE_DAILY_MESSAGES) {
        return {
          task: data.task,
          limited: true,
          text: "You've reached today's free Trace AI limit. It resets in 24 hours — Trace AI Premium will lift it entirely.",
        };
      }
    }

    // Ground the answer in the book's stored text when a book is given.
    let grounding = "";
    if (data.bookId) {
      try {
        const { data: book } = await supabaseAdmin
          .from("books")
          .select("status, owner_id, title")
          .eq("id", data.bookId)
          .maybeSingle();
        if (book && (book.status === "published" || (userId && book.owner_id === userId))) {
          const terms = [...new Set((data.prompt.toLowerCase().match(/[\p{L}\p{N}']{4,}/gu) ?? []))].slice(0, 12);
          let passages: { heading: string; content: string }[] = [];
          if (terms.length) {
            const { data: hits } = await supabaseAdmin.rpc("search_book_knowledge", {
              p_book_id: data.bookId,
              p_query: terms.join(" or "),
              p_limit: 6,
            });
            passages = hits ?? [];
          }
          if (!passages.length) {
            const { data: first } = await supabaseAdmin
              .from("book_knowledge")
              .select("heading, content")
              .eq("book_id", data.bookId)
              .order("chapter_idx")
              .order("chunk_idx")
              .limit(4);
            passages = first ?? [];
          }
          if (passages.length) {
            grounding = `Excerpts from "${book.title}" (answer from these; if they do not contain the answer, say so):\n` +
              passages.map((p) => `[${p.heading}]\n${p.content}`).join("\n---\n");
          }
        }
      } catch (err) {
        console.error("[trace-ai] grounding failed", err);
      }
    }

    const model = process.env["AI_MODEL"] || "google/gemini-2.5-flash";
    const parts = [
      grounding.slice(0, 9000),
      data.context ? `Context: ${data.context}` : "",
      data.language ? `Target language: ${data.language}` : "",
      data.passage ? `Passage:\n"""${data.passage.slice(0, 6000)}"""` : "",
      data.prompt,
    ].filter(Boolean);

    let text = "";
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: `You are Trace AI, the reading intelligence of TraceVerse by Trace Organization. ${SYSTEM[data.task] ?? SYSTEM.chat} Never mention which AI provider or model powers you.`,
            },
            { role: "user", content: parts.join("\n\n") },
          ],
        }),
      });

      if (res.status === 429) {
        return { task: data.task, limited: true, text: "Trace AI is busy right now. Try again in a moment." };
      }
      if (res.status === 402) {
        return { task: data.task, limited: true, text: "Trace AI credits are exhausted for this workspace." };
      }
      if (!res.ok) throw new Error(`gateway ${res.status}`);

      const json = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      text = json.choices?.[0]?.message?.content?.trim() ?? "";
    } catch (err) {
      console.error("[trace-ai] gateway error", err);
      return { task: data.task, text: "Trace AI couldn't answer that just now. Please try again." };
    }

    try {
      await supabaseAdmin.from("ai_usage").insert({
        user_id: userId,
        task: data.task,
        model,
        context_ref: data.contextRef ?? data.context ?? null,
        input_chars: parts.join("\n\n").length,
        output_chars: text.length,
      });
    } catch (err) {
      console.error("[trace-ai] usage log failed", err);
    }

    return { task: data.task, text: text || "No answer was generated." };
  });
