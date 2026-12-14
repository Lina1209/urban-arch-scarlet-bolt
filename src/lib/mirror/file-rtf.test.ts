import assert from "node:assert/strict";
import { test } from "node:test";
import { applyRtf, decodeRtfBytes, harvestRtf } from "./file-rtf.ts";

test("RTF translation harvests visible runs and skips font and picture destinations", () => {
  const source = String.raw`{\rtf1\ansi\ansicpg1252\uc1{\fonttbl{\f0 Arial;}}Hello {\b world}!\par{\pict\pngblip 010203}Footer}`;
  const harvested = harvestRtf(source);
  assert.deepEqual(harvested.phrases, ["Hello", "world", "Footer"]);
});

test("RTF replacement preserves groups, paragraph controls and encoded Unicode", () => {
  const source = String.raw`{\rtf1\ansi\ansicpg1252\uc1{\fonttbl{\f0 Arial;}}Hello {\b world}!\par{\pict\pngblip 010203}Footer}`;
  const harvested = harvestRtf(source);
  const output = applyRtf(harvested.parts, new Map([
    ["Hello", "Привет"],
    ["world", "мир"],
    ["Footer", "Подвал"],
  ]));
  assert.match(output, /\{\\fonttbl/);
  assert.match(output, /\{\\b /);
  assert.match(output, /\\par/);
  assert.match(output, /\{\\pict/);
  assert.match(output, /\\u-?\d+\?/);
});

test("RTF decoder reads Windows-1251 hex escapes", () => {
  const source = String.raw`{\rtf1\ansi\ansicpg1251\uc1 \'cf\'f0\'e8\'e2\'e5\'f2}`;
  const decoded = decodeRtfBytes(new TextEncoder().encode(source));
  assert.deepEqual(harvestRtf(decoded).phrases, ["Привет"]);
});

test("RTF decoder reads Unicode control words and restores the uc fallback count", () => {
  const source = String.raw`{\rtf1\ansi\uc0 \u1055\u1088\u1080\u1074\u1077\u1090}`;
  const harvested = harvestRtf(source);
  assert.deepEqual(harvested.phrases, ["Привет"]);
  const output = applyRtf(harvested.parts, new Map([["Привет", "Здравствуйте"]]));
  assert.match(output, /\\uc1\\u/);
  assert.match(output, /\\uc0/);
});
