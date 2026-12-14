import test from "node:test";
import assert from "node:assert/strict";
import { distributeTranslatedSegments, formatSpreadsheetSheets, needsPdfOcr, preferRecognizedText, preserveOuterWhitespace } from "./parse.ts";

test("PDF pages with substantial embedded text do not require OCR", () => {
  assert.equal(needsPdfOcr("A".repeat(41)), false);
});

test("short or empty PDF text layers are treated as scanned pages", () => {
  assert.equal(needsPdfOcr("A".repeat(40)), true);
  assert.equal(needsPdfOcr("   "), true);
});

test("forced OCR can be requested for mixed or damaged PDFs", () => {
  assert.equal(needsPdfOcr("A".repeat(500), true), true);
});

test("recognized text is preferred when OCR succeeds", () => {
  assert.equal(preferRecognizedText("embedded text", "recognized scan"), "recognized scan");
});

test("embedded text is retained when OCR returns an empty result", () => {
  assert.equal(preferRecognizedText("embedded text", "   "), "embedded text");
});


test("Excel extraction keeps worksheet names and row boundaries", () => {
  assert.equal(
    formatSpreadsheetSheets([
      { name: "Продажи", rows: [["Месяц", "Сумма"], ["Январь", 120], ["Февраль", 0]] },
      { name: "Итоги", rows: [["Всего", 120]] },
    ]),
    "Лист: Продажи\nМесяц\tСумма\nЯнварь\t120\nФевраль\t0\n\nЛист: Итоги\nВсего\t120",
  );
});

test("Excel extraction ignores empty rows and empty sheets", () => {
  assert.equal(
    formatSpreadsheetSheets([
      { name: "Пустой лист", rows: [[], ["", null]] },
      { name: "Данные", rows: [[" A ", "B "], ["", " "], ["C", "D"]] },
    ]),
    "Лист: Данные\nA\tB\nC\tD",
  );
});

test("structured export preserves whitespace surrounding translated paragraphs", () => {
  assert.equal(preserveOuterWhitespace("  original paragraph  ", " translated paragraph "), "  translated paragraph  ");
  assert.equal(preserveOuterWhitespace("\n\ttext", "new text"), "\n\tnew text");
});

test("translated words stay distributed across original inline formatting runs", () => {
  const segments = distributeTranslatedSegments(["Bold ", "normal", " italic"], "New bold ordinary italic text");
  assert.deepEqual(segments, ["New ", "bold ordinary", " italic text"]);
  assert.equal(segments.join(""), "New bold ordinary italic text");
});

test("inline formatting distribution keeps whitespace-only XML text nodes", () => {
  assert.deepEqual(distributeTranslatedSegments(["A", " ", "B"], "Новый текст"), ["Новый", " ", "текст"]);
});

test("translation keeps necessary spaces when original style runs touch", () => {
  const segments = distributeTranslatedSegments(["Alpha", "Beta"], "Привет мир");
  assert.deepEqual(segments, ["Привет ", "мир"]);
  assert.equal(segments.join(""), "Привет мир");
});
