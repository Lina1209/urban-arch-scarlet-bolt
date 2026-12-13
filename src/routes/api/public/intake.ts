import { createFileRoute } from "@tanstack/react-router";
import { insertIntake } from "@/lib/mirror/studio.server";

function clip(value: unknown, max: number) {
  return String(value ?? "").slice(0, max);
}

export const Route = createFileRoute("/api/public/intake")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Record<string, unknown>;
        try {
          const length = Number(request.headers.get("content-length") || 0);
          if (length > 2_400_000) return Response.json({ error: "Файл слишком большой для передачи." }, { status: 413 });
          body = (await request.json()) as Record<string, unknown>;
        } catch {
          return Response.json({ error: "Некорректная заявка." }, { status: 400 });
        }
        const kind = body.kind === "paid" ? "paid" : body.kind === "open" ? "open" : "";
        if (!kind) return Response.json({ error: "Не указан тип передачи." }, { status: 400 });
        const fileName = clip(body.fileName, 180);
        if (!fileName) return Response.json({ error: "Нет имени файла." }, { status: 400 });
        if (kind === "paid" && (!clip(body.name, 120) || !clip(body.contact, 180))) {
          return Response.json({ error: "Для платной заявки нужны имя и контакт." }, { status: 400 });
        }
        try {
          const saved = await insertIntake({
            kind,
            fileName,
            chars: Math.max(0, Math.round(Number(body.chars) || 0)),
            words: Math.max(0, Math.round(Number(body.words) || 0)),
            standardPages: clip(body.standardPages, 32),
            physicalPages: body.physicalPages == null ? null : Math.max(0, Math.round(Number(body.physicalPages) || 0)),
            srcLang: clip(body.srcLang, 16),
            tgtLang: clip(body.tgtLang, 16),
            name: clip(body.name, 120),
            contact: clip(body.contact, 180),
            comment: clip(body.comment, 2000),
            total: Math.max(0, Math.round(Number(body.total) || 0)),
            currency: clip(body.currency, 8),
            symbol: clip(body.symbol, 8),
            preview: clip(body.preview, 700),
            sourceText: clip(body.sourceText, 1_200_000),
            fullText: clip(body.fullText, 1_200_000),
            path: clip(body.path, 500),
          });
          return Response.json(saved);
        } catch {
          return Response.json({ error: "Заявку не удалось сохранить. Повторите через минуту." }, { status: 500 });
        }
      },
    },
  },
});
