import { preserveOuterWhitespace } from "./parse";
import { translateDocument } from "./translate";

const JSZIP = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
const XHTML_MIME = "application/epub+zip";
const ZIP_MIME = "application/zip";
const FB2_MIME = "application/x-fictionbook+xml";
const ODT_MIME = "application/vnd.oasis.opendocument.text";
const BLOCKS = new Set([
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "td", "th",
  "figcaption", "caption", "dt", "dd", "blockquote", "div", "section", "article", "main", "subtitle",
  "text-author", "date", "v", "h", "list-item",
]);
const SKIP = new Set(["script", "style", "svg", "math", "code", "pre"]);

type ZipEntry = {\n  async(type: "string"): Promise<string>;\n  async(type: "uint8array"): Promise<Uint8Array>;\n};
type ZipArchive = {
  files: Record<string, { dir?: boolean }>;
  file: {
    (name: string): ZipEntry | null;
    (name: string, data: string): ZipArchive;
  };
  generateAsync: (options: { type: "blob"; mimeType: string }) => Promise<Blob>;
};
type TranslateBlock = (text: string) => Promise<string>;

let zipLoader: Promise<void> | null = null;

async function loadZip() {
  if ((window as unknown as { JSZip?: unknown }).JSZip) return;
  if (!zipLoader) {
    zipLoader = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = JSZIP;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Не удалось загрузить модуль EPUB/FB2."));
      document.head.appendChild(script);
    });
  }
  await zipLoader;
}

function decodeXml(bytes: Uint8Array) {
  const head = new TextDecoder("ascii").decode(bytes.slice(0, 220));
  const encoding = /encoding=["']([^"']+)["']/i.exec(head)?.[1]?.toLowerCase();
  if (encoding && ["windows-1251", "cp1251"].includes(encoding)) return new TextDecoder("windows-1251").decode(bytes);
  return new TextDecoder("utf-8").decode(bytes);
}

function parseXml(xml: string, label: string) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error(`Не удалось прочитать XML-файл ${label}.`);
  return doc;
}

function collectTextNodes(root: Element) {
  const result: Text[] = [];
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      result.push(node as Text);
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE && node !== root && SKIP.has((node as Element).localName.toLowerCase())) return;
    for (const child of [...node.childNodes]) visit(child);
  };
  visit(root);
  return result;
}

function hasNestedBlock(element: Element) {
  return [...element.getElementsByTagName("*")].some((child) => BLOCKS.has(child.localName.toLowerCase()));
}

async function translateMarkup(
  xml: string,
  kind: "epub" | "fb2" | "odt",
  translateBlock: TranslateBlock,
  onProgress: (label: string) => void,
  label: string,
) {
  const doc = parseXml(xml, label);
  const elements = [...doc.getElementsByTagName("*")];
  const candidates = elements.filter((element) => {
    const name = element.localName.toLowerCase();
    if (kind === "fb2") return ["p", "subtitle", "text-author", "date", "v"].includes(name) && !hasNestedBlock(element);
    return BLOCKS.has(name) && !hasNestedBlock(element);
  });
  const output: string[] = [];
  for (const element of candidates) {
    const nodes = collectTextNodes(element);
    const original = nodes.map((node) => node.textContent ?? "").join("");
    if (!original.trim()) continue;
    onProgress(`Переводим ${kind.toUpperCase()}: фрагмент ${output.length + 1}`);
    const translated = await translateBlock(original.trim());
    if (!translated.trim()) throw new Error(`Перевод фрагмента в ${label} пустой. Исходная книга не изменена.`);
    nodes[0].textContent = preserveOuterWhitespace(original, translated);
    if (/^\s|\s$/.test(nodes[0].textContent ?? "")) nodes[0].parentElement?.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
    for (const node of nodes.slice(1)) node.textContent = "";
    output.push(translated.trim());
  }
  if (!output.length) return { xml, text: [] as string[] };
  return { xml: new XMLSerializer().serializeToString(doc), text: output };
}

async function getZip() {
  await loadZip();
  return (window as unknown as { JSZip: { loadAsync: (data: ArrayBuffer | Uint8Array) => Promise<ZipArchive> } }).JSZip;
}

