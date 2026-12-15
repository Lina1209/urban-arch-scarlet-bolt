import assert from "node:assert/strict";
import test from "node:test";

import { translatedName } from "./translate-file.ts";

test("translated filename sanitizes unsafe source paths and language labels without changing the compound extension", () => {
  assert.equal(translatedName("../My:Book.fb2.zip", "ru/RU"), "..-My-Book.ruRU.fb2.zip");
  assert.equal(translatedName("folder\\report.docx", "en"), "folder-report.en.docx");
});
