import { createFileRoute } from "@tanstack/react-router";
import { publicPayout, readFxBook, readTariff } from "@/lib/mirror/studio.server";

export const Route = createFileRoute("/api/public/tariff")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const [tariff, fx, payout] = await Promise.all([readTariff(), readFxBook(), publicPayout()]);
          return Response.json({ tariff, fx, payout });
        } catch {
          return Response.json({ error: "Тариф сейчас не открывается." }, { status: 500 });
        }
      },
    },
  },
});