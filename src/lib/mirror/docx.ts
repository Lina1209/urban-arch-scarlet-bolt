import { translateDocument } from "./translate";

const JSZIP = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const XML_NS = "http://www.w3.org/XML/1998/namespace";
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

type ZipEntry = { async: (type: "string") => Promise<string> };
type ZipArchive = {
  files: Record<string, { dir?: boolean }>;
  file: {
    (name: string): ZipEntry | null;
    (name: string, data: string): ZipArchive;
  };
  generateAsync: (options: { type: "blob"; mimeType: string }) => Promise<Blob>;
};

type TranslateParagraph = (text: string) => Promise<string>;

let zipLoader: Promise<void> | null = null;

async function loadZip() {
  if (!zipLoader) {
    zipLoader = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-mirror-jszip="true"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Не удалось загрузить модуль DOCX.")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = JSZIP;
      script.async = true;
      script.dataset.mirrorJszip = "true";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Не удалось загрузить модуль DOCX."));
      document.head.appendChild(script);
    });
  }
  await zipLoader;
}

export function preserveOuterWhitespace(original: string, translated: string) {
  const leading = /^\\s*/.exec(original)?.[0] ?? "";
  const trailing = /\\s*$/.exec(original)?.[0] ?? "";
  return `${leading}${translated.trim()}${trailing}`;
}

function isInsideNestedParagraph(node: Node, paragraph: Element) {
  let parent = node.parentElement;
  while (parent && parent !== paragraph) {
    if (parent.namespaceURI === WORD_NS && parent.localName === "p") return true;
    parent = parent.parentElement;
  }
  return false;
}

function paragraphTextNodes(paragraph: Element) {
  return [...paragraph.getElementsByTagNameNS(WORD_NS, "t")].filter((node) => !isInsideNestedParagraph(node, paragraph));
}

function hasFieldCode(paragraph: Element) {
  return paragraph.getElementsByTagNameNS(WORD_NS, "instrText").length > 0;
}

/**
 * Translates DOCX paragraph text inside the original OOXML package.
 * Images, relationships, tables, page setup, themes, styles and other package parts remain in place.
 */
export async function translateDocxPackage(
  file: File,
  translateParagraph: TranslateParagraph,
  onProgress: (label: string) => void,
) {
  await loadZip();
  const JSZip = (window as unknown as { JSZip: { loadAsync: (data: ArrayBuffer) => Promise<ZipArchive> } }).JSZip;
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xmlFiles = Object.keys(zip.files).filter(
    (name) => !zip.files[name].dir && /^word\\/(document|header\\d+|footer\\d+|footnotes|endnotes)\\.xml$/i.test(name),
  );
  if (!xmlFiles.includes("word/document.xml")) throw new Error("В DOCX не найден основной документ Word.");

  const translatedParagraphs: string[] = [];
  let total = 0;
  for (const name of xmlFiles) {
    const xmlFile = zip.file(name);
    if (!xmlFile) continue;
    const xml = await xmlFile.async("string");
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) {
      throw new Error(`Не удалось разобрать часть DOCX: ${name}`);
    }
    const paragraphs = [...doc.getElementsByTagNameNS(WORD_NS, "p")];
    for (const paragraph of paragraphs) {
      const nodes = paragraphTextNodes(paragraph);
      const original = nodes.map((node) => node.textContent ?? "").join("");
      if (!original.trim() || hasFieldCode(paragraph)) continue;
      total += 1;
      onProgress(`Переводим структуру Word: абзац ${total}`);
      const translated = await translateParagraph(original.trim());
      if (!translated.trim()) throw new Error(`Перевод абзаца ${total} пустой. Исходный файл не изменён.`);
      if (nodes.length) {
        nodes[0].textContent = preserveOuterWhitespace(original, translated);
        if (/^\\s|\\s$/.test(nodes[0].textContent ?? "")) {
          nodes[0].setAttributeNS(XML_NS, "xml:space", "preserve");
        }
        for (const node of nodes.slice(1)) node.textContent = "";
      }
      translatedParagraphs.push(translated.trim());
    }
    zip.file(name, new XMLSerializer().serializeToString(doc));
  }

  if (!translatedParagraphs.length) throw new Error("В DOCX не найдено абзацев для перевода.");
  onProgress("Собираем DOCX, сохраняя исходные ресурсы и разметку");
  const blob = await zip.generateAsync({ type: "blob", mimeType: DOCX_MIME });
  return { blob, text: translatedParagraphs.join("\\n\\n"), paragraphs: translatedParagraphs.length };
}

export async function translateDocxWithMirror(
  file: File,
  source: string,
  target: string,
  onProgress: (label: string) => void,
) {
  return translateDocxPackage(
    file,
    async (paragraph) => {
      const result = await translateDocument(paragraph, source, target, [], [], onProgress, {
        maxChunks: Math.ceil(paragraph.length / 400) + 1,
      });
      if (result.truncated) throw new Error("Абзац Word не переведён полностью. Попробуйте документ меньшего размера.");
      return result.text;
    },
    onProgress,
  );
}