function zipPath(base: string, href: string) {
  const clean = decodeURIComponent(href.split(/[?#]/)[0]);
  const stack = base.split("/").filter(Boolean);
  for (const part of clean.split("/")) {
    if (part === "..") stack.pop();
    else if (part && part !== ".") stack.push(part);
  }
  return stack.join("/");
}

async function translateEpub(
  file: File,
  translateBlock: TranslateBlock,
  onProgress: (label: string) => void,
) {
  const JSZip = await getZip();
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const containerFile = zip.file("META-INF/container.xml");
  if (!containerFile) throw new Error("В EPUB нет META-INF/container.xml.");
  const container = parseXml(String(await containerFile.async("string")), "META-INF/container.xml");
  const rootPath = container.getElementsByTagNameNS("*", "rootfile")[0]?.getAttribute("full-path");
  if (!rootPath) throw new Error("В EPUB не найден корневой OPF-файл.");
  const opfFile = zip.file(rootPath);
  if (!opfFile) throw new Error("Не удалось открыть OPF-файл EPUB.");
  const opf = parseXml(String(await opfFile.async("string")), rootPath);
  const base = rootPath.split("/").slice(0, -1).join("/");
  const manifest = new Map<string, string>();
  for (const item of [...opf.getElementsByTagNameNS("*", "item")]) {
    const id = item.getAttribute("id");
    const href = item.getAttribute("href");
    const media = item.getAttribute("media-type") || "";
    if (id && href && (media.includes("xhtml") || /\.(xhtml|html?)$/i.test(href))) manifest.set(id, href);
  }
  const names = [...manifest.values()].filter((href) => !/^(?:[a-z]+:|\/)/i.test(href)).map((href) => zipPath(base, href));
  const translated: string[] = [];
  for (const name of [...new Set(names)]) {
    const entry = zip.file(name);
    if (!entry) continue;
    const xml = String(await entry.async("string"));
    const result = await translateMarkup(xml, "epub", translateBlock, onProgress, name);
    if (result.text.length) {
      zip.file(name, result.xml);
      translated.push(...result.text);
    }
  }
  if (!translated.length) throw new Error("В EPUB не найдено текстовых блоков для перевода.");
  onProgress("Собираем EPUB, сохраняя обложку, изображения, стили и метаданные");
  const blob = await zip.generateAsync({ type: "blob", mimeType: XHTML_MIME });
  return { blob, text: translated.join("\n\n"), extension: "epub", blocks: translated.length };
}

async function translateFb2(
  file: File,
  translateBlock: TranslateBlock,
  onProgress: (label: string) => void,
) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!isZip) {
    const xml = decodeXml(bytes);
    const result = await translateMarkup(xml, "fb2", translateBlock, onProgress, file.name);
    if (!result.text.length) throw new Error("В FB2 не найдено текстовых абзацев для перевода.");
    const blob = new Blob([result.xml], { type: FB2_MIME });
    return { blob, text: result.text.join("\n\n"), extension: "fb2", blocks: result.text.length };
  }
  const JSZip = await getZip();
  const zip = await JSZip.loadAsync(bytes);
  const fb2Path = Object.keys(zip.files).find((name) => !zip.files[name].dir && name.toLowerCase().endsWith(".fb2"));
  if (!fb2Path) throw new Error("В ZIP-архиве не найден файл FB2.");
  const entry = zip.file(fb2Path);
  if (!entry) throw new Error("Не удалось открыть FB2 внутри архива.");
  const xml = decodeXml(await entry.async("uint8array") as Uint8Array);
  const result = await translateMarkup(xml, "fb2", translateBlock, onProgress, fb2Path);
  if (!result.text.length) throw new Error("В FB2 не найдено текстовых абзацев для перевода.");
  zip.file(fb2Path, result.xml);
  onProgress("Собираем FB2 ZIP, сохраняя вложенные изображения");
  const blob = await zip.generateAsync({ type: "blob", mimeType: ZIP_MIME });
  return { blob, text: result.text.join("\n\n"), extension: "zip", blocks: result.text.length };
}

async function translateOdt(
  file: File,
  translateBlock: TranslateBlock,
  onProgress: (label: string) => void,
) {
  const JSZip = await getZip();
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const content = zip.file("content.xml");
  if (!content) throw new Error("В ODT не найден content.xml.");
  const result = await translateMarkup(await content.async("string"), "odt", translateBlock, onProgress, "content.xml");
  if (!result.text.length) throw new Error("В ODT не найдено текстовых блоков для перевода.");
  zip.file("content.xml", result.xml);
  onProgress("Собираем ODT, сохраняя стили, таблицы, изображения и ресурсы");
  const blob = await zip.generateAsync({ type: "blob", mimeType: ODT_MIME });
  return { blob, text: result.text.join("\n\n"), extension: "odt", blocks: result.text.length };
}

export async function translateOdtWithMirror(
  file: File,
  source: string,
  target: string,
  onProgress: (label: string) => void,
) {
  return translateOdt(file, async (block) => {
    const result = await translateDocument(block, source, target, [], [], onProgress, {
      maxChunks: Math.ceil(block.length / 400) + 1,
    });
    if (result.truncated) throw new Error("Фрагмент ODT переведён не полностью.");
    return result.text;
  }, onProgress);
}

export async function translateEpubWithMirror(
  file: File,
  source: string,
  target: string,
  onProgress: (label: string) => void,
) {
  return translateEpub(file, async (block) => {
    const result = await translateDocument(block, source, target, [], [], onProgress, { maxChunks: Math.ceil(block.length / 400) + 1 });
    if (result.truncated) throw new Error("Фрагмент EPUB переведён не полностью. Попробуйте книгу меньшего размера.");
    return result.text;
  }, onProgress);
}

export async function translateFb2WithMirror(
  file: File,
  source: string,
  target: string,
  onProgress: (label: string) => void,
) {
  return translateFb2(file, async (block) => {
    const result = await translateDocument(block, source, target, [], [], onProgress, { maxChunks: Math.ceil(block.length / 400) + 1 });
    if (result.truncated) throw new Error("Фрагмент FB2 переведён не полностью. Попробуйте книгу меньшего размера.");
    return result.text;
  }, onProgress);
}
