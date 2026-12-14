import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const baseUrl = process.env.SMOKE_BASE_URL || "http://127.0.0.1:8081";
let previewLogs = "";
let previewStarted = false;
let browser = null;

async function runPreviewCommand(action) {
  const child = spawn(process.execPath, ["scripts/preview.mjs", action], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk.toString(); });
  child.stderr.on("data", (chunk) => { output += chunk.toString(); });
  const code = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", resolve);
  });
  previewLogs += output;
  if (code !== 0) {
    try {
      previewLogs += readFileSync(".grok/preview.log", "utf8");
    } catch {
      // The helper may fail before it creates a log file.
    }
    throw new Error(`Preview helper (${action}) exited with code ${code}.\n${previewLogs}`);
  }
  return output;
}

async function startPreview() {
  mkdirSync(".grok", { recursive: true });
  writeFileSync(".grok/preview.log", "");
  const output = await runPreviewCommand("restart");
  previewStarted = true;
  process.stdout.write(output);
  const response = await fetch(baseUrl, {
    method: "HEAD",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`Production preview health check returned HTTP ${response.status}`);
  }
  process.stdout.write(`Production preview healthy at ${baseUrl} (HTTP ${response.status}).\n`);
}

async function stopPreview() {
  if (!previewStarted) return;
  try {
    const output = await runPreviewCommand("stop");
    process.stdout.write(output);
  } finally {
    previewStarted = false;
  }
}

