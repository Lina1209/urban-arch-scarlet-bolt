import { useRef, useState } from "react";
import { countText, LANGS } from "@/lib/mirror/model";
import { holdSource } from "@/lib/mirror/memo";
import { extractFile } from "@/lib/mirror/parse";
import { improvePath, pathLabel, planPath, type PathPlan } from "@/lib/mirror/graphite";
import { useMirror } from "@/lib/mirror/store";
import { engines, translateDocument } from "@/lib/mirror/translate";
import { translateDocxWithMirror } from "@/lib/mirror/docx";
import { translateXlsxWithMirror } from "@/lib/mirror/xlsx-package";
import { translateEpubWithMirror, translateFb2WithMirror, translateOdtWithMirror } from "@/lib/mirror/book-package";

const ACCEPT =
  ".txt,.md,.rtf,.html,.htm,.doc,.docx,.odt,.xls,.xlsx,.pdf,.epub,.fb2,.fb2.zip,.zip,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tif,.tiff,image/*,application/pdf,application/epub+zip,application/zip,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain";

export function TranslatorPanel() {
  const addBook = useMirror((state) => state.addBook);
  const savedBooks = useMirror((state) => state.books.filter((book) => book.origin.startsWith("перевод")));
  const [source, setSource] = useState("");
  const [fileName, setFileName] = useState("");
  const [physicalPages, setPhysicalPages] = useState<number | null>(null);
  const [path, setPath] = useState<PathPlan | null>(null);
  const [srcLang, setSrcLang] = useState("auto");
  const [tgtLang, setTgtLang] = useState("ru");
  const [translation, setTranslation] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const [volume, setVolume] = useState({ chars: 0, words: 0 });
  const setDraft = useMirror((state) => state.setDraft);
  const [savedNote, setSavedNote] = useState("");
  const sourceRef = useRef("");
  const sourceFileRef = useRef<File | null>(null);
  const [structuredExport, setStructuredExport] = useState<Blob | null>(null);
  const [structuredExportExtension, setStructuredExportExtension] = useState("");

  const counted = volume.chars ? volume : countText(source);
  const pages = physicalPages ?? counted.chars / 1800;

  async function onFile(file: File | null) {
    if (!file) return;
    setError("");
    sourceFileRef.current = file;
    setStructuredExport(null);
    setStructuredExportExtension("");
    setTranslation("");
    setNote("");
    setBusy(true);
    let route = planPath(file);
    setPath(route);
    setProgress(pathLabel(route));
    try {
      let extracted = await extractFile(file, setProgress, { forceOcr: route.steps.includes("pdf-ocr") });
      if (route.steps.includes("pdf-text") && extracted.text.trim().length < 40) {
        const next = improvePath(route, "pdf-text");
        if (next) {
          route = next;
          setPath(route);
          extracted = await extractFile(file, setProgress, { forceOcr: true });
        }
      }
      remember(extracted.text, extracted.title || file.name, extracted.physicalPages);
    } catch (reason) {
      const next = improvePath(route, route.steps[1] || "txt");
      if (next && !file.type.startsWith("image/")) {
        try {
          setPath(next);
          const extracted = await extractFile(file, setProgress, { forceOcr: true });
          remember(extracted.text, extracted.title || file.name, extracted.physicalPages);
          return;
        } catch {
          /* the improved path failed too */
        }
      }
      setSource("");
      sourceRef.current = "";
      setVolume({ chars: 0, words: 0 });
      setError(reason instanceof Error ? reason.message : "Не удалось прочитать файл.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  function remember(text: string, name: string, pagesInFile: number | null) {
    setSource(text);
    sourceRef.current = text;
    holdSource(text);
    setFileName(name);
    setPhysicalPages(pagesInFile);
    const volumeNow = countText(text);
    setVolume(volumeNow);
    setDraft({ chars: volumeNow.chars, words: volumeNow.words, name, physicalPages: pagesInFile });
  }

  async function translate() {
    setError("");
    setNote("");
    const text = sourceRef.current || source;
    if (!text.trim()) {
      setError("Сначала загрузите файл.");
      return;
    }
    setBusy(true);
    try {
      const originalFile = sourceFileRef.current;
      const originalName = originalFile?.name.toLowerCase() || "";
      if (originalFile && originalName.endsWith(".docx")) {
        const result = await translateDocxWithMirror(originalFile, srcLang, tgtLang, setProgress);
        setTranslation(result.text);
        setStructuredExport(result.blob);
        setStructuredExportExtension("docx");
        setNote(`Готов DOCX: ${result.paragraphs} абзацев. Сохранены таблицы, изображения, связи, темы, стили абзацев, колонтитулы и параметры страниц. Текст распределяется по исходным фрагментам; стили сохраняются, но выделение конкретных слов может сместиться.`);
        return;
      }
      if (originalFile && originalName.endsWith(".odt")) {
        const result = await translateOdtWithMirror(originalFile, srcLang, tgtLang, setProgress);
        setTranslation(result.text);
        setStructuredExport(result.blob);
        setStructuredExportExtension("odt");
        setNote(`Готов ODT: ${result.blocks} текстовых блоков. Сохранены исходный пакет, таблицы, изображения, стили и настройки документа. Стили текста остаются, но выделение отдельных слов может сместиться.`);
        return;
      }
      if (originalFile && originalName.endsWith(".xlsx")) {
        const result = await translateXlsxWithMirror(originalFile, srcLang, tgtLang, setProgress);
        setTranslation(result.text);
        setStructuredExport(result.blob);
        setStructuredExportExtension("xlsx");
        setNote(`Готов XLSX: ${result.cells} текстовых ячеек. Сохранены листы, формулы, стили ячеек, диаграммы, изображения и структура книги. Стили rich text сохраняются по исходным фрагментам, но границы выделения могут сместиться.`);
        return;
      }
      if (originalFile && originalName.endsWith(".epub")) {
        const result = await translateEpubWithMirror(originalFile, srcLang, tgtLang, setProgress);
        setTranslation(result.text);
        setStructuredExport(result.blob);
        setStructuredExportExtension(result.extension);
        setNote(`Готов EPUB: ${result.blocks} текстовых блоков. Сохранены исходный пакет, обложка, изображения, CSS, метаданные и связи. Форматирование фрагментов сохраняется приблизительно по исходным границам.`);
        return;
      }
      if (originalFile && (originalName.endsWith(".fb2") || originalName.endsWith(".fb2.zip"))) {
        const result = await translateFb2WithMirror(originalFile, srcLang, tgtLang, setProgress);
        setTranslation(result.text);
        setStructuredExport(result.blob);
        setStructuredExportExtension(originalName.endsWith(".fb2.zip") ? "fb2.zip" : result.extension);
        setNote(`Готов FB2: ${result.blocks} текстовых блоков. Сохранены XML-структура и вложенные изображения (если книга была в ZIP). Форматирование фрагментов сохраняется приблизительно по исходным границам.`);
        return;
      }
      const translated = await translateDocument(text, srcLang, tgtLang, [], [], setProgress, {
        maxChunks: Math.ceil(text.length / 400) + 1,
      });
      setTranslation(translated.text);
      setNote(
        translated.truncated
          ? "Часть текста не поместилась в один проход. Загрузите файл ещё раз или разбейте его."
          : `Готов весь текст, ${translated.text.length.toLocaleString("ru-RU")} знаков. Канал: ${engines.open.label}.`,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Перевод не удался.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  function fileTitle() {
    const lang = LANGS.find((item) => item.id === tgtLang)?.label || tgtLang;
    return `${fileName || "перевод"} — ${lang}`;
  }

  function downloadText(text: string, name: string) {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "перевод"}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function download() {
    if (!translation) return;
    if (structuredExport) {
      const url = URL.createObjectURL(structuredExport);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${fileTitle()}.${structuredExportExtension}`;
      link.click();
      URL.revokeObjectURL(url);
      return;
    }
    downloadText(translation, fileTitle());
  }

  function save() {
    if (!translation.trim()) return;
    addBook({ title: fileTitle(), text: translation, origin: `перевод · ${srcLang} → ${tgtLang}` });
    setSavedNote("Перевод сохранён в этом браузере. Его можно открыть снова или скачать.");
  }

  return (
    <div className="grid gap-5">
      <section className="card p-4 sm:p-5">
        <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-paper px-3 text-center">
          <input
            type="file"
            style={{ display: "none" }}
            accept={ACCEPT}
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              event.target.value = "";
              void onFile(file);
            }}
          />
          <span className="font-semibold">Загрузить файл</span>
          <span className="mt-1 text-sm text-muted">TXT, RTF, HTML, Word, Excel, ODT, PDF, EPUB, FB2, FB2.ZIP и фото страницы</span>
        </label>
        {fileName ? <p className="mt-3 text-sm">Файл: {fileName}</p> : null}
        <h2 className="mt-4 font-display text-2xl">Счётчик файла</h2>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-paper px-3 py-2">
            <dt className="text-muted">Символы</dt>
            <dd className="font-semibold">{counted.chars.toLocaleString("ru-RU")}</dd>
          </div>
          <div className="rounded-xl bg-paper px-3 py-2">
            <dt className="text-muted">Страницы</dt>
            <dd className="font-semibold">
              {counted.chars
                ? pages.toLocaleString("ru-RU", { maximumFractionDigits: physicalPages ? 0 : 2 })
                : "0"}
            </dd>
          </div>
        </dl>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="field">
            С языка
            <select value={srcLang} onChange={(event) => setSrcLang(event.target.value)}>
              {LANGS.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            На язык
            <select value={tgtLang} onChange={(event) => setTgtLang(event.target.value)}>
              {LANGS.filter((lang) => lang.id !== "auto").map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button type="button" className="btn btn-primary mt-4" disabled={busy || !source} onClick={() => void translate()}>
          {busy ? progress || "Читаем файл…" : "Перевести"}
        </button>
        {error ? (
          <p className="mt-3 text-sm text-pistachio" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      <section className="card p-4 sm:p-5" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl">Перевод</h2>
          {translation ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={save}>
                Сохранить
              </button>
              <button type="button" className="btn btn-ghost" onClick={download}>
                Скачать {structuredExport ? structuredExportExtension.toUpperCase() : "TXT"}
              </button>
            </div>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-muted">Весь текст файла. Сохранение остаётся в браузере, скачивание кладёт файл на устройство.</p>
        <div className="mt-3 min-h-28 whitespace-pre-wrap rounded-2xl bg-paper p-3 leading-relaxed">
          {translation || "После перевода здесь будет весь текст."}
        </div>
        {savedNote ? <p className="mt-3 text-sm">{savedNote}</p> : null}
        {note ? <p className="mt-3 text-sm text-muted">{note}</p> : null}
        {savedBooks.length ? (
          <ul className="mt-4 grid gap-2">
            {savedBooks.map((book) => (
              <li key={book.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2">
                <button type="button" className="min-w-0 flex-1 truncate text-left" onClick={() => setTranslation(book.text)}>
                  {book.title}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => downloadText(book.text, book.title)}>
                  Скачать
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
