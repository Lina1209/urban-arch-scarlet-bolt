import { useState } from "react";
import { maskCard, type FxBook, type PayoutCard } from "@/lib/mirror/pay";
import { saveOwnerFx, saveOwnerPayout } from "@/lib/mirror/server";

export function OwnerMoney({
  fx,
  payout,
  onSaved,
}: {
  fx: FxBook;
  payout: PayoutCard | null;
  onSaved: () => void;
}) {
  const [rates, setRates] = useState(fx.rates);
  const [holder, setHolder] = useState(payout?.holder || "");
  const [number, setNumber] = useState("");
  const [exp, setExp] = useState(payout?.exp || "");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const codes = Object.keys(rates).filter((code) => code !== "USD");

  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <article className="card p-4">
        <h2 className="font-display text-2xl">Куда приходит оплата</h2>
        <p className="mt-1 text-sm text-muted">
          {payout ? `Сейчас ${payout.brand} ···· ${payout.last4}` : "Карта ещё не привязана. Клиент всё равно может оплатить заявку."}
        </p>
        <div className="mt-3 grid gap-3">
          <label className="field">
            Имя на карте
            <input value={holder} autoComplete="cc-name" onChange={(event) => setHolder(event.target.value)} />
          </label>
          <label className="field">
            Номер
            <input value={number} inputMode="numeric" autoComplete="cc-number" onChange={(event) => setNumber(event.target.value)} />
          </label>
          <label className="field">
            Срок
            <input value={exp} inputMode="numeric" autoComplete="cc-exp" placeholder="ММ/ГГ" onChange={(event) => setExp(event.target.value)} />
          </label>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setError("");
              setNote("");
              try {
                const card = maskCard(number);
                void saveOwnerPayout({ data: { holder, brand: card.brand, last4: card.last4, exp } })
                  .then(() => {
                    setNumber("");
                    setNote("Карта для перечисления сохранена. Полный номер не хранится.");
                    onSaved();
                  })
                  .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Карта не сохранилась."));
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : "Карта не сохранилась.");
              }
            }}
          >
            Привязать карту
          </button>
        </div>
      </article>
      <article className="card p-4">
        <h2 className="font-display text-2xl">Доллар и валюта заявки</h2>
        <p className="mt-1 text-sm text-muted">Оплата считается в долларах и показывается в валюте региона, откуда пришла заявка. Курс задаёте вы.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {codes.map((code) => (
            <label key={code} className="field">
              1 $ в {code}
              <input
                inputMode="decimal"
                value={String(rates[code] ?? "")}
                onChange={(event) => setRates({ ...rates, [code]: Number(event.target.value.replace(",", ".")) || 0 })}
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary mt-3"
          onClick={() => {
            setError("");
            void saveOwnerFx({ data: { usdPerPage: fx.usdPerPage, rates: { ...rates, USD: 1 } } })
              .then(() => {
                setNote("Курс бюро сохранён.");
                onSaved();
              })
              .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Курс не сохранился."));
          }}
        >
          Сохранить курс
        </button>
      </article>
      {note ? <p className="text-sm lg:col-span-2">{note}</p> : null}
      {error ? (
        <p className="pay-alert lg:col-span-2" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
