export type FxBook = {
  usdPerPage: number;
  rates: Record<string, number>;
};

export type PayoutCard = {
  holder: string;
  brand: string;
  last4: string;
  exp: string;
};

export function defaultFx(): FxBook {
  return {
    usdPerPage: 8,
    rates: { USD: 1, RUB: 92, KZT: 510, EUR: 0.92, GBP: 0.78, UAH: 41, TRY: 35, CNY: 7.2 },
  };
}

export function normalizeFx(raw: unknown): FxBook {
  const base = defaultFx();
  if (!raw || typeof raw !== "object") return base;
  const v = raw as Partial<FxBook>;
  const rates: Record<string, number> = { ...base.rates };
  if (v.rates && typeof v.rates === "object") {
    for (const [key, value] of Object.entries(v.rates)) {
      const n = Number(value);
      if (key && Number.isFinite(n) && n > 0) rates[key.toUpperCase()] = n;
    }
  }
  rates.USD = 1;
  const page = Number(v.usdPerPage);
  return { usdPerPage: Number.isFinite(page) && page >= 0 ? page : base.usdPerPage, rates };
}

export function settle(chars: number, urgencyK: number, currency: string, localQuote: number, fx: FxBook) {
  const code = (currency || "USD").toUpperCase();
  const rate = code === "USD" ? 1 : Number(fx.rates[code]) || 0;
  const pages = Math.max(0, chars) / 1800;
  const k = urgencyK > 0 ? urgencyK : 1;
  const fromPages = Math.round(pages * fx.usdPerPage * k * 100) / 100;
  const fromQuote = rate ? Math.round((localQuote / rate) * 100) / 100 : 0;
  const usd = fx.usdPerPage > 0 ? fromPages : fromQuote;
  const local = fx.usdPerPage > 0 && rate ? Math.round(usd * rate) : Math.round(localQuote);
  return { usd, local, rate: rate || 1, currency: code };
}

export function usdLabel(usd: number) {
  return `${usd.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
}

export function luhn(digits: string) {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = digits.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return digits.length >= 13 && digits.length <= 19 && sum % 10 === 0;
}

export function cardBrand(digits: string) {
  if (digits.startsWith("4")) return "Visa";
  if (/^5[1-5]/.test(digits) || /^2(2[2-9]|[3-6]|7[01]|720)/.test(digits)) return "Mastercard";
  if (/^220[0-4]/.test(digits)) return "Мир";
  return "Карта";
}

export function maskCard(number: string) {
  const digits = number.replace(/\D/g, "");
  if (!luhn(digits)) throw new PayError("card", "Номер карты не сходится. Проверьте цифры — оплата не отправлена.");
  return { brand: cardBrand(digits), last4: digits.slice(-4) };
}

export function normalizePayout(raw: unknown): PayoutCard | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Partial<PayoutCard>;
  const last4 = String(v.last4 || "");
  if (!/^\d{4}$/.test(last4)) return null;
  return {
    holder: String(v.holder || "").slice(0, 80),
    brand: String(v.brand || "Карта").slice(0, 24),
    last4,
    exp: /^\d{2}\/\d{2}$/.test(String(v.exp || "")) ? String(v.exp) : "",
  };
}

export type PayCode =
  | "card"
  | "expired"
  | "cvc"
  | "holder"
  | "amount"
  | "currency"
  | "cancelled"
  | "wallet"
  | "duplicate"
  | "order"
  | "network"
  | "server";

export class PayError extends Error {
  code: PayCode;
  constructor(code: PayCode, message: string) {
    super(message);
    this.name = "PayError";
    this.code = code;
  }
}

export type Charge = { usd: number; local: number; rate: number; currency: string };

export function convertQuote(local: number, currency: string, fx: FxBook): Charge {
  const code = (currency || "").toUpperCase();
  const rate = code === "USD" ? 1 : Number(fx.rates[code]) || 0;
  const rounded = Math.round(Number(local) || 0);
  const usd = rate ? Math.round((rounded / rate) * 100) / 100 : 0;
  return { usd, local: rounded, rate, currency: code };
}

export function checkCharge(charge: Charge) {
  if (!charge.currency) throw new PayError("currency", "Не выбрана валюта заявки. Оплата остановлена.");
  if (!charge.rate || charge.rate <= 0) {
    throw new PayError("currency", `Нет курса для ${charge.currency}. Оплата не отправлена, заявка сохранена.`);
  }
  if (!Number.isFinite(charge.local) || charge.local <= 0 || !Number.isFinite(charge.usd) || charge.usd <= 0) {
    throw new PayError("amount", "Сумма к оплате нулевая. Загрузите файл и проверьте ставку.");
  }
}

export function checkHolder(name: string) {
  if (name.trim().length < 2) throw new PayError("holder", "Напишите имя, как на карте.");
}

export function checkExpiry(exp: string, now = new Date()) {
  const match = /^(\d{2})\/(\d{2})$/.exec(exp.trim());
  if (!match) throw new PayError("expired", "Срок карты укажите как ММ/ГГ.");
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) throw new PayError("expired", "Месяц на карте неверный.");
  if (new Date(year, month, 1) <= now) throw new PayError("expired", "Срок карты истёк. Оплата не отправлена.");
}

export function checkCvc(cvc: string) {
  const digits = cvc.replace(/\D/g, "");
  if (digits.length < 3 || digits.length > 4) throw new PayError("cvc", "Код на обороте — 3 или 4 цифры. Оплата не отправлена.");
}

export function safePayNote(message: string) {
  return message.replace(/\d[\d\s-]{8,}\d/g, "••••").replace(/\s+/g, " ").trim().slice(0, 180);
}

export function explainPayError(error: unknown): { code: PayCode; message: string } {
  if (error instanceof PayError) return { code: error.code, message: error.message };
  const name = error instanceof Error ? error.name : "";
  if (name === "AbortError" || name === "NotAllowedError") {
    return { code: "cancelled", message: "Оплата отменена. Деньги не списаны, заявку можно оплатить ещё раз." };
  }
  if (name === "NotSupportedError" || name === "SecurityError") {
    return { code: "wallet", message: "Google Wallet здесь не открылся. Оплатите картой — заявка сохранена." };
  }
  const message = error instanceof Error ? error.message : "";
  if (/failed to fetch|network|load failed|сеть/i.test(message)) {
    return { code: "network", message: "Нет связи. Заявка сохранена, оплата не списана." };
  }
  if (message && message.length < 180 && !/\d[\d\s-]{8,}\d/.test(message)) {
    return { code: "server", message };
  }
  return { code: "server", message: "Оплата не прошла. Заявка сохранена, попробуйте ещё раз или другую карту." };
}
