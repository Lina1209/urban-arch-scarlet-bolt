import { shouldTranslate } from "./file-markup.ts";

type Box = { text: string; x: number; y: number; width: number; height: number };
type Rgb = [number, number, number];

type OcrLine = { text?: string; confidence?: number; bbox?: { x0: number; y0: number; x1: number; y1: number } };
type OcrModule = {
  createWorker: (languages: string, oem?: number, options?: Record<string, unknown>) => Promise<{
    recognize: (image: HTMLCanvasElement, options?: Record<string, unknown>, output?: { blocks?: boolean }) => Promise<{
      data: { blocks?: Array<{ paragraphs?: Array<{ lines?: OcrLine[] }> }> | null };
    }>;
    terminate: () => Promise<void>;
  }>;
};

const TESSERACT_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@6/+esm";
const OCR_LANGUAGES: Record<string, string> = {
  ru: "rus", en: "eng", kk: "kaz", de: "deu", fr: "fra", es: "spa",
  it: "ita", pt: "por", tr: "tur", uk: "ukr", pl: "pol", zh: "chi_sim",
};

function languageForOcr(source: string): string {
  const code = source.toLowerCase().split("-")[0];
  if (code === "auto") throw new Error("Для перевода JPG/PNG выберите язык оригинала вручную.");
  const language = OCR_LANGUAGES[code];
  if (!language) throw new Error("OCR пока не поддерживает выбранный язык. Выберите русский, английский или другой доступный язык.");
  return language;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function imageOutputMime(fileName: string, mimeType: string): "image/png" | "image/jpeg" {
  return mimeType.toLowerCase() === "image/png" || /\\.png$/i.test(fileName)
    ? "image/png"
    : "image/jpeg";
}

export function isUniformBackground(samples: Rgb[], tolerance = 38): boolean {
  if (samples.length < 4) return false;
  for (let channel = 0; channel < 3; channel += 1) {
    const values = samples.map((sample) => sample[channel]);
    if (Math.max(...values) - Math.min(...values) > tolerance) return false;
  }
  return true;
}

function backgroundAround(ctx: CanvasRenderingContext2D, box: Box): Rgb | null {
  const pad = Math.max(3, Math.min(12, box.height * 0.18));
  const x0 = box.x, y0 = box.y, x1 = box.x + box.width, y1 = box.y + box.height;
  const points = [
    [x0 + box.width * 0.5, y0 - pad], [x0 + box.width * 0.5, y1 + pad],
    [x0 - pad, y0 + box.height * 0.5], [x1 + pad, y0 + box.height * 0.5],
    [x0 - pad, y0 - pad], [x1 + pad, y0 - pad],
    [x0 - pad, y1 + pad], [x1 + pad, y1 + pad],
  ];
  const samples: Rgb[] = [];
  const alphas: number[] = [];
  try {
    for (const [px, py] of points) {
      const x = Math.round(clamp(px, 0, ctx.canvas.width - 1));
      const y = Math.round(clamp(py, 0, ctx.canvas.height - 1));
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      samples.push([pixel[0], pixel[1], pixel[2]]);
      alphas.push(pixel[3]);
    }
  } catch {
    return null;
  }
  if (!isUniformBackground(samples) || alphas.some((alpha) => alpha < 240)) return null;
  return [0, 1, 2].map((channel) => Math.round(samples.reduce((sum, item) => sum + item[channel], 0) / samples.length)) as Rgb;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const rows: string[] = [];
  let row = words[0];
  for (const word of words.slice(1)) {
    const candidate = `${row} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth) row = candidate;
    else {
      rows.push(row);
      row = word;
    }
  }
  rows.push(row);
  return rows;
}

function paintTranslatedLine(ctx: CanvasRenderingContext2D, box: Box, translated: string, rtl: boolean): boolean {
  const bg = backgroundAround(ctx, box);
  if (!bg) return false;
  const padX = Math.max(2, box.height * 0.08);
  const padY = Math.max(1, box.height * 0.08);
  const x = clamp(box.x - padX, 0, ctx.canvas.width);
  const y = clamp(box.y - padY, 0, ctx.canvas.height);
  const right = clamp(box.x + box.width + padX, 0, ctx.canvas.width);
  const bottom = clamp(box.y + box.height + padY, 0, ctx.canvas.height);
  const width = right - x, height = bottom - y;
  if (width < 4 || height < 6) return false;
  const luminance = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255;
  ctx.fillStyle = luminance > 0.58 ? "#171512" : "#fffaf0";
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = rtl ? "right" : "left";
  ctx.textBaseline = "middle";
  const maxWidth = Math.max(4, width - padX * 2);
  let fontSize = Math.max(6, Math.min(box.height * 0.82, height * 0.78));
  let rows: string[] = [];
  while (fontSize >= 5) {
    ctx.font = `${fontSize}px Arial, sans-serif`;
    rows = wrapText(ctx, translated, maxWidth);
    if (rows.length > 0 && rows.length <= 2 && rows.length * fontSize * 1.05 <= height * 0.94) break;
    fontSize -= 0.5;
  }
  if (!rows.length || rows.length > 2 || rows.length * fontSize * 1.05 > height * 0.94) return false;
  ctx.fillStyle = `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = luminance > 0.58 ? "#171512" : "#fffaf0";
  const lineHeight = fontSize * 1.05;
  let baseline = y + (height - rows.length * lineHeight) / 2 + lineHeight / 2;
  const anchor = rtl ? right - padX : x + padX;
  for (const row of rows) {
    ctx.fillText(row, anchor, baseline, maxWidth);
    baseline += lineHeight;
  }
  return true;
}

async function recognizeImage(canvas: HTMLCanvasElement, language: string, signal?: AbortSignal): Promise<Box[]> {
  if (signal?.aborted) throw new DOMException("Перевод остановлен.", "AbortError");
  const scale = Math.min(1, 2400 / Math.max(canvas.width, canvas.height));
  const ocrCanvas = document.createElement("canvas");
  ocrCanvas.width = Math.max(1, Math.round(canvas.width * scale));
  ocrCanvas.height = Math.max(1, Math.round(canvas.height * scale));
  const ocrContext = ocrCanvas.getContext("2d");
  if (!ocrContext) throw new Error("Не удалось подготовить изображение для OCR.");
  ocrContext.drawImage(canvas, 0, 0, ocrCanvas.width, ocrCanvas.height);
  let worker: Awaited<ReturnType<OcrModule["createWorker"]>> | null = null;
  try {
    const tesseract = await import(/* @vite-ignore */ TESSERACT_URL) as unknown as OcrModule;
    worker = await tesseract.createWorker(language, 1, {
      workerPath: "https://cdn.jsdelivr.net/npm/tesseract.js@6/dist/worker.min.js",
      langPath: "https://tessdata.projectnaptha.com/4.0.0",
      corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@6",
    });
    const result = await worker.recognize(ocrCanvas, {}, { blocks: true });
    if (signal?.aborted) throw new DOMException("Перевод остановлен.", "AbortError");
    const rows = (result.data.blocks ?? []).flatMap((block) =>
      (block.paragraphs ?? []).flatMap((paragraph) => paragraph.lines ?? []),
    );
    const sx = canvas.width / ocrCanvas.width, sy = canvas.height / ocrCanvas.height;
    return rows.flatMap((line) => {
      const text = (line.text ?? "").replace(/\s+/g, " ").trim();
      const bbox = line.bbox;
      if (!shouldTranslate(text) || (line.confidence ?? 100) < 35 || !bbox) return [];
      return [{
        text,
        x: bbox.x0 * sx,
        y: bbox.y0 * sy,
        width: Math.max(1, (bbox.x1 - bbox.x0) * sx),
        height: Math.max(1, (bbox.y1 - bbox.y0) * sy),
      }];
    });
  } finally {
    ocrCanvas.width = 0;
    ocrCanvas.height = 0;
    await worker?.terminate();
  }
}

export async function translateImageFile(
  file: File,
  source: string,
  target: string,
  translate: (phrases: string[]) => Promise<Map<string, string>>,
  signal?: AbortSignal,
): Promise<{ blob: Blob; preview: string; fragments: number; skipped: number }> {
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") {
    throw new Error("Перевод изображения доступен в браузере.");
  }
  const language = languageForOcr(source);
  const bitmap = await createImageBitmap(file);
  if (bitmap.width * bitmap.height > 25_000_000) {
    bitmap.close();
    throw new Error("Изображение слишком большое для безопасной обработки. Уменьшите JPG/PNG и повторите.");
  }
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    bitmap.close();
    throw new Error("Не удалось открыть изображение для обработки.");
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  try {
    const boxes = await recognizeImage(canvas, language, signal);
    if (!boxes.length) throw new Error("На изображении не найден текст для перевода.");
    const phrases = boxes.map((box) => box.text);
    const dict = await translate(phrases);
    if (signal?.aborted) throw new DOMException("Перевод остановлен.", "AbortError");
    let skipped = 0;
    for (let index = 0; index < boxes.length; index += 1) {
      const translated = dict.get(phrases[index]) ?? phrases[index];
      if (!translated || !paintTranslatedLine(ctx, boxes[index], translated, /^(ar|fa|he|ur)(-|$)/i.test(target))) skipped += 1;
    }
    const mime = imageOutputMime(file.name, file.type);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.96));
    if (!blob) throw new Error("Не удалось сохранить переведённое изображение.");
    const preview = boxes.map((box) => dict.get(box.text) ?? box.text).join("\n\n");
    return { blob, preview, fragments: new Set(phrases).size, skipped };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
