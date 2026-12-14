import assert from "node:assert/strict";
import { test } from "node:test";
import { applyRtf, harvestRtf } from "./file-rtf.ts";

test("RTF translation harvests visible runs and skips font and picture destinations", () => {
  const source = String.raw`{\rtf1\ansi\ansicpg1252\uc1{\fonttbl{\f0 Arial;}}Hello {\b world}!\par{\pict\pngblip 010203}Footer}`;
  const harvested = harvestRtf(new TextEncoder().encode(source));
  assert.deepEqual(harvested.phrases, ["Hello", "world", "Footer"]);
});

test("RTF replacement preserves groups, paragraph controls and encoded Unicode", () => {
  const source = String.raw`{\rtf1\ansi\ansicpg1252\uc1{\fonttbl{\f0 Arial;}}Hello {\b world}!\par{\pict\pngblip 010203}Footer}`;
  const harvested = harvestRtf(new TextEncoder().encode(source));
  const output = new TextDecoder("windows-1252").decode(applyRtf(harvested.parts, new Map([
    ["Hello", "Привет"],
    ["world", "мир"],
    ["Footer", "Подвал"],
  ])));
  assert.match(output, /\{\\fonttbl/);
  assert.match(output, /\{\\b /);
  assert.match(output, /\\par/);
  assert.match(output, /\{\\pict/);
  assert.match(output, /\\u-?\d+\?/);
});

test("RTF parser decodes Windows-1251 hex escapes", () => {
  const source = String.raw`{\rtf1\ansi\ansicpg1251\uc1 \'cf\'f0\'e8\'e2\'e5\'f2}`;
  assert.deepEqual(harvestRtf(new TextEncoder().encode(source)).phrases, ["Привет"]);
});

test("RTF parser reads Unicode control words and restores the uc fallback count", () => {
  const source = String.raw`{\rtf1\ansi\uc0 \u1055\u1088\u1080\u1074\u1077\u1090}`;
  const harvested = harvestRtf(new TextEncoder().encode(source));
  assert.deepEqual(harvested.phrases, ["Привет"]);
  const output = new TextDecoder("windows-1252").decode(applyRtf(harvested.parts, new Map([["Привет", "Здравствуйте"]])));
  assert.match(output, /\\uc1\\u/);
  assert.match(output, /\\uc0/);
});

test("RTF export preserves binary picture bytes exactly", () => {
  const prefix = new TextEncoder().encode(String.raw`{\rtf1\ansi{\pict\bin4 `);
  const binary = Uint8Array.of(0, 255, 17, 34);
  const suffix = new TextEncoder().encode("}Hello}");
  const source = new Uint8Array(prefix.length + binary.length + suffix.length);
  source.set(prefix, 0);
  source.set(binary, prefix.length);
  source.set(suffix, prefix.length + binary.length);
  const harvested = harvestRtf(source);
  assert.deepEqual(harvested.phrases, ["Hello"]);
  const output = applyRtf(harvested.parts, new Map([["Hello", "Привет"]]));
  const position = output.findIndex((byte, index) =>
    byte === 0 && output[index + 1] === 255 && output[index + 2] === 17 && output[index + 3] === 34,
  );
  assert.notEqual(position, -1);
});

test("RTF parser decodes contiguous UTF-8 hex escapes", () => {
  const source = String.raw`{\\rtf1\\ansi\\ansicpg65001\\uc1 \\'d0\\'9f\\'d1\\'80\\'d0\\'b8\\'d0\\'b2\\'d0\\'b5\\'d1\\'82}`;
  assert.deepEqual(harvestRtf(new TextEncoder().encode(source)).phrases, ["Привет"]);
});
