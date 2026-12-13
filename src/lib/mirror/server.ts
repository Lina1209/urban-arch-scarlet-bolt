import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { lockOrders, normalize, type TariffBook } from "./model";
import { listIntake, setIntakeStatus, writeTariff } from "./studio.server";
import {
  askOwnerCode,
  confirmOwnerCode,
  deliverEditionText,
  ownerGateView,
  saveEditionText,
  writeFxBook,
  writePayoutCard,
} from "./owner.server";
import { normalizeFx, type FxBook, type PayoutCard } from "./pay";

function ownerEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Нужна почта владельца");
  return email;
}

export const ownerGate = createServerFn({ method: "GET" }).handler(async () => ownerGateView());

export const requestOwnerCode = createServerFn({ method: "POST" })
  .validator((input: { email: string }) => ({ email: ownerEmail(input?.email || "") }))
  .handler(async ({ data }) => askOwnerCode(data.email));

export const confirmOwnerCodeFn = createServerFn({ method: "POST" })
  .validator((input: { email: string; code: string }) => {
    const code = String(input?.code || "").replace(/\D/g, "");
    if (code.length !== 6) throw new Error("Код — 6 цифр");
    return { email: ownerEmail(input?.email || ""), code };
  })
  .handler(async ({ data }) => confirmOwnerCode(data.email, data.code));

export const saveOwnerFx = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((fx: FxBook) => normalizeFx(fx))
  .handler(async ({ context, data }) => writeFxBook(context.userId, data));

export const saveOwnerPayout = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((card: PayoutCard) => {
    if (!card || !/^\d{4}$/.test(card.last4)) throw new Error("Карта не прошла проверку");
    return {
      holder: String(card.holder || "").slice(0, 80),
      brand: String(card.brand || "Карта").slice(0, 24),
      last4: card.last4,
      exp: String(card.exp || "").slice(0, 5),
    };
  })
  .handler(async ({ context, data }) => writePayoutCard(context.userId, data));

export const saveEdition = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; text: string }) => {
    if (!input?.id || typeof input.text !== "string") throw new Error("Некорректная редакция");
    if (input.text.length > 1_200_000) throw new Error("Текст редакции слишком большой");
    return { id: input.id, text: input.text };
  })
  .handler(async ({ context, data }) => saveEditionText(context.userId, data.id, data.text));

export const deliverEdition = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => {
    if (!input?.id) throw new Error("Некорректная заявка");
    return { id: input.id };
  })
  .handler(async ({ context, data }) => deliverEditionText(context.userId, data.id));

export const pullState = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const rows = await sql<{ payload: string; updated_at: number }>`
      select payload, updated_at from mirror_state where user_id = ${context.userId}
    `;
    const row = rows[0];
    if (!row) return null;
    return { payload: row.payload, updatedAt: Number(row.updated_at) };
  });

export const pushState = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { payload: string; updatedAt: number }) => {
    if (!input || typeof input.payload !== "string" || typeof input.updatedAt !== "number") {
      throw new Error("Некорректный кабинет");
    }
    if (input.payload.length > 1_600_000) throw new Error("Кабинет слишком большой для сохранения");
    return input;
  })
  .handler(async ({ context, data }) => {
    let locked;
    try {
      locked = lockOrders(normalize(JSON.parse(data.payload)));
    } catch {
      throw new Error("Кабинет не читается");
    }
    const payload = JSON.stringify(locked);
    const sql = await getSql();
    await sql`
      insert into mirror_state (user_id, payload, updated_at)
      values (${context.userId}, ${payload}, ${data.updatedAt})
      on conflict (user_id) do update
      set payload = excluded.payload, updated_at = excluded.updated_at
    `;
    return { payload, updatedAt: data.updatedAt };
  });

export const ownerDesk = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => listIntake(context.userId));

export const saveStudioTariff = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((tariff: TariffBook) => {
    if (!tariff || !Array.isArray(tariff.regions)) throw new Error("Некорректный тариф");
    return tariff;
  })
  .handler(async ({ context, data }) => writeTariff(context.userId, data));

export const updateIntakeStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; status: string }) => {
    if (!input?.id || !input.status) throw new Error("Некорректная заявка");
    return input;
  })
  .handler(async ({ context, data }) => setIntakeStatus(context.userId, data.id, data.status));
