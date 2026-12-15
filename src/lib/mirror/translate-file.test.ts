import assert from "node:assert/strict";
import test from "node:test";

import { fileExtension, translatedName, unsupportedReason } from "./translate-file.ts";

test("recognizes supported document formats including compound FB2 ZIP", () => {
  assert.equal(fileExtension("novel.FB2.ZIP"), "fb2zip");
  assert.equal(fileExtension("book.epub"), "epub");
  assert.equal(fileExtension("report.DOCX"), "docx");
  assert.equal(fileExtension("scan.PDF"), "pdf");
});

test("translated filename keeps the source extension", () => {
  assert.equal(translatedName("Book.epub", "ru"), "Book.ru.epub");
  assert.equal(translatedName("Report.DOCX", "en"), "Report.en.DOCX");
  assert.equal(translatedName("Novel.fb2.zip", "ru"), "Novel.ru.fb2.zip");
});

test("translated filename sanitizes unsafe path characters", () => {
  assert.equal(translatedName("../My:Book.fb2.zip", "ru"), "..-My-Book.ru.fb2.zip");
});

test("legacy Office formats return an explicit conversion instruction", () => {
  assert.match(unsupportedReason("old.doc") ?? "", /DOCX, XLSX или PPTX/);
  assert.match(unsupportedReason("old.xls") ?? "", /DOCX, XLSX или PPTX/);
});

test("unknown formats are rejected instead of silently changing the extension", () => {
  assert.equal(fileExtension("animation.gif"), null);
  assert.match(unsupportedReason("animation.gif") ?? "", /формат не разбирается/i);
});
