/**
 * Form-aware manuscript structuring and HTML rendering.
 * Pure functions (no server imports) so they can be unit-tested anywhere.
 *
 *  prose  → novels, non-fiction, essays, short stories, articles (paragraph flow)
 *  poetry → collections of poems (line breaks and stanzas preserved)
 *  play   → scripts (acts/scenes, speaker names and stage directions)
 */
import type { SectionKind } from "@/data/traceverse";
import { structureManuscript, type StructuredSection } from "./structure.server";

export type BookForm = "prose" | "poetry" | "play";

export interface FormSection {
  section: SectionKind;
  title: string;
  /** Prose paragraphs, or a flat list of play lines. */
  paragraphs: string[];
  /** Poems: stanzas, each an array of lines. */
  stanzas?: string[][];
}

export function formForKind(kind: string): BookForm {
  if (kind === "poem") return "poetry";
  if (kind === "play") return "play";
  return "prose";
}

const FRONT_BACK: [RegExp, SectionKind][] = [
  [/^dedication$/i, "dedication"],
  [/^epigraph$/i, "epigraph"],
  [/^(preface|foreword)\b/i, "preface"],
  [/^introduction\b/i, "introduction"],
  [/^prologue\b/i, "prologue"],
  [/^epilogue\b/i, "epilogue"],
  [/^afterword\b/i, "afterword"],
  [/^(acknowledg(e)?ments|author'?s note|about the author|notes)\b/i, "endnotes"],
];
const SKIP = /^((table of )?contents|copyright|all rights reserved)\b/i;

function frontBack(line: string): SectionKind | null {
  const t = line.trim();
  if (t.length > 50) return null;
  for (const [re, k] of FRONT_BACK) if (re.test(t)) return k;
  return null;
}

function clean(raw: string): string[] {
  return raw
    .replace(/\r/g, "")
    .replace(/­/g, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]+$/g, ""))
    .filter((l) => !/^(page\s*)?\d{1,4}$/i.test(l.trim()));
}

/** Group lines into blocks separated by one or more blank lines. */
function blocks(lines: string[]): string[][] {
  const out: string[][] = [];
  let cur: string[] = [];
  for (const l of lines) {
    if (l.trim() === "") {
      if (cur.length) out.push(cur);
      cur = [];
    } else cur.push(l.trim());
  }
  if (cur.length) out.push(cur);
  return out;
}

/** A single short line with no sentence punctuation looks like a poem title. */
function looksLikeTitle(b: string[]): boolean {
  if (b.length !== 1) return false;
  const t = b[0]!;
  if (t.length > 70 || t.length < 2) return false;
  if (/[.,;:!?]$/.test(t)) return false;
  return true;
}

function splitPoems(raw: string, bookTitle: string): FormSection[] {
  const bs = blocks(clean(raw));
  const out: FormSection[] = [];
  let cur: FormSection | null = null;
  let special: SectionKind | null = null;

  const push = () => {
    if (!cur) return;
    const has = (cur.stanzas?.length ?? 0) > 0;
    if (has) out.push(cur);
    cur = null;
  };

  for (let i = 0; i < bs.length; i++) {
    const b = bs[i]!;
    const head = b[0]!;
    if (SKIP.test(head)) {
      push();
      special = null;
      // A lone "Contents" heading is followed by its list as the next block; skip it too.
      if (b.length === 1 && /^(table of )?contents$/i.test(head) && bs[i + 1] && bs[i + 1]!.every((l) => l.length < 60)) i++;
      continue;
    }
    const fb = b.length === 1 ? frontBack(head) : null;
    if (fb) {
      push();
      special = fb;
      cur = { section: fb, title: head, paragraphs: [], stanzas: [] };
      continue;
    }
    const next = bs[i + 1];
    // New poem: a title block followed by a multi-line stanza (or by a second short block).
    if (looksLikeTitle(b) && next && (next.length > 1 || (bs[i + 2] && bs[i + 2]!.length > 1 && next.length === 1 && looksLikeTitle(next) === false))) {
      push();
      special = null;
      cur = { section: "poem", title: head.replace(/^\s*(\d+|[IVXLC]+)[.)]\s*/, "") || head, paragraphs: [], stanzas: [] };
      continue;
    }
    if (!cur) cur = { section: special ?? "poem", title: out.length ? `Poem ${out.length + 1}` : bookTitle, paragraphs: [], stanzas: [] };
    cur.stanzas!.push(b);
  }
  push();
  return out.map((s) => ({ ...s, paragraphs: (s.stanzas ?? []).flat() }));
}

