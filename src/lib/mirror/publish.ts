import { money, quote, type QuoteInput, type ServiceId, type TariffBook, type Urgency } from "./model";
import { explainPayError, normalizeFx, PayError, type FxBook, type PayCode } from "./pay";

export type OwnerReceipt = {
  ok: true;
  id: string;
  token: string;
  usd: number;
  local: number;
  rate: number;
  currency: string;
  symbol: string;
};

export async function loadOffer(): Promise<{ tariff: TariffBook; fx: FxBook; payout: { brand: string; last4: string } | null } | null> {
  let response: Response;
  try {
    response = await fetch("/api/public/tariff");
  } catch {
    return null;
  }
  if (!response.ok) return null;
  const data = (await response.json().catch(() => null)) as {
    tariff?: TariffBook;
    fx?: FxBook;
    payout?: { brand?: string; last4?: string } | null;
  } | null;
  if (!data?.tariff) return null;
  const last4 = data.payout?.last4 || "";
  const payout = /^\d{4}$/.test(last4) ? { brand: String(data.payout?.brand || "Карта"), last4 } : null;
  return { tariff: data.tariff, fx: normalizeFx(data.fx), payout };
}

export async function loadTariff(): Promise<TariffBook | null> {
  const offer = await loadOffer();
  return offer?.tariff ?? null;
}

export async function sendToOwner(body: Record<string, unknown>): Promise<OwnerReceipt> {
  let response: Response;
  try {
    response = await fetch("/api/public/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Нет связи. Заявка не ушла, повторите.");
  }
  const data = (await response.json().catch(() => ({}))) as Partial<OwnerReceipt> & { error?: string };
  if (!response.ok || !data.ok || !data.id || !data.token) {
    throw new Error(data.error || "Не удалось передать текст владельцу.");
  }
  return {
    ok: true,
    id: data.id,
    token: data.token,
    usd: Number(data.usd) || 0,
    local: Number(data.local) || 0,
    rate: Number(data.rate) || 0,
    currency: String(data.currency || ""),
    symbol: String(data.symbol || ""),
  };
}

export async function payOrder(body: { id: string; token: string; method: "card" | "wallet"; brand: string; last4: string; exp: string }) {
  return postPay(body);
}

export async function notePayFailure(id: string, token: string, note: string) {
  try {
    await postPay({ phase: "fail", id, token, note });
  } catch {
    /* the screen already shows the error; the cabinet note is best-effort */
  }
}

async function postPay(body: Record<string, unknown>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch("/api/public/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; code?: PayCode };
    if (!response.ok || !data.ok) {
      throw new PayError(data.code || "server", data.error || "Оплата не прошла. Заявка сохранена, повторите.");
    }
    return data;
  } catch (error) {
    if (error instanceof PayError) throw error;
    throw explainPayError(error).code === "cancelled"
      ? new PayError("network", "Сервер не ответил. Заявка сохранена, оплата не списана.")
      : new PayError("network", explainPayError(error).message);
  } finally {
    clearTimeout(timer);
  }
}

export function fileQuote(
  tariff: TariffBook,
  chars: number,
  words: number,
  services: ServiceId[],
  urgency: Urgency,
  extras: { ocr: boolean; layout: boolean; handwriting: boolean },
  regionId: string,
  lang: string,
) {
  const input: QuoteInput = { regionId, services, urgency, lang, chars, words, ...extras };
  return quote(tariff, input);
}

export { money };
