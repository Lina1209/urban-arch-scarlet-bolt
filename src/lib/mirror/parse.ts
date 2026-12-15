import { decodeRtfBytes, extractRtfText } from "./rtf.ts";
import { loadPdfjs } from "./file-pdf.ts";

export type Extracted = { text: string; title: string; physicalPages: number | null };

/** Keep source spacing around replacement text when rebuilding structured document paragraphs. */
export function preserveOuterWhitespace(original: string, translated: string) {
  const leading = /^\s*/.exec(original)?.[0] ?? "";
  const trailing = /\s*$/.exec(original)?.[0] ?? "";
  return leading + translated.trim() + trailing;
}

/**
 * Keep the original number and order of inline text runs while distributing
 * translated words by each run's original text length.
 */
export function distributeTranslatedSegments(originalSegments: string[], translated: string) {
  const words = translated.match(/\S+\s*/g) ?? [];
  if (!originalSegments.length) return [];
  if (originalSegments.length === 1) return [preserveOuterWhitespace(originalSegments[0], translated)];
  const weights = originalSegments.map((segment) => segment.trim().length);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  if (!totalWeight || !words.length) return originalSegments.map((segment) => segment);
  const nonEmptyAfter = (index: number) => weights.slice(index + 1).filter((weight) => weight > 0).length;
  const result: string[] = [];
  let consumed = 0;
  let cumulativeWeight = 0;
  for (let index = 0; index < originalSegments.length; index++) {
    const segment = originalSegments[index];
    const weight = weights[index];
    if (!weight) {
      result.push(segment);
      continue;
    }
    cumulativeWeight += weight;
    const remainingRuns = nonEmptyAfter(index);
    let end = index === originalSegments.length - 1
      ? words.length
      : Math.round((cumulativeWeight / totalWeight) * words.length);
    if (words.length - consumed > remainingRuns) end = Math.max(end, consumed + 1);
    end = Math.min(words.length - remainingRuns, Math.max(consumed, end));
    let chunk = words.slice(consumed, end).join("").trimStart();
    const leading = /^\s*/.exec(segment)?.[0] ?? "";
    const trailing = /\s*$/.exec(segment)?.[0] ?? "";
    const nextLeading = index < originalSegments.length - 1
      ? /^\s*/.exec(originalSegments[index + 1])?.[0] ?? ""
      : "";
    if (trailing || nextLeading) chunk = chunk.trimEnd();
    result.push(leading + chunk + trailing);
    consumed = end;
  }
  return result;
}



const MAMMOTH = "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js";
const JSZIP = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
const TESS = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
const XLSX = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";

const loads = new Map<string, Promise<void>>();

function loadScript(src: string) {
  const cached = loads.get(src);
  if (cached) return cached;
  const pending = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Не удалось загрузить модуль чтения файла."));
    document.head.appendChild(script);
  });
  loads.set(src, pending);
  return pending;
}

type OcrWorker = { recognize: (image: CanvasImageSource | File) => Promise<{ data: { text?: string } }> };

let ocrPromise: Promise<OcrWorker> | null = null;

async function ocrWorker() {
  if (!ocrPromise) {
    ocrPromise = (async () => {
      await loadScript(TESS);
      const Tesseract = (window as unknown as { Tesseract: { createWorker: (lang: string) => Promise<OcrWorker> } }).Tesseract;
      return Tesseract.createWorker("rus+eng");
    })();
  }
  return ocrPromise;
}

async function ocrImage(source: CanvasImageSource | File) {
  const worker = await ocrWorker();
  const result = await worker.recognize(source);
  return (result.data.text || "").trim();
}

