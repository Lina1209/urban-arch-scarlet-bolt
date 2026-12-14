import { distributeTranslatedSegments } from "./parse";
import { translateDocument } from "./translate";

const JSZIP = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const XML_NS = "http://www.w3.org/XML/1998/namespace";

type ZipEntry = { async: (type: "string") => Promise<string> };
type ZipArchive = {
  files: Record<string, { dir?: boolean }>;
  file: {
    (name: string): ZipEntry | null;
    (name: string, data: string): ZipArchive;
  };
  generateAsync: (options: { type: "blob"; mimeType: string }) => Promise<Blob>;
};
type TranslateCell = (text: string) => Promise<string>;

let zipLoader: Promise<void> | null = null;

async function loadZip() {
  if ((window as unknown as { JSZip?: unknown }).JSZip) return;
  if (!zipLoader) {
    zipLoader = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = JSZIP;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Не удалось загрузить модуль Excel."));
      document.head.appendChild(script);
    });
  }
  await zipLoader;
}

function collectTextNodes(root: Element) {
  const result: Text[] = [];
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      result.push(node as Text);
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE && node !== root && (node as Element).localName === "rPh") return;
    for (const child of [...node.childNodes]) visit(child);
  };
  visit(root);
  return result;
}

async function translateContainer(
  container: Element,
  translateCell: TranslateCell,
  onProgress: (label: string) => void,
  count: number,
) {
  const nodes = collectTextNodes(container);
  const originalSegments = nodes.map((node) => node.textContent ?? "");
  const original = originalSegments.join("");
  if (!original.trim()) return null;
  onProgress(`Переводим Excel: ячейка/строка текста ${count}`);
  const translated = await translateCell(original.trim());
  if (!translated.trim()) throw new Error(`Перевод Excel-фрагмента ${count} пустой. Исходная книга не изменена.`);
  const distributed = distributeTranslatedSegments(originalSegments, translated);
  nodes.forEach((node, index) => {
    node.textContent = distributed[index] ?? "";
    if (/^\s|\s$/.test(node.textContent ?? "")) {
      node.parentElement?.setAttributeNS(XML_NS, "xml:space", "preserve");
    }
  });
  return translated.trim();
}

function parseXml(xml: string, name: string) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error(`Не удалось прочитать XML книги Excel: ${name}`);
  return doc;
}

async function translateXlsx(
  file: File,
  translateCell: TranslateCell,
  onProgress: (label: string) => void,
) {
  await loadZip();
  const JSZip = (window as unknown as { JSZip: { loadAsync: (data: ArrayBuffer) => Promise<ZipArchive> } }).JSZip;
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  let count = 0;
  const output: string[] = [];

  const shared = zip.file("xl/sharedStrings.xml");
  if (shared) {
    const xml = await shared.async("string");
    const doc = parseXml(xml, "xl/sharedStrings.xml");
    const strings = [...doc.getElementsByTagNameNS("*", "si")];
    for (const item of strings) {
      const translated = await translateContainer(item, translateCell, onProgress, ++count);
      if (translated) output.push(translated);
    }
    zip.file("xl/sharedStrings.xml", new XMLSerializer().serializeToString(doc));
  }

  const sheetPaths = Object.keys(zip.files).filter(
    (name) => !zip.files[name].dir && /^xl\/worksheets\/sheet\d+\.xml$/i.test(name),
  );
  for (const name of sheetPaths) {
    const entry = zip.file(name);
    if (!entry) continue;
    const doc = parseXml(await entry.async("string"), name);
    const cells = [...doc.getElementsByTagNameNS("*", "c")].filter((cell) => cell.getAttribute("t") === "inlineStr");
    for (const cell of cells) {
      const inline = cell.getElementsByTagNameNS("*", "is")[0];
      if (!inline) continue;
      const translated = await translateContainer(inline, translateCell, onProgress, ++count);
      if (translated) output.push(translated);
    }
    zip.file(name, new XMLSerializer().serializeToString(doc));
  }

  if (!count || !output.length) throw new Error("В XLSX не найдено текстовых ячеек для перевода.");
  onProgress("Собираем XLSX, сохраняя формулы, стили, листы и вложенные ресурсы");
  const blob = await zip.generateAsync({ type: "blob", mimeType: XLSX_MIME });
  return { blob, text: output.join("\n"), cells: output.length };
}

export async function translateXlsxWithMirror(
  file: File,
  source: string,
  target: string,
  onProgress: (label: string) => void,
) {
  return translateXlsx(file, async (cell) => {
    const result = await translateDocument(cell, source, target, [], [], onProgress, {
      maxChunks: Math.ceil(cell.length / 400) + 1,
    });
    if (result.truncated) throw new Error("Текстовая ячейка Excel переведена не полностью.");
    return result.text;
  }, onProgress);
}
