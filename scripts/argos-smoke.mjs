import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const endpoint = "https://libretranslate-engine-lina.onrender.com/translate";
const pairs = [
  { source: "en", target: "ru", text: "The book is on the table." },
  { source: "ru", target: "en", text: "Книга лежит на столе." },
];

async function translate(pair) {
  let lastError = "no response";
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      process.stdout.write(`Argos ${pair.source}->${pair.target}: attempt ${attempt}/3.\n`);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify({ q: pair.text, source: pair.source, target: pair.target, format: "text" }),
        signal: AbortSignal.timeout(75_000),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = payload && typeof payload === "object" && "error" in payload ? payload.error : response.statusText;
        throw new Error(`HTTP ${response.status}: ${detail}`);
      }
      const translated = String(payload?.translatedText ?? "").trim();
      assert.ok(translated, `Argos returned an empty ${pair.source}->${pair.target} translation`);
      assert.notEqual(translated.toLowerCase(), pair.text.toLowerCase(), "Argos returned the source text unchanged");
      process.stdout.write(`Argos ${pair.source}->${pair.target}: OK — ${translated}\n`);
      return translated;
    } catch (error) {
      lastError = error?.message || String(error);
      if (attempt < 3) await delay(10_000);
    }
  }
  throw new Error(`Argos ${pair.source}->${pair.target} integration failed after 3 attempts: ${lastError}`);
}

for (const pair of pairs) await translate(pair);
process.stdout.write("Argos live integration passed for English↔Russian.\n");
