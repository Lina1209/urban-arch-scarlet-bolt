import { createServerFn } from "@tanstack/react-start";

type OwnedTranslationInput = {
  text: string;
  source: "auto" | "en" | "ru";
  target: "en" | "ru";
};

export const translateWithOwnedEngine = createServerFn({ method: "POST" })
  .validator((data: OwnedTranslationInput) => {
    if (typeof data.text !== "string" || !data.text.trim() || data.text.length > 450) {
      throw new Error("Фрагмент для собственного сервера пустой или слишком длинный.");
    }
    if (!["auto", "en", "ru"].includes(data.source) || !["en", "ru"].includes(data.target)) {
      throw new Error("Собственный Argos-сервер пока обслуживает только английский и русский языки.");
    }
    return data;
  })
  .handler(async ({ data }) => {
    const response = await fetch("https://libretranslate-engine-lina.onrender.com/translate", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({
        q: data.text,
        source: data.source,
        target: data.target,
        format: "text",
      }),
      signal: AbortSignal.timeout(45_000),
    });
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error("Собственный сервер вернул ответ не в формате JSON.");
    }
    if (!response.ok) {
      const message = payload && typeof payload === "object" && "error" in payload
        ? String((payload as { error: unknown }).error)
        : `Собственный сервер ответил кодом ${response.status}.`;
      throw new Error(message);
    }
    const translated = payload && typeof payload === "object" && "translatedText" in payload
      ? String((payload as { translatedText: unknown }).translatedText ?? "")
      : "";
    if (!translated.trim()) throw new Error("Собственный сервер не вернул перевод.");
    return translated.trim();
  });
