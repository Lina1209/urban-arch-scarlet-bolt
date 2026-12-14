import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const baseUrl = process.env.SMOKE_BASE_URL || "http://127.0.0.1:8081";
let preview = null;
let previewLogs = "";
let browser = null;

async function startPreview() {
  preview = spawn("npm", ["run", "preview"], { stdio: ["ignore", "pipe", "pipe"] });
  preview.stdout.on("data", (chunk) => { previewLogs += chunk.toString(); });
  preview.stderr.on("data", (chunk) => { previewLogs += chunk.toString(); });

  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (preview.exitCode !== null) {
      throw new Error(`Production preview exited early (code ${preview.exitCode}).\n${previewLogs}`);
    }
    try {
      const response = await fetch(baseUrl, { signal: AbortSignal.timeout(1500) });
      if (response.ok) {
        await delay(300);
        const confirmation = await fetch(baseUrl, { signal: AbortSignal.timeout(1500) });
        if (confirmation.ok) return;
      }
    } catch {
      // The preview server may need another moment to bind its port.
    }
    await delay(1000);
  }
  throw new Error(`Production preview did not become ready.\n${previewLogs}`);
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
  page.setDefaultTimeout(20_000);
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 20_000 });
  assert.ok(response && response.status() < 400, `${name}: home page did not load successfully`);
  await page.getByRole("heading", { name: /Файл читается здесь и переводится целиком/i }).waitFor();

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
    await page.locator('input[type="file"]').first().setInputFiles({
      name: "mirror-smoke.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("A short browser upload test.\nSecond paragraph."),
    });
    await page.getByText("Файл: mirror-smoke.txt", { exact: true }).waitFor();
  }

  if (name === "mobile") {
    await page.goto(new URL("/reader", baseUrl).href, { waitUntil: "domcontentloaded", timeout: 20_000 });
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
  return { name, ...dimensions, pageErrors: pageErrors.length };
}

try {
  await startPreview();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const desktop = await inspectViewport("desktop", { width: 1280, height: 800 });
  const mobile = await inspectViewport("mobile", { width: 390, height: 844 });
  process.stdout.write(JSON.stringify({ ok: true, baseUrl, viewports: [desktop, mobile] }, null, 2) + "\n");
} catch (error) {
  process.stderr.write(`Browser smoke failed: ${error?.stack || error}\n`);
  if (previewLogs) process.stderr.write(`Preview server log:\n${previewLogs}\n`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await stopPreview();
}