function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|li|tr|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** Convert worksheet rows into readable, tab-separated text without dropping sheet boundaries. */
export function formatSpreadsheetSheets(sheets: Array<{ name: string; rows: unknown[][] }>) {
  return sheets
    .map(({ name, rows }) => {
      const lines = rows
        .map((row) => row.map((cell) => String(cell ?? "").replace(/\s+/g, " ").trim()).join("\t").replace(/\t+$/g, ""))
        .filter((line) => line.trim().length > 0);
      return lines.length ? `Лист: ${name}\n${lines.join("\n")}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

async function readSpreadsheet(buf: ArrayBuffer, name: string): Promise<Extracted> {
  await loadScript(XLSX);
  const library = (window as unknown as {
    XLSX: {
      read: (data: ArrayBuffer, options: { type: "array"; cellDates: boolean }) => {
        SheetNames: string[];
        Sheets: Record<string, unknown>;
      };
      utils: {
        sheet_to_json: (sheet: unknown, options: { header: 1; raw: false; defval: string; blankrows: false }) => unknown[][];
      };
    };
  }).XLSX;
  const workbook = library.read(buf, { type: "array", cellDates: true });
  const sheets = workbook.SheetNames.map((sheetName) => ({
    name: sheetName,
    rows: library.utils.sheet_to_json(workbook.Sheets[sheetName], {
      header: 1,
      raw: false,
      defval: "",
      blankrows: false,
    }),
  }));
  const text = formatSpreadsheetSheets(sheets);
  if (!text) throw new Error("В книге Excel нет заполненных ячеек.");
  return { text, title: name.replace(/\.[^.]+$/, "") || "Книга Excel", physicalPages: null };
}

function attr(tag: string, name: string) {
  const match = new RegExp(`${name}\\s*=\\s*"([^"]*)"`, "i").exec(tag);
  return match?.[1] ?? "";
}

function joinZip(dir: string, href: string) {
  const clean = decodeURIComponent(href.split("#")[0]);
  const stack = dir ? dir.split("/").filter(Boolean) : [];
  for (const part of clean.split("/")) {
    if (part === "..") stack.pop();
    else if (part && part !== ".") stack.push(part);
  }
  return stack.join("/");
}

async function readEpub(buf: ArrayBuffer) {
  await loadScript(JSZIP);
  const JSZip = (window as unknown as { JSZip: { loadAsync: (data: ArrayBuffer) => Promise<Zip> } }).JSZip;
  const zip = await JSZip.loadAsync(buf);
  const container = await zip.file("META-INF/container.xml")?.async("string");
  if (!container) throw new Error("В EPUB нет META-INF/container.xml.");
  const root = /full-path="([^"]+)"/i.exec(container)?.[1];
  if (!root) throw new Error("В EPUB не найден корень книги.");
  const opf = await zip.file(root)?.async("string");
  if (!opf) throw new Error("Не удалось прочитать оглавление EPUB.");
  const dir = root.split("/").slice(0, -1).join("/");
  const manifest = new Map<string, string>();
  for (const tag of opf.match(/<item\b[^>]*>/gi) || []) {
    const id = attr(tag, "id");
    const href = attr(tag, "href");
    if (id && href) manifest.set(id, href);
  }
  const title = /<dc:title[^>]*>([^<]+)<\/dc:title>/i.exec(opf)?.[1]?.trim() || "Книга EPUB";
  const parts: string[] = [];
  for (const tag of opf.match(/<itemref\b[^>]*>/gi) || []) {
    const href = manifest.get(attr(tag, "idref"));
    if (!href) continue;
    const file = zip.file(joinZip(dir, href));
    if (!file) continue;
    const html = await file.async("string");
    const text = htmlToText(html);
    if (text) parts.push(text);
  }
  if (!parts.length) throw new Error("В EPUB не нашлось текстовых глав.");
  return { text: parts.join("\n\n"), title, physicalPages: null };
}

type ZipFile = { async: (type: "string") => Promise<string> };
type Zip = {
  file: (name: string) => ZipFile | null;
  files?: Record<string, { dir?: boolean; name?: string }>;
};

