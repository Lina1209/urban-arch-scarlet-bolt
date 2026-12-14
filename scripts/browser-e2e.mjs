import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const baseUrl = process.env.SMOKE_BASE_URL || "http://127.0.0.1:8081";
let previewLogs = "";
let previewStarted = false;
let browser = null;

async function runPreviewCommand(action) {
  const child = spawn(process.execPath, ["scripts/preview.mjs", action], { stdio: ["ignore", "pipe", "pipe"] });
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
  const output = await runPreviewCommand("restart");
  previewStarted = true;
  process.stdout.write(output);
  const response = await fetch(baseUrl, { method: "HEAD", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Production preview health check returned HTTP ${response.status}`);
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
}mport assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const baseUrl = process.env.SMOKE_BASE_URL || "http://127.0.0.1:8081";
let previewLogs = "";
let previewStarted = false;
let browser = null;

async function runPreviewCommand(action) {
  const child = spawn(process.execPath, ["scripts/preview.mjs", action], { stdio: ["ignore", "pipe", "pipe"] });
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
  preview = spawn("npm", ["run", "preview"], { stdio: ["ignore", "pipe", "pipe"] });
  preview.stdout.on("data", (chunk) => { previewLogs += chunk.toString(); });
  preview.stderr.on("data", (chunk) => { previewLogs += chunk.toString(); });

  let lastResponse = "no HTTP response";
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (preview.exitCode !== null) {
      throw new Error(`Production preview exited early (code ${preview.exitCode}).\n${previewLogs}`);
    }
    try {
      const response = await fetch(baseUrl, { method: "HEAD", signal: AbortSignal.timeout(1500) });
      lastResponse = `HTTP ${response.status}`;
      if (response.ok) {
        process.stdout.write(`Production preview responded at ${baseUrl} (HTTP ${response.status}).\n`);
        return;
      }
    } catch (error) {
      lastResponse = error?.message || String(error);
    }
    await delay(500);
  }
  throw new Error(`Production preview did not become ready (${lastResponse}).\n${previewLogs}`);
}

async function stopPreview() {
  if (!preview || preview.exitCode !== null) return;
  const exited = new Promise((resolve) => preview.once("exit", resolve));
  preview.kill("SIGTERM");
  await Promise.race([exited, delay(5000)]);
  if (preview.exitCode === null) preview.kill("SIGKILL");
}

async function inspectViewport(name, viewport) {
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
  page.on("requestfailed", (request) => requestFailures.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText || "failed"}`));

  process.stdout.write(`${name}: opening home page.\n`);
  const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 15_000 });
  process.stdout.write(`${name}: home page response ${response?.status() ?? "none"}.\n`);
  assert.ok(response && response.status() < 400, `${name}: home page did not load successfully`);
  await page.getByRole("heading", { name: /Файл читается здесь и переводится целиком/i }).waitFor();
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
      throw new Error(`Desktop uploader did not hydrate. Body: ${body}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}. Failed requests: ${requestFailures.join(" | ")}`);
    }
    process.stdout.write("desktop: upload control hydrated.\n");
    const chooserPromise = page.waitForEvent("filechooser", { timeout: 10_000 });
    await page.getByText("Загрузить файл", { exact: true }).click();
    const chooser = await chooserPromise;
    await chooser.setFiles({
      name: "mirror-smoke.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("A short browser upload test.\nSecond paragraph."),
    });
    await page.getByText("Файл: mirror-smoke.txt", { exact: true }).waitFor();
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
  return { name, ...dimensions, pageErrors, consoleErrors, requestFailures };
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
  if (previewLogs) process.stderr.write(`Preview server log:\n${previewLogs}\n`);
  process.exitCode = 1;
} finally {
  if (browser) await Promise.race([browser.close(), delay(5000)]);
  await stopPreview();
}
