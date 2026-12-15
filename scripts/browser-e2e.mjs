import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { PDFDocument, StandardFonts } from "pdf-lib";
import JSZip from "jszip";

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

    const sourceImageDataUrl = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 320;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not create PNG fixture");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#171512";
      context.font = "bold 92px Arial";
      context.fillText("HELLO MIRROR", 90, 190);
      return canvas.toDataURL("image/png");
    });
    const sourceImageBytes = Buffer.from(sourceImageDataUrl.split(",")[1], "base64");
    await fileInput.setInputFiles({
      name: "mirror-image.png",
      mimeType: "image/png",
      buffer: sourceImageBytes,
    });
    try {
      await page.waitForFunction(() => document.body.innerText.includes("Файл: mirror-image"), null, { timeout: 90_000 });
    } catch {
      const body = (await page.locator("body").innerText().catch(() => "")).slice(0, 2500);
      const alerts = await page.getByRole("alert").allInnerTexts().catch(() => []);
      throw new Error(`PNG OCR extraction did not finish. Body: ${body}. Alerts: ${alerts.join(" | ")}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}.`);
    }
    await page.locator("label.field").filter({ hasText: "С языка" }).locator("select").selectOption("en");
    await page.locator("label.field").filter({ hasText: "На язык" }).locator("select").selectOption("ru");
    await page.getByRole("button", { name: "Перевести", exact: true }).click();
    process.stdout.write("desktop: PNG OCR translation requested.\n");
    try {
      await page.waitForFunction(() => {
        const element = document.querySelector('section[aria-live="polite"] .whitespace-pre-wrap');
        const value = element?.textContent?.trim() || "";
        return value.length > 0 && value !== "После перевода здесь будет весь текст.";
      }, null, { timeout: 90_000 });
    } catch {
      const alerts = await page.getByRole("alert").allInnerTexts().catch(() => []);
      throw new Error(`PNG translation did not finish. Alerts: ${alerts.join(" | ")}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}.`);
    }
    const [imageDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Скачать PNG", exact: true }).click(),
    ]);
    assert.match(imageDownload.suggestedFilename(), /\.png$/i);
    const downloadedImagePath = await imageDownload.path();
    assert.ok(downloadedImagePath, "PNG download did not produce a file");
    const outputImageBytes = readFileSync(downloadedImagePath);
    const outputImageDataUrl = `data:image/png;base64,${outputImageBytes.toString("base64")}`;
    const outputImageSize = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    }, outputImageDataUrl);
    assert.deepEqual(outputImageSize, { width: 1600, height: 320 }, "PNG export changed the original image dimensions");
    assert.ok(outputImageBytes.byteLength > 1000, "PNG export is unexpectedly small");
    process.stdout.write(`desktop: PNG export verified (${imageDownload.suggestedFilename()}, ${outputImageSize.width}×${outputImageSize.height}).\n`);

    const imageDataUrl = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 180;
      canvas.height = 120;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not create PDF fixture image");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#dce8df";
      context.fillRect(12, 12, 156, 96);
      context.fillStyle = "#274b3a";
      context.font = "bold 20px Arial";
      context.fillText("MIRROR", 28, 66);
      return canvas.toDataURL("image/png");
    });
    const sourcePdf = await PDFDocument.create();
    const pdfFont = await sourcePdf.embedFont(StandardFonts.Helvetica);
    const embeddedImage = await sourcePdf.embedPng(Buffer.from(imageDataUrl.split(",")[1], "base64"));
    const pdfLines = [
      "Hello from the first PDF page. This sentence is long enough to avoid OCR.",
      "Hello from the second PDF page. This sentence is long enough to avoid OCR.",
    ];
    for (const line of pdfLines) {
      const pdfPage = sourcePdf.addPage([612, 792]);
      pdfPage.drawText(line, { x: 72, y: 690, size: 17, font: pdfFont });
      pdfPage.drawImage(embeddedImage, { x: 450, y: 640, width: 90, height: 60 });
    }
    const sourcePdfBytes = Buffer.from(await sourcePdf.save());
    await fileInput.setInputFiles({
      name: "mirror-two-page.pdf",
      mimeType: "application/pdf",
      buffer: sourcePdfBytes,
    });
    try {
      await page.waitForFunction(() => document.body.innerText.includes("Файл: Документ PDF") && document.body.innerText.includes("142"), null, { timeout: 20_000 });
    } catch {
      const body = (await page.locator("body").innerText().catch(() => "")).slice(0, 3000);
      const alerts = await page.getByRole("alert").allInnerTexts().catch(() => []);
      throw new Error(
        `PDF upload/extraction did not finish. Body: ${body}. Alerts: ${alerts.join(" | ")}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}. Failed requests: ${requestFailures.join(" | ")}.`,
      );
    }
    await page.locator("label.field").filter({ hasText: "С языка" }).locator("select").selectOption("en");
    await page.locator("label.field").filter({ hasText: "На язык" }).locator("select").selectOption("ru");
    await page.getByRole("button", { name: "Перевести", exact: true }).click();
    process.stdout.write("desktop: two-page PDF translation requested.\n");
    try {
      await page.waitForFunction(() => {
        const element = document.querySelector('section[aria-live="polite"] .whitespace-pre-wrap');
        const value = element?.textContent?.trim() || "";
        return value.includes("Hello from the first PDF page") === false &&
          value.includes("Hello from the second PDF page") === false &&
          value !== "" &&
          value !== "После перевода здесь будет весь текст.";
      }, null, { timeout: 90_000 });
    } catch {
      const alerts = await page.getByRole("alert").allInnerTexts().catch(() => []);
      throw new Error(`Two-page PDF translation did not finish. Alerts: ${alerts.join(" | ")}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}.`);
    }
    const pdfTranslation = await page.locator('section[aria-live="polite"] .whitespace-pre-wrap').innerText();
    assert.ok(pdfTranslation.length > 20, "PDF translation preview is empty");
    const [pdfDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Скачать PDF", exact: true }).click(),
    ]);
    assert.match(pdfDownload.suggestedFilename(), /\.pdf$/i);
    const downloadedPdfPath = await pdfDownload.path();
    assert.ok(downloadedPdfPath, "PDF download did not produce a file");
    const outputPdfBytes = readFileSync(downloadedPdfPath);
    const outputPdf = await PDFDocument.load(outputPdfBytes);
    assert.equal(outputPdf.getPageCount(), 2, "PDF export changed the original page count");
    const firstPageSize = outputPdf.getPage(0).getSize();
    assert.equal(Math.round(firstPageSize.width), 612);
    assert.equal(Math.round(firstPageSize.height), 792);
    assert.ok(outputPdfBytes.byteLength > 1000, "PDF export is unexpectedly small");
    process.stdout.write(`desktop: two-page PDF export verified (${pdfDownload.suggestedFilename()}, ${outputPdf.getPageCount()} pages).\n`);

    const scanPdf = await PDFDocument.create();
    const scanImage = await scanPdf.embedPng(Buffer.from(sourceImageDataUrl.split(",")[1], "base64"));
    for (let pageNumber = 1; pageNumber <= 7; pageNumber += 1) {
      const scanPage = scanPdf.addPage([612, 792]);
      scanPage.drawImage(scanImage, { x: 48, y: 520, width: 516, height: 103 });
    }
    const scanPdfBytes = Buffer.from(await scanPdf.save());
    await fileInput.setInputFiles({
      name: "mirror-seven-page-scan.pdf",
      mimeType: "application/pdf",
      buffer: scanPdfBytes,
    });
    try {
      await page.waitForFunction(() => {
        const labels = Array.from(document.querySelectorAll("dt"));
        const index = labels.findIndex((element) => element.textContent?.trim() === "Страницы");
        return index >= 0 && labels[index].nextElementSibling?.textContent?.trim() === "7";
      }, null, { timeout: 120_000 });
    } catch {
      const body = (await page.locator("body").innerText().catch(() => "")).slice(0, 3200);
      const alerts = await page.getByRole("alert").allInnerTexts().catch(() => []);
      throw new Error(`Seven-page scanned PDF extraction/OCR did not finish. Body: ${body}. Alerts: ${alerts.join(" | ")}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}.`);
    }
    await page.locator("label.field").filter({ hasText: "С языка" }).locator("select").selectOption("en");
    await page.locator("label.field").filter({ hasText: "На язык" }).locator("select").selectOption("ru");
    await page.getByRole("button", { name: "Перевести", exact: true }).click();
    process.stdout.write("desktop: seven-page scanned PDF OCR translation requested.\n");
    try {
      await page.waitForFunction(() => document.body.innerText.includes("OCR обработал сканированные страницы: 7"), null, { timeout: 120_000 });
    } catch {
      const body = (await page.locator("body").innerText().catch(() => "")).slice(0, 3200);
      const alerts = await page.getByRole("alert").allInnerTexts().catch(() => []);
      throw new Error(`Seven-page scanned PDF translation/OCR did not finish. Body: ${body}. Alerts: ${alerts.join(" | ")}. Console: ${consoleErrors.join(" | ")}. Page errors: ${pageErrors.join(" | ")}.`);
    }
    const [scanDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Скачать PDF", exact: true }).click(),
    ]);
    assert.match(scanDownload.suggestedFilename(), /\.pdf$/i);
    const scanOutputPath = await scanDownload.path();
    assert.ok(scanOutputPath, "Scanned PDF download did not produce a file");
    const scanOutputBytes = readFileSync(scanOutputPath);
    const translatedScan = await PDFDocument.load(scanOutputBytes);
    assert.equal(translatedScan.getPageCount(), 7, "Scanned PDF export truncated pages");
    const scanPageSize = translatedScan.getPage(6).getSize();
    assert.equal(Math.round(scanPageSize.width), 612);
    assert.equal(Math.round(scanPageSize.height), 792);
    process.stdout.write(`desktop: seven-page scanned PDF OCR/export verified (${scanDownload.suggestedFilename()}, ${translatedScan.getPageCount()} pages).\n`);

  }

  if (name === "mobile") {
    process.stdout.write("mobile: opening reader route.\n");
    await page.goto(new URL("/reader", baseUrl).href, { waitUntil: "domcontentloaded", timeout: 15_000 });
    process.stdout.write("mobile: reader route loaded.\n");
    assert.ok((await page.locator("body").innerText()).length > 0, "mobile: reader route rendered an empty page");
    await page.getByRole("button", { name: "Пример" }).click();
    await page.getByText("Лист на столе", { exact: true }).first().waitFor();

    // Exercise a real reader import and confirm the shelf survives a page reload.
    const readerFileInput = page.locator('input[type="file"]').first();
    const readerFixtureText =
      "Mirror reader upload persistence check.\nThis sentence must remain on the shelf after reloading.";
    await readerFileInput.setInputFiles({
      name: "mirror-reader-persistence.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(readerFixtureText, "utf8"),
    });
    await page.getByText("Mirror reader upload persistence check.", { exact: false }).waitFor({ timeout: 15_000 });
    const [originalReaderDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "На устройство", exact: true }).click(),
    ]);
    assert.equal(originalReaderDownload.suggestedFilename(), "mirror-reader-persistence.txt");
    const originalReaderPath = await originalReaderDownload.path();
    assert.ok(originalReaderPath, "Reader original-file download did not produce a file");
    assert.deepEqual(readFileSync(originalReaderPath), Buffer.from(readerFixtureText, "utf8"), "Reader must download the original uploaded bytes, not reconstructed TXT");
    process.stdout.write("mobile: reader downloads the byte-identical original file.\\n");
    await page.reload({ waitUntil: "domcontentloaded", timeout: 15_000 });
    await page.getByText("Mirror reader upload persistence check.", { exact: false }).waitFor({ timeout: 15_000 });
    const [persistedOriginalDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "На устройство", exact: true }).click(),
    ]);
    assert.equal(persistedOriginalDownload.suggestedFilename(), "mirror-reader-persistence.txt");
    const persistedOriginalPath = await persistedOriginalDownload.path();
    assert.ok(persistedOriginalPath, "Persisted original-file download did not produce a file");
    assert.deepEqual(readFileSync(persistedOriginalPath), Buffer.from(readerFixtureText, "utf8"), "Original bytes must survive a full page reload");
    process.stdout.write("mobile: original file bytes survive reload and download unchanged.\\n");

    // Import real structured ebook fixtures in the reader, not only plain text.
    const fb2Text = "Mirror FB2 reader fixture — сохранённый текст книги.";
    const fb2Xml = `<?xml version="1.0" encoding="UTF-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0">
  <description><title-info><book-title>Mirror FB2 Test</book-title></title-info></description>
  <body><section><title><p>Глава первая</p></title><p>${fb2Text}</p></section></body>
</FictionBook>`;
    await readerFileInput.setInputFiles({
      name: "mirror-reader-fixture.fb2",
      mimeType: "application/x-fictionbook+xml",
      buffer: Buffer.from(fb2Xml, "utf8"),
    });
    await page.getByText(fb2Text, { exact: false }).waitFor({ timeout: 15_000 });
    process.stdout.write("mobile: standalone FB2 reader import verified.\\n");

    const epubZip = new JSZip();
    epubZip.file("mimetype", "application/epub+zip", { compression: "STORE" });
    epubZip.file("META-INF/container.xml", `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`);
    epubZip.file("OEBPS/content.opf", `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">mirror-epub-fixture</dc:identifier><dc:title>Mirror EPUB Test</dc:title><dc:language>en</dc:language></metadata>
  <manifest><item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest>
  <spine><itemref idref="chapter"/></spine>
</package>`);
    const epubText = "Mirror EPUB reader fixture — глава успешно прочитана.";
    epubZip.file("OEBPS/chapter.xhtml", `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Chapter</title></head><body><h1>Test chapter</h1><p>${epubText}</p></body></html>`);
    const epubBytes = await epubZip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    await readerFileInput.setInputFiles({
      name: "mirror-reader-fixture.epub",
      mimeType: "application/epub+zip",
      buffer: epubBytes,
    });
    await page.getByText(epubText, { exact: false }).waitFor({ timeout: 30_000 });
    const [epubOriginalDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "На устройство", exact: true }).click(),
    ]);
    assert.equal(epubOriginalDownload.suggestedFilename(), "mirror-reader-fixture.epub");
    const epubOriginalPath = await epubOriginalDownload.path();
    assert.ok(epubOriginalPath, "EPUB original download did not produce a file");
    assert.deepEqual(readFileSync(epubOriginalPath), epubBytes, "EPUB reader download must preserve the complete original archive");
    process.stdout.write("mobile: EPUB archive is downloaded byte-for-byte unchanged.\\n");

    const docxZip = new JSZip();
    docxZip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);
    docxZip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);
    const docxText = "Mirror DOCX reader fixture — текст документа найден.";
    docxZip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${docxText}</w:t></w:r></w:p><w:sectPr/></w:body></w:document>`);
    const docxBytes = await docxZip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    await readerFileInput.setInputFiles({
      name: "mirror-reader-fixture.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: docxBytes,
    });
    await page.getByText(docxText, { exact: false }).waitFor({ timeout: 30_000 });
    process.stdout.write("mobile: DOCX reader import verified.\\n");

    const pptxZip = new JSZip();
    pptxZip.file("ppt/presentation.xml", '<?xml version="1.0"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>');
    const pptxText = "Mirror PowerPoint reader slide 904";
    pptxZip.file("ppt/slides/slide1.xml", `<?xml version="1.0"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>${pptxText}</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`);
    const pptxBytes = await pptxZip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    await readerFileInput.setInputFiles({
      name: "mirror-reader-fixture.pptx",
      mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      buffer: pptxBytes,
    });
    await page.getByText(pptxText, { exact: false }).waitFor({ timeout: 20_000 });
    process.stdout.write("mobile: PPTX slide text extraction verified.\\n");

    // Exercise additional document formats supported by the reader parser.
    const rtfText = "Mirror RTF reader fixture — текст форматированного документа.";
    const slash = String.fromCharCode(92);
    const rtfEncodedText = Array.from(rtfText, (character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code < 128) return character;
      if (code > 0xffff) {
        const point = code - 0x10000;
        const high = 0xd800 + (point >> 10);
        const low = 0xdc00 + (point & 0x3ff);
        return `${slash}u${high > 32767 ? high - 65536 : high}?${slash}u${low > 32767 ? low - 65536 : low}?`;
      }
      return `${slash}u${code > 32767 ? code - 65536 : code}?`;
    }).join("");
    const rtfSource = "{" + slash + "rtf1" + slash + "ansi" + slash + "deff0 {" + slash + "fonttbl {" + slash + "f0 Arial;}}" + slash + "f0" + slash + "fs24 " + rtfEncodedText + "}";
    await readerFileInput.setInputFiles({
      name: "mirror-reader-fixture.rtf",
      mimeType: "application/rtf",
      buffer: Buffer.from(rtfSource, "utf8"),
    });
    await page.getByText(rtfText, { exact: false }).waitFor({ timeout: 15_000 });
    process.stdout.write("mobile: RTF reader import verified.\\n");

    const htmlText = "Mirror HTML reader fixture — текст веб-страницы извлечён.";
    const htmlSource = `<!doctype html><html lang="ru"><head><title>Mirror HTML Test</title><style>.hidden{display:none}</style></head><body><h1>Проверка HTML</h1><p>${htmlText}</p><script>throw new Error("script must not be executed")</script></body></html>`;
    await readerFileInput.setInputFiles({
      name: "mirror-reader-fixture.html",
      mimeType: "text/html",
      buffer: Buffer.from(htmlSource, "utf8"),
    });
    await page.getByText(htmlText, { exact: false }).waitFor({ timeout: 15_000 });
    process.stdout.write("mobile: HTML reader import verified.\\n");

    const odtZip = new JSZip();
    odtZip.file("mimetype", "application/vnd.oasis.opendocument.text", { compression: "STORE" });
    const odtText = "Mirror ODT reader fixture — текст офисного документа найден.";
    odtZip.file("content.xml", `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">
  <office:body><office:text><text:h>Проверка ODT</text:h><text:p>${odtText}</text:p></office:text></office:body>