function readFb2(xml: string) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("FB2 повреждён: XML не читается.");
  const nodes = [...doc.getElementsByTagName("*")];
  const title = nodes.find((node) => node.localName === "book-title")?.textContent?.trim() || "Книга FB2";
  const parts: string[] = [];
  for (const node of nodes) {
    if (!["p", "title", "subtitle", "text-author"].includes(node.localName || "")) continue;
    if ([...node.children].some((child) => child.localName === "p")) continue;
    const text = node.textContent?.trim();
    if (text) parts.push(text);
  }
  if (!parts.length) throw new Error("В FB2 нет абзацев.");
  return { text: parts.join("\n\n"), title, physicalPages: null };
}

async function readPresentation(buf: ArrayBuffer, name: string): Promise<Extracted> {
  await loadScript(JSZIP);
  const JSZip = (window as unknown as { JSZip: { loadAsync: (data: ArrayBuffer) => Promise<{ files: Record<string, { dir?: boolean; async: (type: "string") => Promise<string> }> }> } }).JSZip;
  const zip = await JSZip.loadAsync(buf);
  const slidePaths = Object.keys(zip.files)
    .filter((path) => {
      const base = path.split("/").pop() || "";
      return path.startsWith("ppt/slides/") && base.startsWith("slide") && base.endsWith(".xml") && /^\d+$/i.test(base.slice(5, -4)) && !zip.files[path].dir;
    })
    .sort((left, right) => {
      const a = Number((left.split("/").pop() || "").slice(5, -4));
      const b = Number((right.split("/").pop() || "").slice(5, -4));
      return a - b;
    });
  if (!slidePaths.length) throw new Error("В презентации PowerPoint не найдены слайды.");
  const parts: string[] = [];
  for (const path of slidePaths) {
    const text = htmlToText(await zip.files[path].async("string"));
    if (text) parts.push(text);
  }
  const notePaths = Object.keys(zip.files)
    .filter((path) => {
      const base = path.split("/").pop() || "";
      return path.startsWith("ppt/notesSlides/") && base.startsWith("notesSlide") && base.endsWith(".xml") && /^\d+$/i.test(base.slice(10, -4)) && !zip.files[path].dir;
    })
    .sort();
  for (const path of notePaths) {
    const text = htmlToText(await zip.files[path].async("string"));
    if (text) parts.push(text);
  }
  if (!parts.length) throw new Error("В презентации PowerPoint не найден текст.");
  return { text: parts.join("\n\n"), title: name.replace(/\.[^.]+$/, "") || "Презентация", physicalPages: slidePaths.length };
}

async function readPdf(buf: ArrayBuffer, onProgress: (label: string) => void, forceOcr = false) {
  const pdfjsLib = await loadPdfjs();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise as unknown as PdfDocument;
  const parts: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    onProgress(`Читаем PDF, страница ${i} из ${pdf.numPages}`);
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (!needsPdfOcr(text, forceOcr)) {
      parts.push(text);
      page.cleanup?.();
      continue;
    }
    onProgress(`Распознаём скан, страница ${i} из ${pdf.numPages}`);
    const viewport = page.getViewport({ scale: 1.4 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (text) parts.push(text);
      page.cleanup?.();
      continue;
    }
    try {
      await page.render({ canvas, viewport }).promise;
      const recognized = await ocrImage(canvas);
      const pageText = preferRecognizedText(text, recognized);
      if (pageText) parts.push(pageText);
    } finally {
      // Release the potentially large page bitmap before moving to the next page.
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup?.();
    }
  }
  if (!parts.length) throw new Error("В PDF не нашлось текста. Если это скан, попробуйте фото страницы целиком.");
  return { text: parts.join("\n\n"), title: "Документ PDF", physicalPages: pdf.numPages };
}

export function needsPdfOcr(text: string, forceOcr = false) {
  return forceOcr || text.trim().length <= 40;
}

