import { useState } from "react";
import { money } from "@/lib/mirror/model";
import {
  checkCharge,
  checkCvc,
  checkExpiry,
  checkHolder,
  explainPayError,
  maskCard,
  usdLabel,
  type Charge,
  type PayCode,
} from "@/lib/mirror/pay";
import { notePayFailure, payOrder } from "@/lib/mirror/publish";

type Problem = { code: PayCode; message: string };

export function PaySheet({
  id,
  token,
  charge,
  symbol,
  payout,
  onPaid,
}: {
  id: string;
  token: string;
  charge: Charge;
  symbol: string;
  payout?: { brand: string; last4: string } | null;
  onPaid: () => void;
}) {
  const [method, setMethod] = useState<"card" | "wallet">("card");
  const [holder, setHolder] = useState("");
  const [number, setNumber] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);

  async function fail(error: unknown) {
    const next = explainPayError(error);
    setProblem(next);
    await notePayFailure(id, token, next.message);
  }

  async function payCard() {
    setProblem(null);
    try {
      checkCharge(charge);
      checkHolder(holder);
      checkExpiry(exp);
      checkCvc(cvc);
      const card = maskCard(number);
      setBusy(true);
      await payOrder({ id, token, method: "card", brand: card.brand, last4: card.last4, exp });
      setNumber("");
      setCvc("");
      onPaid();
    } catch (error) {
      await fail(error);
    } finally {
      setBusy(false);
    }
  }

  async function payWallet() {
    setProblem(null);
    setBusy(true);
    try {
      checkCharge(charge);
      if (typeof window === "undefined" || !("PaymentRequest" in window)) {
        throw Object.assign(new Error("wallet"), { name: "NotSupportedError" });
      }
      const request = new PaymentRequest(
        [{ supportedMethods: "basic-card", data: { supportedNetworks: ["visa", "mastercard", "mir"] } }],
        {
          total: {
            label: "Перевод Mirror-info",
            amount: { currency: charge.currency, value: charge.local.toFixed(2) },
          },
        },
      );
      const result = await request.show();
      try {
        const details = result.details as { cardNumber?: string };
        const card = maskCard(String(details.cardNumber || ""));
        await payOrder({ id, token, method: "wallet", brand: card.brand, last4: card.last4, exp: "" });
        await result.complete("success");
        onPaid();
      } catch (error) {
        await result.complete("fail").catch(() => undefined);
        throw error;
      }
    } catch (error) {
      await fail(error);
    } finally {
      setBusy(false);
    }
  }

  const calm = problem?.code === "cancelled";

  return (
    <div className="mt-4 grid gap-3 rounded-2xl border border-line bg-paper p-4">
      <div>
        <p className="text-sm font-semibold text-pistachio">Оплата</p>
        <p className="mt-1 font-display text-3xl">{money(charge.local, symbol)}</p>
        <p className="text-sm text-muted">
          {usdLabel(charge.usd)} · курс бюро {charge.rate ? charge.rate.toLocaleString("ru-RU") : "не задан"} {charge.currency}
        </p>
        <p className="mt-1 text-sm text-muted">
          {payout ? `Перечисление на ${payout.brand} ···· ${payout.last4}` : "Карта для перечисления ещё не привязана. Оплата фиксируется в кабинете."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={method === "card" ? "btn btn-primary" : "btn btn-ghost"} onClick={() => setMethod("card")}>
          Карта
        </button>
        <button type="button" className={method === "wallet" ? "btn btn-primary" : "btn btn-ghost"} onClick={() => setMethod("wallet")}>
          Google Wallet
        </button>
      </div>
      {method === "card" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field sm:col-span-2">
            Имя на карте
            <input value={holder} autoComplete="cc-name" onChange={(event) => setHolder(event.target.value)} />
          </label>
          <label className="field sm:col-span-2">
            Номер
            <input
              value={number}
              inputMode="numeric"
              autoComplete="cc-number"
              onChange={(event) => setNumber(event.target.value)}
            />
          </label>
          <label className="field">
            Срок
            <input value={exp} inputMode="numeric" autoComplete="cc-exp" placeholder="ММ/ГГ" onChange={(event) => setExp(event.target.value)} />
          </label>
          <label className="field">
            Код
            <input value={cvc} inputMode="numeric" autoComplete="cc-csc" onChange={(event) => setCvc(event.target.value)} />
          </label>
          <p className="text-sm text-muted sm:col-span-2">Номер целиком не хранится: в кабинет уходят только бренд и последние 4 цифры.</p>
          <button type="button" className="btn btn-primary sm:col-span-2" disabled={busy} onClick={() => void payCard()}>
            {busy ? "Проверяем оплату…" : "Оплатить картой"}
          </button>
        </div>
      ) : (
        <div className="grid gap-3">
          <p className="text-sm text-muted">Google Wallet откроет сохранённые карты. Если окно не появилось, оплатите картой — заявка уже лежит у владельца.</p>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void payWallet()}>
            {busy ? "Ждём кошелёк…" : "Оплатить через Google Wallet"}
          </button>
        </div>
      )}
      {problem ? (
        <p className="pay-alert" data-tone={calm ? "cancel" : "stop"} role="alert">
          {problem.message}
        </p>
      ) : null}
    </div>
  );
}