</office:document-content>`);
    const odtBytes = await odtZip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    await readerFileInput.setInputFiles({
      name: "mirror-reader-fixture.odt",
      mimeType: "application/vnd.oasis.opendocument.text",
      buffer: odtBytes,
    });
    await page.getByText(odtText, { exact: false }).waitFor({ timeout: 20_000 });
    process.stdout.write("mobile: ODT reader import verified.\\n");

    // Verify that a text-based PDF opens inside the reader and its text is searchable.
    const readerPdf = await PDFDocument.create();
    const readerPdfFont = await readerPdf.embedFont(StandardFonts.Helvetica);
    const readerPdfPage = readerPdf.addPage([612, 792]);
    const readerPdfText = "Mirror PDF reader fixture text extracted.";
    readerPdfPage.drawText(readerPdfText, { x: 60, y: 700, size: 18, font: readerPdfFont });
    const readerPdfBytes = Buffer.from(await readerPdf.save());
    await readerFileInput.setInputFiles({
      name: "mirror-reader-fixture.pdf",
      mimeType: "application/pdf",
      buffer: readerPdfBytes,
    });
    await page.getByText(readerPdfText, { exact: false }).waitFor({ timeout: 45_000 });
    process.stdout.write("mobile: PDF text extraction and reader import verified.\\n");
    await page.getByRole("button", { name: "Оригинал PDF", exact: true }).click();
    const originalPdfViewer = page.getByRole("region", { name: "Просмотр оригинального PDF" });
    await originalPdfViewer.waitFor({ state: "visible", timeout: 15_000 });
    await originalPdfViewer.getByText("1 / 1", { exact: true }).waitFor({ timeout: 15_000 });
    await originalPdfViewer.getByRole("textbox", { name: "Поиск по PDF" }).fill("fixture");
    await originalPdfViewer.getByRole("button", { name: "Найти", exact: true }).click();
    await originalPdfViewer.getByText("Найдено страниц: 1", { exact: true }).waitFor({ timeout: 15_000 });
    await originalPdfViewer.getByRole("button", { name: "Поворот", exact: true }).click();
    await originalPdfViewer.getByRole("button", { name: "А+", exact: true }).click();
    assert.equal(await originalPdfViewer.locator("canvas:visible").count(), 1, "PDF viewer should render one visible original page on mobile");
    const [readerPdfTextDownload] = await Promise.all([
      page.waitForEvent("download"),
      originalPdfViewer.getByRole("button", { name: "Текст TXT", exact: true }).click(),
    ]);
    assert.match(readerPdfTextDownload.suggestedFilename(), /\.txt$/i);
    await originalPdfViewer.getByRole("button", { name: "К тексту", exact: true }).click();
    await page.getByText(readerPdfText, { exact: false }).waitFor({ timeout: 15_000 });
    const [readerPdfOriginalDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "На устройство", exact: true }).click(),
    ]);
    assert.equal(readerPdfOriginalDownload.suggestedFilename(), "mirror-reader-fixture.pdf");
    const readerPdfOriginalPath = await readerPdfOriginalDownload.path();
    assert.ok(readerPdfOriginalPath, "Original PDF download did not produce a file");
    assert.deepEqual(readFileSync(readerPdfOriginalPath), readerPdfBytes, "Reader must preserve the original PDF bytes exactly");
    process.stdout.write("mobile: original PDF viewer renders, searches, rotates, zooms, exports text and preserves original bytes.\n");

    // Verify Excel workbook import through the reader's spreadsheet parser.
    const readerWorkbook = new JSZip();
    readerWorkbook.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>');
    readerWorkbook.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    readerWorkbook.file("xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Reading list" sheetId="1" r:id="rId1"/></sheets></workbook>');
    readerWorkbook.file("xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>');
    readerWorkbook.file("xl/sharedStrings.xml", '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="1" uniqueCount="1"><si><t>Mirror spreadsheet reader 731</t></si></sst>');
    readerWorkbook.file("xl/worksheets/sheet1.xml", '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row></sheetData></worksheet>');
    const readerWorkbookBytes = await readerWorkbook.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    await readerFileInput.setInputFiles({
      name: "mirror-reader-fixture.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: readerWorkbookBytes,
    });
    await page.getByText(/Mirror spreadsheet reader 731/i).waitFor({ timeout: 45_000 });
    process.stdout.write("mobile: XLSX spreadsheet reader import verified.\\n");

    // Verify OCR of an image uploaded directly to the reader.
    const readerImageDataUrl = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 360;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not create reader image fixture");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#111111";
      context.font = "bold 112px Arial";
      context.fillText("MIRROR BOOK OCR 482", 90, 230);
      return canvas.toDataURL("image/png");
    });
    await readerFileInput.setInputFiles({
      name: "mirror-reader-image.png",
      mimeType: "image/png",
      buffer: Buffer.from(readerImageDataUrl.split(",")[1], "base64"),
    });
    await page.getByText(/OCR\s*482/i).waitFor({ timeout: 120_000 });
    process.stdout.write("mobile: image OCR and reader import verified.\\n");

    await page.reload({ waitUntil: "domcontentloaded", timeout: 15_000 });
    await page.getByText(/OCR\s*482/i).waitFor({ timeout: 15_000 });
    process.stdout.write("mobile: PDF/image reader shelf persistence verified.\\n");

    // Verify that reader preferences and bookmarks survive a full reload too.
    await page.getByRole("button", { name: "Закладка", exact: true }).click();
    await page.getByRole("button", { name: "Закладка есть", exact: true }).waitFor();
    await page.getByRole("button", { name: "Камень", exact: true }).click();
    await page.reload({ waitUntil: "domcontentloaded", timeout: 15_000 });
    await page.getByText(/OCR\s*482/i).waitFor({ timeout: 15_000 });
    await page.getByRole("button", { name: "Закладка есть", exact: true }).waitFor({ timeout: 15_000 });
    const graphiteTheme = page.getByRole("button", { name: "Камень", exact: true });
    assert.match(await graphiteTheme.getAttribute("class") || "", /btn-primary/, "Reader theme preference did not survive reload");
    process.stdout.write("mobile: reader bookmark and theme preference persistence verified.\\n");

    const readerDimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    assert.ok(
      readerDimensions.scrollWidth <= readerDimensions.width + 1,
      `mobile: reader horizontal overflow (${readerDimensions.scrollWidth}px > ${readerDimensions.width}px)`,
    );
  }

  if (name === "desktop") {
    const routes = [
      { path: "/price", text: "Сумма только по файлу" },
      { path: "/cabinet", text: "Кабинет владельца" },
      { path: "/login", text: "Вход владельца" },
    ];
    for (const route of routes) {
      const routeResponse = await page.goto(new URL(route.path, baseUrl).href, {
        waitUntil: "domcontentloaded",
        timeout: 15_000,
      });
      assert.ok(
        routeResponse && routeResponse.status() < 400,
        `desktop: ${route.path} did not load successfully (HTTP ${routeResponse?.status() ?? "none"})`,
      );
      await page.getByText(route.text, { exact: false }).first().waitFor({ state: "visible", timeout: 15_000 });
      process.stdout.write(`desktop: ${route.path} route and expected content verified.\\n`);
    }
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