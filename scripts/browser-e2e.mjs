import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseUrl = process.env.SMOKE_BASE_URL || "http://127.0.0.1:8081";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

async function inspectViewport(name, viewport) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(20_000);
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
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
    const upload = page.locator('input[type="file"]').first();
    await upload.setInputFiles({
      name: "mirror-smoke.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("A short browser upload test.\nSecond paragraph."),
    });
    await page.getByText("Файл: mirror-smoke.txt", { exact: true }).waitFor();
    await page.getByText(/Знаков|Символов|Счётчик/i).first().waitFor().catch(() => undefined);
  }

  if (name === "mobile") {
    await page.goto(new URL("/reader", baseUrl).href, { waitUntil: "domcontentloaded" });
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
  const desktop = await inspectViewport("desktop", { width: 1280, height: 800 });
  const mobile = await inspectViewport("mobile", { width: 390, height: 844 });
  process.stdout.write(JSON.stringify({ ok: true, baseUrl, viewports: [desktop, mobile] }, null, 2) + "\n");
} finally {
  await browser.close();
}
