import {
  blankRegion,
  defaultTariff,
  SERVICES,
  SERVICE_LABEL,
  UNIT_LABEL,
  URGENCY_LABEL,
  type ServiceId,
  type TariffBook,
  type Unit,
  type Urgency,
} from "@/lib/mirror/model";
import { updateRegion } from "@/lib/mirror/store";

const URGENCIES: Urgency[] = ["normal", "urgent", "express"];
const UNITS: Unit[] = ["page", "word", "char"];

export function TariffEditor({ tariff, onChange }: { tariff: TariffBook; onChange: (next: TariffBook) => void }) {
  return (
    <section className="card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl">Тариф бюро</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Эти ставки видите только вы. Публичный расчёт берёт их как есть: регионы не переводятся друг в друга по курсу,
            формат файла ставку не умножает.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => onChange({ ...tariff, regions: [...tariff.regions, blankRegion()] })}>
            Регион
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => onChange(defaultTariff())}>
            Черновик
          </button>
        </div>
      </div>
      <div className="mt-5 grid gap-4">
        {tariff.regions.map((region) => (
          <article key={region.id} className="rounded-2xl border border-line p-4">
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="field">
                Регион
                <input
                  value={region.label}
                  onChange={(event) => onChange(updateRegion(tariff, region.id, (item) => ({ ...item, label: event.target.value })))}
                />
              </label>
              <label className="field">
                Валюта
                <input
                  value={region.currency}
                  onChange={(event) =>
                    onChange(updateRegion(tariff, region.id, (item) => ({ ...item, currency: event.target.value.toUpperCase() })))
                  }
                />
              </label>
              <label className="field">
                Знак
                <input
                  value={region.symbol}
                  onChange={(event) => onChange(updateRegion(tariff, region.id, (item) => ({ ...item, symbol: event.target.value })))}
                />
              </label>
              <div className="flex items-end">
                {tariff.regions.length > 1 ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => onChange({ ...tariff, regions: tariff.regions.filter((item) => item.id !== region.id) })}
                  >
                    Убрать
                  </button>
                ) : null}
              </div>
            </div>
            <div className="mt-4 grid gap-3">
              {SERVICES.map((service) => (
                <ServiceRow key={service} tariff={tariff} regionId={region.id} service={service} onChange={onChange} />
              ))}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {URGENCIES.map((item) => (
                <label key={item} className="field">
                  {URGENCY_LABEL[item]}, коэф.
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={region.urgency[item]}
                    onChange={(event) =>
                      onChange(
                        updateRegion(tariff, region.id, (current) => ({
                          ...current,
                          urgency: { ...current.urgency, [item]: Number(event.target.value) || 0 },
                        })),
                      )
                    }
                  />
                </label>
              ))}
              <label className="field">
                OCR, сумма
                <input
                  type="number"
                  min={0}
                  value={region.extras.ocr}
                  onChange={(event) =>
                    onChange(
                      updateRegion(tariff, region.id, (current) => ({
                        ...current,
                        extras: { ...current.extras, ocr: Number(event.target.value) || 0 },
                      })),
                    )
                  }
                />
              </label>
              <label className="field">
                Вёрстка, сумма
                <input
                  type="number"
                  min={0}
                  value={region.extras.layout}
                  onChange={(event) =>
                    onChange(
                      updateRegion(tariff, region.id, (current) => ({
                        ...current,
                        extras: { ...current.extras, layout: Number(event.target.value) || 0 },
                      })),
                    )
                  }
                />
              </label>
              <label className="field">
                Рукопись, сумма
                <input
                  type="number"
                  min={0}
                  value={region.extras.handwriting}
                  onChange={(event) =>
                    onChange(
                      updateRegion(tariff, region.id, (current) => ({
                        ...current,
                        extras: { ...current.extras, handwriting: Number(event.target.value) || 0 },
                      })),
                    )
                  }
                />
              </label>
            </div>
            <div className="mt-4">
              <p className="text-sm font-semibold">Коэффициенты языков</p>
              {region.langs.map((item, index) => (
                <div key={`${region.id}-${index}`} className="mt-2 grid grid-cols-[1fr_6rem_auto] gap-2">
                  <input
                    className="min-h-11 rounded-xl border border-line bg-paper px-3"
                    value={item.code}
                    onChange={(event) =>
                      onChange(
                        updateRegion(tariff, region.id, (current) => ({
                          ...current,
                          langs: current.langs.map((langRow, row) => (row === index ? { ...langRow, code: event.target.value } : langRow)),
                        })),
                      )
                    }
                  />
                  <input
                    className="min-h-11 rounded-xl border border-line bg-paper px-3"
                    type="number"
                    step="0.05"
                    value={item.k}
                    onChange={(event) =>
                      onChange(
                        updateRegion(tariff, region.id, (current) => ({
                          ...current,
                          langs: current.langs.map((langRow, row) =>
                            row === index ? { ...langRow, k: Number(event.target.value) || 0 } : langRow,
                          ),
                        })),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() =>
                      onChange(
                        updateRegion(tariff, region.id, (current) => ({
                          ...current,
                          langs: current.langs.filter((_, row) => row !== index),
                        })),
                      )
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-ghost mt-2"
                onClick={() =>
                  onChange(
                    updateRegion(tariff, region.id, (current) => ({
                      ...current,
                      langs: [...current.langs, { code: "en", k: 1 }],
                    })),
                  )
                }
              >
                Коэффициент
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function ServiceRow({
  tariff,
  regionId,
  service,
  onChange,
}: {
  tariff: TariffBook;
  regionId: string;
  service: ServiceId;
  onChange: (next: TariffBook) => void;
}) {
  const region = tariff.regions.find((item) => item.id === regionId);
  if (!region) return null;
  const rule = region.services[service];
  return (
    <div className="grid gap-2 sm:grid-cols-[8rem_1fr_8rem_8rem] sm:items-end">
      <p className="font-semibold">{SERVICE_LABEL[service]}</p>
      <label className="field">
        Ставка
        <input
          type="number"
          min={0}
          value={rule.rate}
          onChange={(event) =>
            onChange(
              updateRegion(tariff, regionId, (item) => ({
                ...item,
                services: { ...item.services, [service]: { ...item.services[service], rate: Number(event.target.value) || 0 } },
              })),
            )
          }
        />
      </label>
      <label className="field">
        Единица
        <select
          value={rule.unit}
          onChange={(event) =>
            onChange(
              updateRegion(tariff, regionId, (item) => ({
                ...item,
                services: {
                  ...item.services,
                  [service]: { ...item.services[service], unit: event.target.value as Unit },
                },
              })),
            )
          }
        >
          {UNITS.map((unit) => (
            <option key={unit} value={unit}>
              {UNIT_LABEL[unit]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Минимум
        <input
          type="number"
          min={0}
          value={rule.min}
          onChange={(event) =>
            onChange(
              updateRegion(tariff, regionId, (item) => ({
                ...item,
                services: { ...item.services, [service]: { ...item.services[service], min: Number(event.target.value) || 0 } },
              })),
            )
          }
        />
      </label>
    </div>
  );
}
