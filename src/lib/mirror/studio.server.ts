import { getSql } from "@/lib/db";
import { defaultTariff, normalize, type TariffBook } from "./model";
import { convertQuote, defaultFx, normalizeFx, normalizePayout, safePayNote, type FxBook } from "./pay";

export type IntakeRow = {
  id: string;
  created_at: number;
  kind: string;
  file_name: string;
  chars: number;
  words: number;
  standard_pages: string;
  physical_pages: number | null;
  src_lang: string;
  tgt_lang: string;
  contact_name: string;
  contact: string;
  comment: string;
  total: number | null;
  currency: string;
  symbol: string;
  status: string;
  preview: string;
  source_text: string;
  full_text: string;
  path_json: string;
  pay_status: string | null;
  pay_note: string | null;
  pay_brand: string | null;
  pay_last4: string | null;
  usd_amount: string | null;
  edited_text: string | null;
};

export function cleanTariff(raw: unknown): TariffBook {
  if (!raw || typeof raw !== "object") return defaultTariff();
  return normalize({ tariff: raw as TariffBook }).tariff;
}

async function studioRow() {
  const sql = await getSql();
  const rows = await sql<{
    owner_user_id: string | null;
    owner_email: string | null;
    confirmed_at: number | null;
    tariff: string;
  }>`
    select owner_user_id, owner_email, confirmed_at, tariff from mirror_studio where id = 'studio'
  `;
  return { sql, row: rows[0] ?? null };
}

async function emailOf(userId: string) {
  const sql = await getSql();
  const rows = await sql<{ email: string }>`select email from "user" where id = ${userId}`;
  return String(rows[0]?.email || "").trim().toLowerCase();
}

export async function readTariff() {
  const { row } = await studioRow();
  if (!row?.tariff) return defaultTariff();
  try {
    return cleanTariff(JSON.parse(row.tariff));
  } catch {
    return defaultTariff();
  }
}

export async function claimAndRead(userId: string) {
  const { sql, row } = await studioRow();
  const now = Date.now();
  if (!row) {
    const tariff = defaultTariff();
    await sql`
      insert into mirror_studio (id, owner_user_id, tariff, updated_at)
      values ('studio', null, ${JSON.stringify(tariff)}, ${now})
    `;
    return { owner: false, tariff };
  }
  let tariff = defaultTariff();
  try {
    tariff = cleanTariff(JSON.parse(row.tariff || "null"));
  } catch {
    tariff = defaultTariff();
  }
  const locked = Boolean(row.owner_email && row.confirmed_at);
  if (!locked) return { owner: false, tariff };
  const email = await emailOf(userId);
  const mine = email === String(row.owner_email || "").toLowerCase();
  if (mine && row.owner_user_id !== userId) {
    await sql`update mirror_studio set owner_user_id = ${userId} where id = 'studio'`;
  }
  return { owner: mine, tariff };
}

export async function requireOwner(userId: string) {
  const access = await claimAndRead(userId);
  if (!access.owner) throw new Error("Только владелец");
  return access;
}

export async function writeTariff(userId: string, tariff: TariffBook) {
  const access = await claimAndRead(userId);
  if (!access.owner) throw new Error("Тариф назначает только владелец");
  const clean = cleanTariff(tariff);
  const sql = await getSql();
  await sql`
    update mirror_studio set tariff = ${JSON.stringify(clean)}, updated_at = ${Date.now()} where id = 'studio'
  `;
  return clean;
}

export async function readFxBook(): Promise<FxBook> {
  const sql = await getSql();
  const rows = await sql<{ fx_json: string | null }>`select fx_json from mirror_studio where id = 'studio'`;
  if (!rows[0]?.fx_json) return defaultFx();
  try {
    return normalizeFx(JSON.parse(rows[0].fx_json));
  } catch {
    return defaultFx();
  }
}

export async function insertIntake(input: {
  kind: string;
  fileName: string;
  chars: number;
  words: number;
  standardPages: string;
  physicalPages: number | null;
  srcLang: string;
  tgtLang: string;
  name: string;
  contact: string;
  comment: string;
  total: number;
  currency: string;
  symbol: string;
  preview: string;
  sourceText: string;
  fullText: string;
  path: string;
}) {
  const sql = await getSql();
  const id = crypto.randomUUID();
  const token = crypto.randomUUID();
  const status = input.kind === "paid" ? (input.sourceText.trim() ? "Файл" : "Связь") : "Открытый";
  const charge = input.kind === "paid" ? convertQuote(input.total, input.currency, await readFxBook()) : null;
  await sql`
    insert into mirror_intake (
      id, created_at, kind, file_name, chars, words, standard_pages, physical_pages,
      src_lang, tgt_lang, contact_name, contact, comment, total, currency, symbol,
      status, preview, source_text, full_text, path_json, client_token, usd_amount, fx_rate
    ) values (
      ${id}, ${Date.now()}, ${input.kind}, ${input.fileName}, ${input.chars}, ${input.words},
      ${input.standardPages}, ${input.physicalPages}, ${input.srcLang}, ${input.tgtLang},
      ${input.name}, ${input.contact}, ${input.comment}, ${input.total}, ${input.currency},
      ${input.symbol}, ${status}, ${input.preview}, ${input.sourceText}, ${input.fullText}, ${input.path},
      ${token}, ${charge ? charge.usd.toFixed(2) : ""}, ${charge ? String(charge.rate) : ""}
    )
  `;
  return {
    ok: true as const,
    id,
    token,
    usd: charge?.usd ?? 0,
    local: charge?.local ?? input.total,
    rate: charge?.rate ?? 0,
    currency: charge?.currency || input.currency,
    symbol: input.symbol,
  };
}