const ACT = /^(act|scene)\s+([\dIVXLC]+|[a-z-]+)\b.*$/i;
const SPEAKER = /^([A-Z][A-Z0-9 .'-]{1,30})[:.]?\s*$/;

function splitPlay(raw: string, bookTitle: string): FormSection[] {
  const lines = clean(raw);
  const out: FormSection[] = [];
  let cur: FormSection | null = null;
  for (const l of lines) {
    const t = l.trim();
    if (!t) {
      cur?.paragraphs.push("");
      continue;
    }
    if (ACT.test(t) && t.length < 80) {
      if (cur && cur.section === "act" && !cur.paragraphs.some(Boolean)) {
        cur.title = `${cur.title} · ${t}`;
        continue;
      }
      if (cur) out.push(cur);
      cur = { section: "act", title: t, paragraphs: [] };
      continue;
    }
    const fb = frontBack(t);
    if (fb && t.length < 40) {
      if (cur) out.push(cur);
      cur = { section: fb, title: t, paragraphs: [] };
      continue;
    }
    if (!cur) cur = { section: "front", title: bookTitle, paragraphs: [] };
    cur.paragraphs.push(t);
  }
  if (cur) out.push(cur);
  return out
    .map((s) => ({ ...s, paragraphs: collapseBlank(s.paragraphs) }))
    .filter((s) => s.paragraphs.some(Boolean));
}

function collapseBlank(lines: string[]): string[] {
  const o: string[] = [];
  for (const l of lines) if (l !== "" || (o.length && o[o.length - 1] !== "")) o.push(l);
  while (o[0] === "") o.shift();
  while (o[o.length - 1] === "") o.pop();
  return o;
}

export function structureByForm(raw: string, bookTitle: string, form: BookForm): FormSection[] {
  if (form === "poetry") {
    const poems = splitPoems(raw, bookTitle);
    if (poems.length) return poems;
  }
  if (form === "play") {
    const acts = splitPlay(raw, bookTitle);
    if (acts.length) return acts;
  }
  return structureManuscript(raw, bookTitle).map((s: StructuredSection) => ({ ...s }));
}

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Sanitised HTML for one section. Every block gets a stable id (c{n}-p{k}) for bookmarks and highlights. */
export function renderSectionHtml(s: FormSection, n: number): string {
  if (s.stanzas && s.section === "poem" || s.stanzas?.length) {
    return `<div class="tv-poem">` +
      s.stanzas!
        .map((st, k) => `<p class="tv-stanza" id="c${n}-p${k + 1}">${st.map(esc).join("<br>")}</p>`)
        .join("\n") +
      `</div>`;
  }
  if (s.section === "act") {
    let k = 0;
    return s.paragraphs
      .map((l) => {
        if (!l) return "";
        k++;
        const sp = SPEAKER.exec(l);
        if (sp) return `<p class="tv-speaker" id="c${n}-p${k}">${esc(sp[1]!.trim())}</p>`;
        if (/^[\[(].*[\])]$/.test(l)) return `<p class="tv-direction" id="c${n}-p${k}"><em>${esc(l)}</em></p>`;
        const named = /^([A-Z][A-Z .'-]{1,30}):\s+(.+)$/.exec(l);
        if (named) return `<p class="tv-line" id="c${n}-p${k}"><strong class="tv-speaker">${esc(named[1]!.trim())}</strong> ${esc(named[2]!)}</p>`;
        return `<p class="tv-line" id="c${n}-p${k}">${esc(l)}</p>`;
      })
      .filter(Boolean)
      .join("\n");
  }
  return s.paragraphs.map((p, k) => `<p id="c${n}-p${k + 1}">${esc(p)}</p>`).join("\n");
}

/** Plain text of a section, used for excerpts and the AI knowledge base. */
export function sectionText(s: FormSection): string {
  return s.stanzas?.length ? s.stanzas.map((st) => st.join("\n")).join("\n\n") : s.paragraphs.filter(Boolean).join("\n\n");
}

/** Split text into overlapping-free passages (~900 chars) for retrieval. */
export function chunkText(text: string, max = 900): string[] {
  const parts = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const p of parts) {
    if (cur && cur.length + p.length > max) {
      out.push(cur);
      cur = "";
    }
    if (p.length > max * 1.5) {
      for (let i = 0; i < p.length; i += max) out.push(p.slice(i, i + max));
    } else cur = cur ? `${cur}\n\n${p}` : p;
  }
  if (cur) out.push(cur);
  return out;
}
