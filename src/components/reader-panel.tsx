import { useEffect, useMemo, useRef, useState } from "react";
import { paginate, SAMPLE_TEXT, type ReaderAlign, type ReaderFont, type ReaderTheme } from "@/lib/mirror/model";
import { PdfOriginalViewer } from "@/components/pdf-original-viewer";
import { extractFile } from "@/lib/mirror/parse";
import { getOriginalFile, removeOriginalFile, saveOriginalFile } from "@/lib/mirror/original-files";
import { useMirror } from "@/lib/mirror/store";
import { translateDocument } from "@/lib/mirror/translate";

function Paragraph({ text }: { text: string }) {
  return <p className="mb-3 last:mb-0">{text}</p>;
}

const THEMES: { id: ReaderTheme; label: string }[] = [
  { id: "paper", label: "Бумага" },
  { id: "sepia", label: "Сепия" },
  { id: "graphite", label: "Камень" },
  { id: "night", label: "Ночь" },
];

const FONTS: { id: ReaderFont; label: string }[] = [
  { id: "georgia", label: "Классика" },
  { id: "book", label: "Книжный" },
  { id: "sans", label: "Современный" },
];

export function ReaderPanel({ initialBook }: { initialBook: string }) {
  const data = useMirror();
  const fileRef = useRef<HTMLInputElement>(null);
  const [bookId, setBookId] = useState(initialBook || data.books[0]?.id || "");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [selection, setSelection] = useState("");
  const [gloss, setGloss] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [showOriginalPdf, setShowOriginalPdf] = useState(false);
  const book = data.books.find((item) => item.id === bookId) ?? null;
  const pages = useMemo(() => (book ? paginate(book.text, 1100) : []), [book]);
  const page = Math.min(book?.page ?? 0, Math.max(pages.length - 1, 0));
  const saved = data.bookmarks.some((item) => item.bookId === bookId && item.page === page);
  const progress = pages.length ? Math.round(((page + 1) / pages.length) * 100) : 0;

  useEffect(() => {
    if (initialBook) setBookId(initialBook);
  }, [initialBook]);

  useEffect(() => {
    setShowOriginalPdf(false);
  }, [book?.id]);

  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    if (!book || !("wakeLock" in navigator)) return;
    void navigator.wakeLock.request("screen").then((sentinel) => {
      lock = sentinel;
    }).catch(() => undefined);
    return () => {
      void lock?.release();
    };
  }, [book?.id]);

  function go(next: number) {
    if (!book) return;
    const clamped = Math.max(0, Math.min(pages.length - 1, next));
    data.setBookPage(book.id, clamped);
  }

  function speak() {
    if (!pages[page] || !window.speechSynthesis) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(pages[page].slice(0, 1200));
    utterance.lang = "ru-RU";
    utterance.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  async function download() {
    if (!book) return;
    try {
      const original = await getOriginalFile(book.id);
      const blob = original ?? new Blob([book.text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = original?.name ?? `${book.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "книга"}.txt`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (!original) setError("Для этой записи исходный файл не сохранён. Скачан текст TXT.");
      else setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось получить исходный файл.");
    }
  }

  async function loadFiles(files: File[]) {
    if (!files.length) return;
    setError("");
    let last = "";
    for (const file of files) {
      setBusy(`Открываем «${file.name}»`);
      try {
        const extracted = await extractFile(file, (label) => setBusy(`${file.name}: ${label}`));
        const title = extracted.title || file.name.replace(/\.[^.]+$/, "");
        if (!extracted.text.trim()) throw new Error("В файле не нашлось текста.");
        last = data.addBook({ title, text: extracted.text, origin: file.name });
        try {
          await saveOriginalFile(last, file);
        } catch (reason) {
          setError(reason instanceof Error ? `Книга открыта, но исходный файл не удалось сохранить: ${reason.message}` : "Книга открыта, но исходный файл не удалось сохранить.");
        }
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Файл не открылся.");
      }
    }
    if (last) setBookId(last);
    setBusy("");
  }

  async function translateSelection() {
    if (!selection.trim()) return;
    setGloss("Переводим выделенное…");
    try {
      const result = await translateDocument(selection.slice(0, 800), "auto", "ru", [], [], () => undefined, { maxChunks: 2 });
      setGloss(result.text);
    } catch (reason) {
      setGloss(reason instanceof Error ? reason.message : "Перевод не удался.");
    }
  }

  function markSelection() {
    if (!book || !selection.trim()) return;
    data.addMark({ bookId: book.id, page, quote: selection.slice(0, 280), note: "графит" });
    setGloss("Подчёркнуто графитом и сохранено в библиотеке.");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
      <aside className="card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl">Библиотека</h2>
          <label className="btn btn-ghost cursor-pointer">
            Загрузить
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.rtf,.html,.htm,.doc,.docx,.docm,.pptx,.pptm,.odt,.ods,.odp,.xlsm,.pdf,.epub,.fb2,.fb2.zip,.zip,.xls,.xlsx,.csv,.tsv,.json,.srt,.vtt,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tif,.tiff,.heic,image/*,application/pdf,application/epub+zip,application/zip,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain"
              multiple
              style={{ display: "none" }}
              onChange={(event) => {
                const files = Array.from(event.target.files || []);
                event.target.value = "";
                void loadFiles(files);
              }}
            />
          </label>
        </div>
        <p className="mt-2 text-sm text-muted">TXT/MD, RTF, HTML, Word, Excel/CSV, ODT/ODS/ODP, PDF, EPUB, FB2/ZIP, JSON/SRT/VTT и изображения. Исходный файл сохраняется отдельно в этом браузере; «На устройство» скачивает оригинал без преобразования.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              const id = data.addBook({ title: "Лист на столе", text: SAMPLE_TEXT, origin: "пример" });
              setBookId(id);
            }}
          >
            Пример
          </button>
        </div>
        {busy ? <p className="mt-3 text-sm">{busy}</p> : null}
        {error ? <p className="pay-alert mt-3" role="alert">{error}</p> : null}
        <ul className="mt-3 grid gap-2">
          {data.books.length === 0 ? <li className="text-sm text-muted">Полка пуста. Загрузите книгу или откройте пример.</li> : null}
          {data.books.map((item) => (
            <li key={item.id} className="flex gap-1">
              <button
                type="button"
                className={item.id === bookId ? "btn btn-primary min-w-0 flex-1" : "btn btn-ghost min-w-0 flex-1"}
                onClick={() => setBookId(item.id)}
              >
                <span className="truncate">{item.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="reader-stage overflow-hidden rounded-[1.25rem] border border-line" data-theme={data.reader.theme}>
        {(busy || error) && !book ? (
            <div className="reader-page m-4 p-6">
              <h2 className="font-display text-3xl">Читальня</h2>
              {busy ? <p className="mt-3">{busy}</p> : null}
              {error ? <p className="pay-alert mt-3" role="alert">{error}</p> : null}
            </div>
          ) : book ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{book.title}</p>
                <p className="text-sm text-muted">{book.origin} · сохранено в библиотеке</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-ghost" onClick={download}>
                  На устройство
                </button>
                {/\\.pdf$/i.test(book.origin) ? (
                  <button type="button" className="btn btn-ghost" onClick={() => setShowOriginalPdf(true)}>Оригинал PDF</button>
                ) : null}
                <button type="button" className="btn btn-ghost" onClick={() => data.toggleBookmark(book.id, page)}>
                  {saved ? "Закладка есть" : "Закладка"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={speak}>
                  {speaking ? "Стоп" : "Вслух"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => {
                  void removeOriginalFile(book.id).catch(() => undefined);
                  data.removeBook(book.id);
                }}>
                  Убрать
                </button>
              </div>
            </div>

            {showOriginalPdf ? (
              <PdfOriginalViewer bookId={book.id} onClose={() => setShowOriginalPdf(false)} />
            ) : (
              <>
            <div className="flex flex-wrap gap-2 border-b border-line/60 px-4 py-3">
              {THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className={data.reader.theme === theme.id ? "btn btn-primary" : "btn btn-ghost"}
                  onClick={() => data.setReader({ theme: theme.id })}
                >
                  {theme.label}
                </button>
              ))}
              <button type="button" className="btn btn-ghost" onClick={() => data.setReader({ size: Math.max(14, data.reader.size - 1) })}>
                А−
              </button>
              <span className="self-center text-sm">{data.reader.size}</span>
              <button type="button" className="btn btn-ghost" onClick={() => data.setReader({ size: Math.min(28, data.reader.size + 1) })}>
                А+
              </button>
              {FONTS.map((font) => (
                <button
                  key={font.id}
                  type="button"
                  className={data.reader.font === font.id ? "btn btn-primary" : "btn btn-ghost"}
                  onClick={() => data.setReader({ font: font.id })}
                >
                  {font.label}
                </button>
              ))}
              <button type="button" className="btn btn-ghost" onClick={() => data.setReader({ align: data.reader.align === "justify" ? "left" : "justify" })}>
                {data.reader.align === "justify" ? "По ширине" : "Слева"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => data.setReader({ line: Math.max(1.3, Math.round((data.reader.line - 0.1) * 10) / 10) })}>
                Уже
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => data.setReader({ line: Math.min(2.1, Math.round((data.reader.line + 0.1) * 10) / 10) })}>
                Шире
              </button>
            </div>

            <div className="px-4 pt-3">
              <div className="reader-progress" aria-hidden="true">
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>

            <article
              className="reader-page mx-auto my-4 min-h-[24rem] max-w-2xl shadow-sm"
              data-font={data.reader.font}
              data-align={data.reader.align as ReaderAlign}
              style={{ fontSize: `${data.reader.size}px`, lineHeight: data.reader.line, padding: `${data.reader.margin}rem` }}
              onMouseUp={() => setSelection(window.getSelection()?.toString().trim() || "")}
            >
              {(pages[page] || "").split(/\n\n/).map((paragraph, index) => (
                <Paragraph key={`${page}-${index}`} text={paragraph} />
              ))}
            </article>

            {selection ? (
              <div className="mx-4 mb-3 flex flex-wrap items-center gap-2">
                <button type="button" className="btn btn-ghost" onClick={markSelection}>Графит</button>
                <button type="button" className="btn btn-ghost" onClick={() => void translateSelection()}>Перевести</button>
                <p className="min-w-0 flex-1 truncate text-sm text-muted">«{selection.slice(0, 80)}»</p>
              </div>
            ) : null}
            {gloss ? <p className="mx-4 mb-3 text-sm">{gloss}</p> : null}

            <div className="flex items-center justify-between gap-3 border-t border-line/80 px-4 py-3">
              <button type="button" className="btn btn-ghost" onClick={() => go(page - 1)} disabled={page === 0}>
                Назад
              </button>
              <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                {page + 1} / {pages.length}
                <input
                  type="range"
                  min={0}
                  max={Math.max(pages.length - 1, 0)}
                  value={page}
                  className="min-w-0 flex-1"
                  onChange={(event) => go(Number(event.target.value))}
                />
              </label>
              <button type="button" className="btn btn-ghost" onClick={() => go(page + 1)} disabled={page >= pages.length - 1}>
                Дальше
              </button>
            </div>
              </>
            )}
          </>
        ) : (
          <div className="reader-page m-4 p-6">
            <h2 className="font-display text-3xl">Читальня</h2>
            <p className="mt-2 max-w-lg">Загрузите книгу — она сохранится в библиотеке. Можно скачать текст на устройство, поставить закладку, включить ночь и читать вслух.</p>
            <label className="btn btn-primary mt-4 cursor-pointer">
              Загрузить книгу
              <input
                type="file"
                accept=".txt,.md,.rtf,.html,.htm,.doc,.docx,.odt,.pdf,.epub,.fb2,.fb2.zip,.zip,.png,.jpg,.jpeg,.webp,image/*,application/pdf,application/epub+zip,application/zip,text/plain"
                style={{ display: "none" }}
                onChange={(event) => {
                  const files = Array.from(event.target.files || []);
                  event.target.value = "";
                  void loadFiles(files);
                }}
              />
            </label>
          </div>
        )}
      </section>
    </div>
  );
}
