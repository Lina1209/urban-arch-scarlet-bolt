import { translateWithOwnedEngine } from "./libretranslate";
import { shouldUseOwnedArgos } from "./translate-routing";
import { memoRecall, memoRemember, memoStats } from "./memo";
import type { GlossaryEntry, MemoryPair } from "./model";

const CHUNK = 450;

export function detectLang(text: string) {
  const sample = text.slice(0, 4000);
  const cyr = (sample.match(/[А-Яа-яЁёӘәІіҢңҒғҮүҰұҚқӨөҺһ]/g) || []).length;
  const lat = (sample.match(/[A-Za-z]/g) || []).length;
  if (cyr >= lat && cyr > 0) return "ru";
  if (lat > 0) return "en";
  return "ru";
}

export function normalizeSegment(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

export function glossaryHits(source: string, glossary: GlossaryEntry[]) {
  const hay = source.toLowerCase();
  return glossary.filter((entry) => {
    const term = entry.source.trim().toLowerCase();
    return term.length > 0 && hay.includes(term);
  });
}

function escapeReg(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function applyGlossary(source: string, translated: string, glossary: GlossaryEntry[]) {
  let out = translated;
  for (const entry of glossary) {
    const term = entry.source.trim();
    const target = entry.target.trim();
    if (!term || !target) continue;
    if (!source.toLowerCase().includes(term.toLowerCase())) continue;
    out = out.replace(new RegExp(escapeReg(term), "gi"), target);
  }
  return out;
}

export function splitForMemory(text: string) {
  const parts = text
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let buf = "";
  const flush = () => {
    if (buf.trim()) chunks.push(buf.trim());
    buf = "";
  };
  for (const part of parts) {
    if (part.length > CHUNK) {
      flush();
      let rest = part;
      while (rest.length > CHUNK) {
        let cut = rest.lastIndexOf(" ", CHUNK);
        if (cut < CHUNK * 0.5) cut = CHUNK;
        chunks.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) chunks.push(rest);
      continue;
    }
    const next = buf ? `${buf}\n${part}` : part;
    if (next.length > CHUNK) {
      flush();
      buf = part;
    } else buf = next;
  }
  flush();
  return chunks;
}

export const engines = {
  open: { id: "open", label: "Argos EN→RU + MyMemory RU→EN/резерв", ready: true },
  google: { id: "google", label: "Google Переводчик", ready: false },
} as const;

async function myMemory(text: string, source: string, target: string, signal?: AbortSignal) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(`${source}|${target}`)}`;
  let response: Response;
  try {
    response = await fetch(url, signal ? { signal } : undefined);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new Error("Не удалось связаться с открытым каналом перевода. Проверьте сеть и повторите.");
  }
  if (response.status === 429) {
    const error = new Error("MyMemory ограничил частоту запросов (HTTP 429). Попробуйте позже.");
    error.name = "RateLimitError";
    throw error;
  }
  if (!response.ok) throw new Error("Открытый канал перевода сейчас не отвечает. Попробуйте ещё раз.");
  const data = (await response.json()) as {
    responseData?: { translatedText?: string };
    responseStatus?: number;
    quotaFinished?: boolean;
  };
  const translated = String(data.responseData?.translatedText ?? "");
  if (data.responseStatus === 429 || data.quotaFinished) {
    const error = new Error("MyMemory ограничил частоту запросов или исчерпал бесплатную квоту. Попробуйте позже.");
    error.name = "RateLimitError";
    throw error;
  }
  if (!translated || /MYMEMORY WARNING/i.test(translated)) {
    throw new Error("MyMemory не смог обработать этот фрагмент. Попробуйте позже или уменьшите размер фрагмента.");
  }
  return translated;
}

async function translateChunk(text: string, source: string, target: string, engine: "open" | "google" = "open", signal?: AbortSignal) {
  if (source === target) return text;
  if (engine === "google") {
    throw new Error("Google Переводчик ещё не подключён. Вёрстка редакции сохраняется — канал подменится, когда появится ключ.");
  }
  if (shouldUseOwnedArgos(source, target)) {
    try {
      return await translateWithOwnedEngine({ data: { text, source: "en", target: "ru" } });
    } catch (error) {
      if (signal?.aborted || (error instanceof Error && error.name === "AbortError")) throw error;
      // The free Render instance can restart while loading both directions; use the open fallback.
    }
  }
  return myMemory(text, source, target, signal);
}

export async function translatePiece(text: string, source: string, target: string, signal?: AbortSignal) {
  if (signal?.aborted) {
    const error = new Error("Перевод остановлен.");
    error.name = "AbortError";
    throw error;
  }
  const src = source === "auto" ? detectLang(text) : source;
  if (src === target) return text;
  const translated = await translateChunk(text, src, target, "open", signal);
  if (signal?.aborted) {
    const error = new Error("Перевод остановлен.");
    error.name = "AbortError";
    throw error;
  }
  return translated;
}


export type TranslationResult = {
  text: string;
  preview: string;
  fromMemory: number;
  truncated: boolean;
  learned: { source: string; target: string }[];
  srcLang: string;
  memo: ReturnType<typeof memoStats>;
};

const PREVIEW = 500;

export async function translateDocument(
  text: string,
  source: string,
  target: string,
  memory: MemoryPair[],
  glossary: GlossaryEntry[],
  onProgress: (label: string) => void,
  options?: { maxChunks?: number; engine?: "open" | "google" },
): Promise<TranslationResult> {
  const src = source === "auto" ? detectLang(text) : source;
  if (src === target) {
    return {
      text,
      preview: text.slice(0, PREVIEW),
      fromMemory: 0,
      truncated: false,
      learned: [],
      srcLang: src,
      memo: memoStats(),
    };
  }
  for (const pair of memory) {
    if (pair.srcLang === src && pair.tgtLang === target) memoRemember(`${src}|${target}|${normalizeSegment(pair.source)}`, pair.target);
  }
  const all = splitForMemory(text);
  if (!all.length) throw new Error("В документе нет текста для перевода.");
  const cap = Math.min(4000, Math.max(1, options?.maxChunks ?? all.length));
  const engine = options?.engine ?? "open";
  const chunks = all.slice(0, cap);
  const out: string[] = [];
  const learned: { source: string; target: string }[] = [];
  let fromMemory = 0;
  for (let i = 0; i < chunks.length; i++) {
    onProgress(`Мемо держит фрагмент ${i + 1} из ${chunks.length}`);
    const key = normalizeSegment(chunks[i]);
    const cacheKey = `${src}|${target}|${key}`;
    const hit = memoRecall(cacheKey);
    if (hit) {
      out.push(applyGlossary(key, hit, glossary));
      fromMemory += 1;
      continue;
    }
    const raw = memoRemember(cacheKey, applyGlossary(key, await translateChunk(key, src, target, engine), glossary));
    out.push(raw);
    learned.push({ source: key, target: raw });
    if (i < chunks.length - 1) await new Promise((resolve) => setTimeout(resolve, cap > 36 ? 120 : 280));
  }
  onProgress("Собираем перевод");
  const translated = out.join("\n\n");
  return {
    text: translated,
    preview: translated.slice(0, PREVIEW),
    fromMemory,
    truncated: all.length > chunks.length,
    learned,
    srcLang: src,
    memo: memoStats(),
  };
}
