import { createHash, randomInt } from "node:crypto";
import { getSql } from "@/lib/db";
import { defaultTariff } from "./model";
import { normalizeFx, normalizePayout, type FxBook, type PayoutCard } from "./pay";
import { requireOwner } from "./studio.server";

function hashCode(email: string, code: string) {
  return createHash("sha256").update(`${email}|${code}|mirror-info-owner`).digest("hex");
}

function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i += 1) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

async function ensureStudio() {
  const sql = await getSql();
  const rows = await sql<{ owner_email: string | null; confirmed_at: number | null; code_hash: string | null; code_expires: number | null }>`
    select owner_email, confirmed_at, code_hash, code_expires from mirror_studio where id = 'studio'
  `;
  if (!rows[0]) {
    await sql`
      insert into mirror_studio (id, owner_user_id, tariff, updated_at)
      values ('studio', null, ${JSON.stringify(defaultTariff())}, ${Date.now()})
    `;
    return { sql, row: null };
  }
  return { sql, row: rows[0] };
}

export async function ownerGateView() {
  const { row } = await ensureStudio();
  const confirmed = Boolean(row?.confirmed_at && row.owner_email);
  return { email: confirmed ? row?.owner_email ?? null : null, confirmed };
}

async function sendCode(email: string, code: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(email)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: "Код входа Mirror-info",
        _template: "box",
        _captcha: "false",
        message: `Код подтверждения входа владельца: ${code}. Он действует 15 минут. Если это были не вы, ничего не делайте.`,
      }),
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => ({}))) as { success?: boolean | string };
    return response.ok && (data.success === true || data.success === "true");
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function askOwnerCode(email: string) {
  const { sql, row } = await ensureStudio();
  const locked = Boolean(row?.confirmed_at && row.owner_email);
  if (locked && row?.owner_email !== email) throw new Error("Вход владельца только с уже подтверждённой почты");
  const now = Date.now();
  if (locked && row?.code_expires && now < Number(row.code_expires) - 14 * 60 * 1000) {
    throw new Error("Код уже отправлен. Подождите минуту и запросите снова.");
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const expires = now + 15 * 60 * 1000;
  await sql`
    update mirror_studio
    set code_hash = ${hashCode(email, code)}, code_expires = ${expires}
    where id = 'studio'
  `;
  const sent = await sendCode(email, code);
  return { ok: true as const, sent, locked, reveal: !sent && !locked ? code : undefined };
}

export async function confirmOwnerCode(email: string, code: string) {
  const { sql, row } = await ensureStudio();
  if (!row?.code_hash || !row.code_expires || Date.now() > Number(row.code_expires)) {
    throw new Error("Код истёк. Запросите новый.");
  }
  if (row.confirmed_at && row.owner_email && row.owner_email !== email) {
    throw new Error("Вход владельца только с уже подтверждённой почты");
  }
  const digits = code.replace(/\D/g, "");
  if (!same(row.code_hash, hashCode(email, digits))) throw new Error("Код не совпал");
  await sql`
    update mirror_studio
    set owner_email = ${email}, confirmed_at = ${Date.now()}, code_hash = null, code_expires = null
    where id = 'studio'
  `;
  return { ok: true as const, email };
}

export async function writeFxBook(userId: string, fx: FxBook) {
  await requireOwner(userId);
  const clean = normalizeFx(fx);
  const sql = await getSql();
  await sql`update mirror_studio set fx_json = ${JSON.stringify(clean)}, updated_at = ${Date.now()} where id = 'studio'`;
  return clean;
}

export async function writePayoutCard(userId: string, card: PayoutCard) {
  await requireOwner(userId);
  const clean = normalizePayout(card);
  if (!clean?.holder || clean.holder.trim().length < 2 || !clean.exp) throw new Error("Укажите имя на карте и срок");
  const sql = await getSql();
  await sql`update mirror_studio set payout_json = ${JSON.stringify(clean)}, updated_at = ${Date.now()} where id = 'studio'`;
  return { brand: clean.brand, last4: clean.last4, holder: clean.holder, exp: clean.exp };
}

export async function saveEditionText(userId: string, id: string, text: string) {
  await requireOwner(userId);
  const sql = await getSql();
  const body = text.slice(0, 1_200_000);
  const rows = await sql<{ id: string }>`select id from mirror_intake where id = ${id}`;
  if (!rows[0]) throw new Error("Заявка не найдена");
  await sql`update mirror_intake set edited_text = ${body} where id = ${id}`;
  return { ok: true as const };
}

export async function deliverEditionText(userId: string, id: string) {
  await requireOwner(userId);
  const sql = await getSql();
  const rows = await sql<{ edited_text: string | null; full_text: string | null; file_name: string }>`
    select edited_text, full_text, file_name from mirror_intake where id = ${id}
  `;
  const row = rows[0];
  if (!row) throw new Error("Заявка не найдена");
  const finished = (row.edited_text || row.full_text || "").slice(0, 1_200_000);
  if (!finished.trim()) throw new Error("Сначала сохраните текст редакции");
  const name = row.file_name.replace(/\.[^.]+$/, "") + "-gotovo.txt";
  await sql`
    update mirror_intake
    set finished_text = ${finished}, finished_name = ${name}, status = 'Готовый файл'
    where id = ${id}
  `;
  return { ok: true as const, name };
}