/** Prefer OCR for scanned pages, but never discard embedded text if OCR returns nothing. */
export function preferRecognizedText(embeddedText: string, recognizedText: string) {
  return recognizedText.trim() || embeddedText.trim();
}

type PdfDocument = {
  numPages: number;
  getPage: (n: number) => Promise<{
    getTextContent: () => Promise<{ items: Array<{ str?: string }> }>;
    getViewport: (opts: { scale: number }) => { width: number; height: number };
    render: (opts: { canvas: HTMLCanvasElement; viewport: { width: number; height: number } }) => { promise: Promise<void> };
    cleanup?: () => void;
  }>;
};

function looksBinary(text: string) {
  return text.includes("\u0000");
}

function decodeBook(buf: ArrayBuffer) {
  const head = new TextDecoder("utf-8").decode(buf.slice(0, 240));
  if (/encoding=["']windows-1251["']/i.test(head) || /encoding=["']cp1251["']/i.test(head)) {
    return new TextDecoder("windows-1251").decode(buf);
  }
  const utf8 = new TextDecoder("utf-8").decode(buf);
  if ((utf8.match(/\uFFFD/g) || []).length > 8) {
    try {
      return new TextDecoder("windows-1251").decode(buf);
    } catch {
      return utf8;
    }
  }
  return utf8;
}

function oleText(buf: ArrayBuffer) {
  const words = new Uint16Array(buf);
  let out = "";
  let run = "";
  for (let i = 0; i < words.length; i++) {
    const code = words[i];
    const ok = code === 10 || code === 13 || (code >= 32 && code !== 0xfffe && code < 0xfff0);
    if (ok) run += String.fromCharCode(code);
    else {
      if (run.trim().length > 30) out += `${run.trim()}\n`;
      run = "";
    }
  }
  if (run.trim().length > 30) out += run.trim();
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

async function openZip(buf: ArrayBuffer) {
  await loadScript(JSZIP);
  const JSZip = (window as unknown as { JSZip: { loadAsync: (data: ArrayBuffer) => Promise<Zip> } }).JSZip;
  return JSZip.loadAsync(buf);
}

async function readZipBook(buf: ArrayBuffer, name: string): Promise<Extracted> {
  const zip = await openZip(buf);
  if (zip.file("META-INF/container.xml")) return readEpub(buf);
  const odt = zip.file("content.xml");
  if (odt) {
    const xml = String(await odt.async("string"));
    const text = htmlToText(xml);
    if (!text) throw new Error("В документе ODT нет текста.");
    return { text, title: name.replace(/\.[^.]+$/, ""), physicalPages: null };
  }
  const names = Object.keys(zip.files || {});
  const fb2Name = names.find((item) => item.toLowerCase().endsWith(".fb2") && !zip.files?.[item]?.dir);
  if (fb2Name) {
    const xml = String(await zip.file(fb2Name)?.async("string"));
    const parsed = readFb2(xml);
    return { ...parsed, title: parsed.title || name.replace(/\.[^.]+$/, "") };
  }
  const htmlName = names.find((item) => /\.(x?html|htm)$/i.test(item) && !zip.files?.[item]?.dir);
  if (htmlName) {
    const html = String(await zip.file(htmlName)?.async("string"));
    const text = htmlToText(html);
    if (text) return { text, title: name.replace(/\.[^.]+$/, ""), physicalPages: null };
  }
  throw new Error("В архиве нет книги FB2, EPUB или HTML.");
}

export async function extractFile(
  file: File,
  onProgress: (label: string) => void,
  options?: { forceOcr?: boolean; maxBytes?: number },
): Promise<Extracted> {
  const limit = options?.maxBytes ?? 15 * 1024 * 1024;
  if (file.size > limit) throw new Error("Файл больше 15 МБ. Откройте книгу поменьше или разрежьте PDF.");
  const name = file.name || "Документ";
  const lower = name.toLowerCase();
  const ext = lower.split(".").pop() || "";
  const title = name.replace(/\.[^.]+$/, "") || "Книга";
  onProgress("Читаем файл");

  if (file.type.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "bmp", "tif", "tiff", "heic"].includes(ext)) {
    onProgress("Распознаём фото страницы");
    const text = await ocrImage(file);
    if (!text) throw new Error("На фото не удалось разобрать текст. Снимите страницу целиком, без сильного наклона.");
    return { text, title, physicalPages: 1 };
  }

  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const magic = String.fromCharCode(...bytes.slice(0, 5));
  const head = new TextDecoder("utf-8").decode(buf.slice(0, 400)).trimStart();
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const isPdf = magic.startsWith("%PDF");
  const isRtf = head.startsWith("{\\rtf");
  const isHtml = /^<!doctype html|^<html[\s>]|^<\?xml[^>]*html/i.test(head) || /<html[\s>]/i.test(head.slice(0, 200));
  const isFb2 = /<FictionBook[\s>]/i.test(head) || lower.endsWith(".fb2");
  const isDocx = lower.endsWith(".docx") || lower.endsWith(".docm") || file.type.includes("wordprocessingml");
  const isOdt = lower.endsWith(".odt") || file.type.includes("opendocument.text");
  const isEpub = lower.endsWith(".epub") || file.type.includes("epub");
  const isPresentation = ["pptx", "pptm"].includes(ext) || file.type.includes("presentationml");
  const isZipBook = isZip && (lower.endsWith(".zip") || lower.endsWith(".fb2.zip") || isEpub || isOdt || isDocx);

  if (["xlsx", "xls", "xlsm"].includes(ext) || file.type.includes("spreadsheet") || file.type.includes("excel")) return readSpreadsheet(buf, name);
  if (isPdf || ext === "pdf" || file.type === "application/pdf") return readPdf(buf, onProgress, Boolean(options?.forceOcr));
  if (isPresentation) return readPresentation(buf, name);
  if (isRtf || ext === "rtf") {
    const text = extractRtfText(decodeRtfBytes(bytes));
    if (!text) throw new Error("В RTF не осталось текста.");
    return { text, title, physicalPages: null };
  }
  if (isFb2 && !isZip) {
    const parsed = readFb2(decodeBook(buf));
    return { ...parsed, title: parsed.title || title };
  }
  if (isHtml || ["html", "htm", "xhtml"].includes(ext)) {
    const text = htmlToText(decodeBook(buf));
    if (!text) throw new Error("На странице HTML нет текста.");
    return { text, title, physicalPages: null };
  }
  if (isDocx) {
    await loadScript(MAMMOTH);
    const mammoth = (window as unknown as { mammoth: { extractRawText: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value?: string }> } }).mammoth;
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    const text = (result.value || "").trim();
    if (!text) throw new Error("В документе Word нет текстового слоя.");
    return { text, title, physicalPages: null };
  }
  if (isEpub || isOdt || (isZipBook && !isDocx)) return readZipBook(buf, name);
  if (ext === "doc" || file.type === "application/msword") {
    const text = oleText(buf);
    if (text.length > 40) return { text, title, physicalPages: null };
    throw new Error("Старый Word .doc не разобрался. Сохраните книгу как DOCX или PDF.");
  }
  if (["txt", "md", "markdown", "csv", "log"].includes(ext) || file.type.startsWith("text/")) {
    const text = decodeBook(buf).trim();
    if (!text) throw new Error("Файл пустой.");
    return { text, title, physicalPages: null };
  }
  if (isZip) return readZipBook(buf, name);
  const fallback = decodeBook(buf).trim();
  if (fallback && !looksBinary(fallback) && /[A-Za-zА-Яа-яЁё]{8,}/.test(fallback)) {
    return { text: fallback, title, physicalPages: null };
  }
  throw new Error("Этот файл не открылся. Подойдут TXT, RTF, HTML, Word, ODT, PDF, EPUB, FB2, FB2.ZIP и фото страницы.");
}