async function inspectViewport(name, viewport) {
  let reverseFallbackStatus = "not-tested";
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(10_000);
  page.setDefaultNavigationTimeout(15_000);
  const pageErrors = [];
  const consoleErrors = [];
  const requestFailures = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("requestfailed", (request) => {
    requestFailures.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText || "failed"}`);
  });

  process.stdout.write(`${name}: opening home page.\n`);
  const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 15_000 });
  process.stdout.write(`${name}: home page response ${response?.status() ?? "none"}.\n`);
  assert.ok(response && response.status() < 400, `${name}: home page did not load successfully`);
  try {
    await page.locator("h1").first().waitFor({ state: "visible", timeout: 10_000 });
  } catch {
    const body = (await page.locator("body").innerText().catch(() => "")).slice(0, 1800);
    const html = (await page.locator("body").innerHTML().catch(() => "")).slice(0, 1800);
    throw new Error(
      `${name}: main heading missing. Title: ${await page.title().catch(() => "")}. Body: ${body}. HTML: ${html}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}. Failed requests: ${requestFailures.join(" | ")}`,
    );
  }
  const heading = await page.locator("h1").first().innerText();
  assert.match(
    heading,
    /Файл читается здесь и переводится целиком/i,
    `${name}: unexpected main heading: ${heading}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}. Failed requests: ${requestFailures.join(" | ")}`,
  );
  process.stdout.write(`${name}: main heading rendered.\n`);

  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  }));
  assert.ok(
    dimensions.scrollWidth <= dimensions.width + 1,
    `${name}: horizontal overflow (${dimensions.scrollWidth}px > ${dimensions.width}px)`,
  );

  if (name === "desktop") {
    try {
      await page.getByText("Загрузить файл", { exact: true }).waitFor({ state: "visible", timeout: 10_000 });
    } catch {
      const body = (await page.locator("body").innerText().catch(() => "")).slice(0, 1600);
      throw new Error(
        `Desktop uploader did not hydrate. Body: ${body}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}. Failed requests: ${requestFailures.join(" | ")}`,
      );
    }
    process.stdout.write("desktop: upload control hydrated.\n");
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: "mirror-smoke.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("A short browser upload test.\nSecond paragraph."),
    });
    process.stdout.write("desktop: test file supplied to upload input.\n");
    try {
      await page.getByText("Файл: mirror-smoke", { exact: true }).waitFor({ timeout: 10_000 });
    } catch {
      const body = (await page.locator("body").innerText().catch(() => "")).slice(0, 2400);
      const mainHtml = (await page.locator("main").innerHTML().catch(() => "")).slice(0, 2400);
      const alerts = await page.getByRole("alert").allInnerTexts().catch(() => []);
      const inputCount = await page.locator('input[type="file"]').count();
      const inputState = await page.locator('input[type="file"]').first().evaluate((element) => ({
        connected: element.isConnected,
        value: element.value,
        files: Array.from(element.files || []).map((file) => ({ name: file.name, type: file.type, size: file.size })),
      })).catch((error) => ({ error: error.message }));
      throw new Error(
        `Desktop upload did not finish. URL: ${page.url()}. Body: ${body}. Main HTML: ${mainHtml}. Alerts: ${alerts.join(" | ")}. File inputs: ${inputCount}; first input: ${JSON.stringify(inputState)}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}. Failed requests: ${requestFailures.join(" | ")}`,
      );
    }
    process.stdout.write("desktop: file extraction completed.\n");
    await page.locator("label.field").filter({ hasText: "С языка" }).locator("select").selectOption("en");
    await page.getByRole("button", { name: "Перевести", exact: true }).click();
    process.stdout.write("desktop: translation requested (English to Russian).\n");
    try {
      await page.waitForFunction(() => {
        const element = document.querySelector('section[aria-live="polite"] .whitespace-pre-wrap');
        const value = element?.textContent?.trim() || "";
        return value.length > 0 && value !== "После перевода здесь будет весь текст.";
      }, null, { timeout: 90_000 });
    } catch {
      const alerts = await page.getByRole("alert").allInnerTexts().catch(() => []);
      throw new Error(`Desktop translation did not finish. Alerts: ${alerts.join(" | ")}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}.`);
    }
    const translatedText = await page.locator('section[aria-live="polite"] .whitespace-pre-wrap').innerText();
    assert.notEqual(translatedText.trim(), "A short browser upload test.\nSecond paragraph.");
    process.stdout.write(`desktop: translation result rendered (${translatedText.length} chars).\n`);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Скачать TXT", exact: true }).click(),
    ]);
    assert.match(download.suggestedFilename(), /\.txt$/i);
    process.stdout.write(`desktop: TXT download verified (${download.suggestedFilename()}).\n`);

    const reverseSource = "Книга лежит на столе.";
    await fileInput.setInputFiles({
      name: "mirror-smoke-ru.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(reverseSource),
    });
    await page.getByText("Файл: mirror-smoke-ru", { exact: true }).waitFor();
    await page.getByText("После перевода здесь будет весь текст.", { exact: true }).waitFor();
    await page.locator("label.field").filter({ hasText: "С языка" }).locator("select").selectOption("ru");
    await page.locator("label.field").filter({ hasText: "На язык" }).locator("select").selectOption("en");
    await page.getByRole("button", { name: "Перевести", exact: true }).click();
    process.stdout.write("desktop: Russian-to-English translation requested via MyMemory fallback.\n");
    try {
      await page.waitForFunction((sourceText) => {
        const element = document.querySelector('section[aria-live="polite"] .whitespace-pre-wrap');
        const value = element?.textContent?.trim() || "";
        return value.length > 0 && value !== "После перевода здесь будет весь текст." && value !== sourceText;
      }, reverseSource, { timeout: 90_000 });
      const reverseTranslation = await page.locator('section[aria-live="polite"] .whitespace-pre-wrap').innerText();
      assert.notEqual(reverseTranslation.trim(), reverseSource);
      reverseFallbackStatus = "translated";
      process.stdout.write(`desktop: Russian-to-English fallback result rendered (${reverseTranslation.length} chars).\n`);
    } catch (error) {
      const alerts = await page.getByRole("alert").allInnerTexts().catch(() => []);
      if (alerts.some((message) => /Открытый канал перевода сейчас не отвечает|MyMemory ограничил частоту запросов|MyMemory исчерпал бесплатную квоту/i.test(message))) {
        reverseFallbackStatus = "rate-limited";
        process.stdout.write("WARNING: MyMemory returned its rate-limit/unavailable alert for RU→EN; the app handled it without a browser crash.\n");
      } else {
        throw new Error(`Russian-to-English fallback did not finish. Alerts: ${alerts.join(" | ")}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}. Cause: ${error?.message || error}`);
      }
    }
  }

  if (name === "mobile") {
    process.stdout.write("mobile: opening reader route.\n");
    await page.goto(new URL("/reader", baseUrl).href, { waitUntil: "domcontentloaded", timeout: 15_000 });
    process.stdout.write("mobile: reader route loaded.\n");
    assert.ok((await page.locator("body").innerText()).length > 0, "mobile: reader route rendered an empty page");
    await page.getByRole("button", { name: "Пример" }).click();
    await page.getByText("Лист на столе", { exact: true }).first().waitFor();
    const readerDimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    assert.ok(
      readerDimensions.scrollWidth <= readerDimensions.width + 1,
      `mobile: reader horizontal overflow (${readerDimensions.scrollWidth}px > ${readerDimensions.width}px)`,
    );
  }

  assert.deepEqual(pageErrors, [], `${name}: uncaught browser errors: ${pageErrors.join("; ")}`);
  await page.close();
  return { name, ...dimensions, pageErrors, consoleErrors, requestFailures, reverseFallbackStatus };
}

try {
  await startPreview();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const desktop = await inspectViewport("desktop", { width: 1280, height: 800 });
  process.stdout.write("Desktop smoke passed.\n");
  const mobile = await inspectViewport("mobile", { width: 390, height: 844 });
  process.stdout.write("Mobile reader smoke passed.\n");
  process.stdout.write(JSON.stringify({ ok: true, baseUrl, viewports: [desktop, mobile] }, null, 2) + "\n");
} catch (error) {
  process.stderr.write(`Browser smoke failed: ${error?.stack || error}\n`);
  try {
    previewLogs += readFileSync(".grok/preview.log", "utf8");
  } catch {
    // Preview helper may fail before it creates a log.
  }
  if (previewLogs) process.stderr.write(`Preview helper and server log:\n${previewLogs}\n`);
  process.exitCode = 1;
} finally {
  if (browser) await Promise.race([browser.close(), delay(5000)]);
  await stopPreview();
}