async function deskMeta() {
  const sql = await getSql();
  const rows = await sql<{ payout_json: string | null; fx_json: string | null; owner_email: string | null }>`
    select payout_json, fx_json, owner_email from mirror_studio where id = 'studio'
  `;
  const row = rows[0];
  let fx = defaultFx();
  if (row?.fx_json) {
    try {
      fx = normalizeFx(JSON.parse(row.fx_json));
    } catch {
      fx = defaultFx();
    }
  }
  const payout = (() => {
    if (!row?.payout_json) return null;
    try {
      return normalizePayout(JSON.parse(row.payout_json));
    } catch {
      return null;
    }
  })();
  return { fx, payout, ownerEmail: row?.owner_email ?? null };
}

export async function publicPayout() {
  const meta = await deskMeta();
  if (!meta.payout) return null;
  return { brand: meta.payout.brand, last4: meta.payout.last4 };
}

export async function listIntake(userId: string) {
  const access = await claimAndRead(userId);
  if (!access.owner) {
    return { owner: false as const, tariff: access.tariff, items: [] as IntakeRow[], fx: defaultFx(), payout: null, ownerEmail: null as string | null };
  }
  const sql = await getSql();
  const items = await sql<IntakeRow>`
    select id, created_at, kind, file_name, chars, words, standard_pages, physical_pages,
      src_lang, tgt_lang, contact_name, contact, comment, total, currency, symbol,
      status, preview, source_text, full_text, path_json,
      pay_status, pay_note, pay_brand, pay_last4, usd_amount, edited_text
    from mirror_intake
    order by created_at desc
    limit 40
  `;
  return { owner: true as const, tariff: access.tariff, items, ...(await deskMeta()) };
}

export async function setIntakeStatus(userId: string, id: string, status: string) {
  const access = await claimAndRead(userId);
  if (!access.owner) throw new Error("Только владелец меняет заявки");
  const allowed = ["Связь", "Файл", "Оплата", "Готовый файл", "Новая", "В работе", "Выполнена", "Отменена", "Открытый"];
  if (!allowed.includes(status)) throw new Error("Неизвестный статус");
  const sql = await getSql();
  await sql`update mirror_intake set status = ${status} where id = ${id}`;
  return { ok: true as const };
}

type PayResult =
  | { ok: true }
  | { ok: false; code: "order" | "duplicate" | "amount" | "currency" | "card" | "server"; error: string; status: number };

export async function recordPayment(input: {
  id: string;
  token: string;
  method: string;
  brand: string;
  last4: string;
  exp: string;
}): Promise<PayResult> {
  const sql = await getSql();
  const rows = await sql<{ id: string; kind: string; total: number | null; currency: string | null; pay_status: string | null; fx_rate: string | null }>`
    select id, kind, total, currency, pay_status, fx_rate from mirror_intake
    where id = ${input.id} and client_token = ${input.token}
  `;
  const row = rows[0];
  if (!row || row.kind !== "paid") {
    return { ok: false, code: "order", error: "Заявка не найдена. Оплата не отправлена.", status: 404 };
  }
  if (row.pay_status === "принята") {
    return { ok: false, code: "duplicate", error: "Эта заявка уже оплачена. Повторно деньги не списываются.", status: 409 };
  }
  const total = Number(row.total) || 0;
  const rate = Number(row.fx_rate) || 0;
  if (total <= 0) return { ok: false, code: "amount", error: "Сумма заявки нулевая. Оплата не принята.", status: 400 };
  if (rate <= 0) {
    return { ok: false, code: "currency", error: `Нет курса для ${row.currency || "этой валюты"}. Оплата остановлена.`, status: 422 };
  }
  if (input.method !== "card" && input.method !== "wallet") {
    return { ok: false, code: "server", error: "Неизвестный способ оплаты.", status: 400 };
  }
  if (!/^\d{4}$/.test(input.last4)) {
    return { ok: false, code: "card", error: "Карта не прошла проверку. Введите номер ещё раз.", status: 400 };
  }
  if (input.method === "card" && !/^\d{2}\/\d{2}$/.test(input.exp)) {
    return { ok: false, code: "card", error: "Срок карты неверный. Оплата не принята.", status: 400 };
  }
  const brand = input.brand.slice(0, 24) || "Карта";
  await sql`
    update mirror_intake
    set status = 'Оплата', pay_method = ${input.method}, pay_brand = ${brand}, pay_last4 = ${input.last4},
        pay_status = 'принята', pay_note = null
    where id = ${input.id} and client_token = ${input.token} and (pay_status is null or pay_status <> 'принята')
  `;
  return { ok: true };
}

export async function recordPayFailure(id: string, token: string, note: string) {
  const sql = await getSql();
  const safe = safePayNote(note) || "Оплата не прошла";
  await sql`
    update mirror_intake set pay_status = 'ошибка', pay_note = ${safe}
    where id = ${id} and client_token = ${token} and (pay_status is null or pay_status <> 'принята')
  `;
  return { ok: true as const };
}
