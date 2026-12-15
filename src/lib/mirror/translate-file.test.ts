import assert from "node:assert/strict";
import test from "node:test";

import { fileExtension, translatedName, unsupportedReason } from "./translate-file.ts";

test("translated filename sanitizes unsafe source paths and language labels without changing the compound extension", () => {
  assert.equal(translatedName("../My:Book.fb2.zip", "ru/RU"), "..-My-Book.ruRU.fb2.zip");
  assert.equal(translatedName("folder\\report.docx", "en"), "folder-report.en.docx");
});

test("format routing matches the document types exposed by the translator", () => {
  for (const name of ["book.docx", "book.docm", "slides.pptx", "slides.pptm", "sheet.xlsx", "sheet.xlsm"]) {
    assert.ok(fileExtension(name), `${name} should be routed to same-format export`);
    assert.equal(unsupportedReason(name), null);
  }

  for (const name of ["old.doc", "old.xls", "old.ppt"]) {
    assert.equal(fileExtension(name), null);
    assert.match(unsupportedReason(name) ?? "", /Старый формат Office/);
  }
});
