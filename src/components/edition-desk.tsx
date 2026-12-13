import { useState } from "react";
import { deliverEdition, saveEdition } from "@/lib/mirror/server";
import { engines, translateDocument } from "@/lib/mirror/translate";

export function EditionDesk({
  id,
  fileName,
  source,
  initial,
  srcLang,
  tgtLang,
  onDone,
}: {
  id: string;
  fileName: string;
  source: string;
  initial: string;
  srcLang: string;
  tgtLang: string;
  onDone: () => void;
}) {
  const [text, setText] = useState(initial);
  const [engine, setEngine] = useState<"open" | "google">("open");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function translate() {
    setNote("");
    if (engine === "google") {
      setNote("Google Переводчик подключится следующим шагом. Вёрстка редакции уже сохраняется и не сбрасывается.");
      return;
    }
    if (!source.trim()) {
      setNote("В заявке нет исходного текста.");
      return;
    }
    setBusy(true);
    try {
      const result = await translateDocument(source, srcLang || "auto", tgtLang || "ru", [], [], setNote, { maxChunks: 160 });
      setText(result.text);
      setNote(result.truncated ? "Переведена первая большая часть. Остаток можно дописать и сохранить." : "Редакция заполнена. Сохраните её, прежде чем отдать файл.");
    } catch (reason) {
      setNote(reason instanceof Error ? reason.message : "Перевод редакции не удался. Текст на листе не стёрт.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setNote("");
    try {
      await saveEdition({ data: { id, text } });
      setNote("Редакция сохранена.");
    } catch (reason) {
      setNote(reason instanceof Error ? reason.message : "Редакция не сохранилась.");
    } finally {
      setBusy(false);
    }
  }

  async function deliver() {
    setBusy(true);
    setNote("");
    try {
      await saveEdition({ data: { id, text } });
      const result = await deliverEdition({ data: { id } });
      setNote(`Готовый файл отдан: ${result.name}`);
      onDone();
    } catch (reason) {
      setNote(reason instanceof Error ? reason.message : "Файл не отдан.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 grid gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={engine === "open" ? "btn btn-primary" : "btn btn-ghost"} onClick={() => setEngine("open")}>
          {engines.open.label}
        </button>
        <button type="button" className={engine === "google" ? "btn btn-primary" : "btn btn-ghost"} onClick={() => setEngine("google")}>
          {engines.google.label}
        </button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold">Исходный файл · {fileName}</p>
          <pre className="manuscript mt-1 max-h-[28rem] overflow-auto whitespace-pre-wrap">{source || "—"}</pre>
        </div>
        <div>
          <p className="text-sm font-semibold">Редакция перевода</p>
          <textarea className="manuscript mt-1 max-h-[28rem]" value={text} onChange={(event) => setText(event.target.value)} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void translate()}>
          {busy ? note || "Считаем…" : "Перевести в редакцию"}
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void save()}>
          Сохранить
        </button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void deliver()}>
          Отдать готовый файл
        </button>
      </div>
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </div>
  );
}
