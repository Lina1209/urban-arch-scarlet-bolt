import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  defaultTariff,
  formatUnits,
  SERVICE_LABEL,
  SERVICES,
  UNIT_LABEL,
  URGENCY_LABEL,
  type ServiceId,
  type TariffBook,
  type Urgency,
} from "@/lib/mirror/model";
import { fileQuote, loadTariff, money } from "@/lib/mirror/publish";
import { useMirror } from "@/lib/mirror/store";

const URGENCIES: Urgency[] = ["normal", "urgent", "express"];

export function PricePanel() {
  const draft = useMirror((state) => state.draft);
  const [tariff, setTariff] = useState<TariffBook>(defaultTariff());
  const [regionId, setRegionId] = useState("");
  const [services, setServices] = useState<ServiceId[]>(["translate"]);
  const [urgency, setUrgency] = useState<Urgency>("normal");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void loadTariff().then((next) => {
      if (next) {
        setTariff(next);
        setRegionId((current) => current || next.regions[0]?.id || "");
      }
      setReady(true);
    });
  }, []);

  const region = tariff.regions.find((item) => item.id === regionId) ?? tariff.regions[0];
  const priced = fileQuote(
    tariff,
    draft.chars,
    draft.words,
    services,
    urgency,
    { ocr: false, layout: false, handwriting: false },
    region?.id || "",
    "ru",
  );

  function toggle(service: ServiceId) {
    setServices((current) => {
      const next = current.includes(service) ? current.filter((item) => item !== service) : [...current, service];
      return next.length ? next : current;
    });
  }

  return (
    <section className="card p-4 sm:p-6">
      <h2 className="font-display text-3xl">Расчёт по файлу</h2>
      <p className="mt-1 max-w-xl text-sm text-muted">
        Ставки назначает владелец в кабинете. Здесь их нельзя править. Объём берётся только из загруженного файла, не из набранного текста.
      </p>
      {!ready ? <p className="mt-4 text-sm text-muted">Читаем тариф владельца…</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {tariff.regions.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === region?.id ? "btn btn-primary" : "btn btn-ghost"}
            onClick={() => setRegionId(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {SERVICES.map((service) => (
          <button key={service} type="button" className={services.includes(service) ? "btn btn-primary" : "btn btn-ghost"} onClick={() => toggle(service)}>
            {SERVICE_LABEL[service]}
          </button>
        ))}
      </div>
      <label className="field mt-3 max-w-xs">
        Срок
        <select value={urgency} onChange={(event) => setUrgency(event.target.value as Urgency)}>
          {URGENCIES.map((item) => (
            <option key={item} value={item}>
              {URGENCY_LABEL[item]}
            </option>
          ))}
        </select>
      </label>
      {draft.chars ? (
        <>
          <p className="mt-4 text-sm text-muted">
            {draft.name || "Файл"} · {draft.chars.toLocaleString("ru-RU")} знаков · {draft.words.toLocaleString("ru-RU")} слов ·{" "}
            {(draft.chars / 1800).toLocaleString("ru-RU", { maximumFractionDigits: 2 })} стр. по 1800
            {draft.physicalPages != null ? ` · в файле ${draft.physicalPages}` : ""}
          </p>
          <p className="mt-2 font-display text-4xl">{priced.empty ? "Выберите услугу" : money(priced.total, priced.symbol)}</p>
          <ul className="mt-2 text-sm text-muted">
            {priced.lines.map((line) => (
              <li key={line.service}>
                {SERVICE_LABEL[line.service]} · {formatUnits(line.units, line.unit)} {UNIT_LABEL[line.unit]} × {line.rate} ={" "}
                {money(line.sum, priced.symbol)}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-4 text-muted">Сначала загрузите файл на странице перевода. Без файла сумма не считается.</p>
      )}
      <Link to="/" hash="paid" className="btn btn-primary mt-5">
        Платная заявка владельцу
      </Link>
    </section>
  );
}
