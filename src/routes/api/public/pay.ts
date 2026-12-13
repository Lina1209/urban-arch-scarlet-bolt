import { createFileRoute } from "@tanstack/react-router";
import { recordPayFailure, recordPayment } from "@/lib/mirror/studio.server";

function clip(value: unknown, max: number) {
  return String(value ?? "").slice(0, max);
}

export const Route = createFileRoute("/api/public/pay")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Record<string, unknown>;
        try {
          body = (await request.json()) as Record<string, unknown>;
        } catch {
          return Response.json({ error: "Некорректные данные оплаты.", code: "server" }, { status: 400 });
        }
        const id = clip(body.id, 80);
        const token = clip(body.token, 80);
        if (!id || !token) {
          return Response.json({ error: "Заявка не указана. Оплата не отправлена.", code: "order" }, { status: 400 });
        }
        try {
          if (body.phase === "fail") {
            await recordPayFailure(id, token, clip(body.note, 180));
            return Response.json({ ok: true });
          }
          const result = await recordPayment({
            id,
            token,
            method: clip(body.method, 16),
            brand: clip(body.brand, 24),
            last4: clip(body.last4, 8),
            exp: clip(body.exp, 8),
          });
          if (!result.ok) return Response.json({ error: result.error, code: result.code }, { status: result.status });
          return Response.json({ ok: true });
        } catch {
          return Response.json(
            { error: "Оплата не записалась. Заявка сохранена, повторите.", code: "server" },
            { status: 500 },
          );
        }
      },
    },
  },
});
