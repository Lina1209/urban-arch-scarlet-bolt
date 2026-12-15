import { useEffect, useRef, useState } from "react";
import { getOriginalFile } from "@/lib/mirror/original-files";
import { loadPdfjs } from "@/lib/mirror/file-pdf";

async function openPdf(file: File) {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useSystemFonts: true,
  });
  return { document: await task.promise, task };
}

type LoadedPdf = Awaited<ReturnType<typeof openPdf>>;

export function PdfOriginalViewer({ bookId, onClose }: { bookId: string; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [pdf, setPdf] = useState<LoadedPdf["document"] | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<number[]>([]);
  const [busy, setBusy] = useState("Открываем оригинал PDF…");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const thumbs = useRef(new Map<number, HTMLCanvasElement>());

  useEffect(() => {
    let cancelled = false;
    let loading: LoadedPdf["task"] | null = null;
    setBusy("Открываем оригинал PDF…");
    setError("");
    setPdf(null);
    setFile(null);
    void getOriginalFile(bookId)
      .then(async (original) => {
        if (!original) throw new Error("Исходный PDF не найден в локальной библиотеке. Загрузите файл ещё раз.");
        const opened = await openPdf(original);
        loading = opened.task;
        if (cancelled) {
          await opened.task.destroy();
          return;
        }
        setFile(original);
        setPdf(opened.document);
        setPage(1);
        setRotation(0);
        setHits([]);
        setBusy("");
      })
      .catch((reason) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "Не удалось открыть оригинальный PDF.");
          setBusy("");
        }
      });
    return () => {
      cancelled = true;
      if (loading) void loading.destroy();
    };
  }, [bookId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!pdf || !canvas || !stage) return;
    let cancelled = false;
    let renderTask: ReturnType<LoadedPdf["document"]["getPage"]> extends Promise<infer P>
      ? ReturnType<P["render"]> | null
      : null = null;
    void (async () => {
      const pdfPage = await pdf.getPage(page);
      if (cancelled) return;
      const base = pdfPage.getViewport({ scale: 1, rotation });
      const availableWidth = Math.max(220, stage.clientWidth - 32);
      const fitScale = Math.min(1.8, availableWidth / Math.max(base.width, 1));
      const scale = Math.max(0.35, fitScale * zoom);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = pdfPage.getViewport({ scale: scale * ratio, rotation });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.style.width = Math.round(viewport.width / ratio) + "px";
      canvas.style.height = "auto";
      renderTask = pdfPage.render({ canvas, viewport });
      await renderTask.promise;
    })().catch((reason) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : "Не удалось отрисовать страницу PDF.");
    });
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdf, page, zoom, rotation]);

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    const limit = Math.min(pdf.numPages, 24);
    void (async () => {
      for (let number = 1; number <= limit; number += 1) {
        if (cancelled) return;
        const canvas = thumbs.current.get(number);
        if (!canvas) continue;
        const pdfPage = await pdf.getPage(number);
        const viewport = pdfPage.getViewport({ scale: 0.12 });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await pdfPage.render({ canvas, viewport }).promise;
      }
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pdf, rotation]);

  async function search() {
    if (!pdf) return;
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) {
      setHits([]);
      setNote("");
      return;
    }
    setBusy("Ищем по страницам…");
    const found: number[] = [];
    try {
      for (let number = 1; number <= pdf.numPages; number += 1) {
        const pdfPage = await pdf.getPage(number);
        const content = await pdfPage.getTextContent();
        const text = content.items
          .filter((item) => "str" in item)
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
          .toLocaleLowerCase();
        if (text.includes(needle)) found.push(number);
      }
      setHits(found);
      setNote(found.length ? "Найдено страниц: " + found.length : "Совпадений нет");
      if (found[0]) setPage(found[0]);
    } catch (reason) {
      setNote(reason instanceof Error ? reason.message : "Поиск не завершился.");
    } finally {
      setBusy("");
    }
  }

  async function exportText() {
    if (!pdf || !file) return;
    setBusy("Собираем текст PDF…");
    try {
      const pages: string[] = [];
      for (let number = 1; number <= pdf.numPages; number += 1) {
        const pdfPage = await pdf.getPage(number);
        const content = await pdfPage.getTextContent();
        const text = content.items
          .filter((item) => "str" in item)
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ");
        pages.push("— " + number + " —\n" + text);
      }
      const blob = new Blob([pages.join("\n\n")], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name.replace(/\.pdf$/i, "") + ".txt";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNote("Текст PDF скачан");
    } catch (reason) {
      setNote(reason instanceof Error ? reason.message : "Не удалось извлечь текст.");
    } finally {
      setBusy("");
    }
  }

  const pageCount = pdf?.numPages ?? 0;
  const shown = Math.min(pageCount, 24);

  return (
    <section className="mx-3 mb-4 overflow-hidden rounded-xl border border-line bg-sheet" aria-label="Просмотр оригинального PDF">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <button type="button" className="btn btn-ghost" onClick={onClose}>К тексту</button>
        <button type="button" className="btn btn-ghost" disabled={!pdf || page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Назад</button>
        <span className="text-sm tabular-nums">{pdf ? page + " / " + pageCount : "PDF"}</span>
        <button type="button" className="btn btn-ghost" disabled={!pdf || page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>Далее</button>
        <button type="button" className="btn btn-ghost" disabled={!pdf} onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.15).toFixed(2))))}>А−</button>
        <span className="text-sm tabular-nums">{Math.round(zoom * 100)}%</span>
        <button type="button" className="btn btn-ghost" disabled={!pdf} onClick={() => setZoom((value) => Math.min(2.5, Number((value + 0.15).toFixed(2))))}>А+</button>
        <button type="button" className="btn btn-ghost" disabled={!pdf} onClick={() => setRotation((value) => (value + 90) % 360)}>Поворот</button>
        <input
          className="min-w-0 flex-1 rounded-full border border-line bg-paper px-3 py-2 text-sm"
          aria-label="Поиск по PDF"
          placeholder="Найти в PDF"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") void search(); }}
        />
        <button type="button" className="btn btn-ghost" disabled={!pdf || !query.trim()} onClick={() => void search()}>Найти</button>
        <button type="button" className="btn btn-ghost" disabled={!pdf} onClick={() => void exportText()}>Текст TXT</button>
      </div>
      {hits.length ? (
        <div className="flex flex-wrap gap-2 border-b border-line px-3 py-2">
          {hits.map((number) => (
            <button key={number} type="button" className={number === page ? "btn btn-primary" : "btn btn-ghost"} onClick={() => setPage(number)}>
              Стр. {number}
            </button>
          ))}
        </div>
      ) : null}
      <div className="flex min-h-[26rem] max-h-[75vh]">
        {pdf ? (
          <aside className="hidden w-24 shrink-0 overflow-y-auto border-r border-line bg-paper p-2 sm:block" aria-label="Миниатюры PDF">
            {Array.from({ length: shown }, (_, index) => index + 1).map((number) => (
              <button
                key={number}
                type="button"
                className={number === page ? "mb-2 block w-full rounded border-2 border-pistachio p-1" : "mb-2 block w-full rounded border border-line p-1"}
                onClick={() => setPage(number)}
                aria-label={"Открыть страницу " + number}
              >
                <canvas
                  ref={(node) => {
                    if (node) thumbs.current.set(number, node);
                    else thumbs.current.delete(number);
                  }}
                  className="mx-auto block max-w-full bg-white"
                />
                <span className="text-xs">{number}</span>
              </button>
            ))}
            {pageCount > shown ? <p className="text-xs text-muted">Ещё {pageCount - shown}</p> : null}
          </aside>
        ) : null}
        <div ref={stageRef} className="flex min-w-0 flex-1 items-start justify-center overflow-auto bg-[#e9e4dc] p-4">
          {busy && !pdf ? <p className="text-sm text-muted">{busy}</p> : null}
          {error ? <p className="pay-alert m-4" role="alert">{error}</p> : null}
          {!error && pdf ? <canvas ref={canvasRef} className="max-w-full bg-white shadow-md" /> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-sm text-muted">
        <span>{file?.name ?? "Оригинальный PDF"}</span>
        <span aria-live="polite">{busy || note || (pdf ? "Исходный файл открыт без преобразования" : "")}</span>
      </div>
      {!pdf && !busy && !error ? <p className="p-4 text-sm text-muted">Исходный PDF пока не найден.</p> : null}
    </section>
  );
}
