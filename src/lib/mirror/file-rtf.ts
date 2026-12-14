import { phrase, shouldTranslate } from "./file-markup";

type RtfPart =
  | { kind: "raw"; raw: Uint8Array }
  | { kind: "text"; raw: Uint8Array; text: string; uc: number };

type GroupState = { skip: boolean; uc: number };
type Control = { name?: string; symbol?: string; parameter?: number; raw: Uint8Array; end: number };

const SKIP_DESTINATIONS = new Set([
  "fonttbl", "colortbl", "stylesheet", "info", "pict", "object", "objdata",
  "filetbl", "revtbl", "rsidtbl", "listtable", "listoverridetable",
  "generator", "xmlnstbl", "datastore", "themedata", "colorschememapping",
  "fldinst", "datafield", "shppict", "nonshppict", "listtext",
]);

const TEXT_SYMBOLS: Record<string, string> = {
  "~": "\u00a0",
  "_": "\u2011",
  "-": "\u00ad",
};

const TEXT_CONTROLS: Record<string, string> = {
  emdash: "\u2014",
  endash: "\u2013",
  bullet: "\u2022",
  lquote: "\u2018",
  rquote: "\u2019",
  ldblquote: "\u201c",
  rdblquote: "\u201d",
};

function ascii(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
}

function readControl(source: Uint8Array, start: number): Control {
  let cursor = start + 1;
  if (cursor >= source.length) return { raw: source.slice(start), end: source.length };
  const first = String.fromCharCode(source[cursor]);
  if (/[a-z]/i.test(first)) {
    const wordStart = cursor;
    while (cursor < source.length && /[a-z]/i.test(String.fromCharCode(source[cursor]))) cursor += 1;
    const name = ascii(source.slice(wordStart, cursor)).toLowerCase();
    const numberStart = cursor;
    if (source[cursor] === 45) cursor += 1;
    while (cursor < source.length && source[cursor] >= 48 && source[cursor] <= 57) cursor += 1;
    const parameterText = ascii(source.slice(numberStart, cursor));
    const parameter = cursor > numberStart && parameterText !== "-"
      ? Number.parseInt(parameterText, 10)
      : undefined;
    if (source[cursor] === 32) cursor += 1;
    return { name, parameter, raw: source.slice(start, cursor), end: cursor };
  }
  return {
    symbol: first,
    raw: source.slice(start, Math.min(source.length, start + 2)),
    end: Math.min(source.length, start + 2),
  };
}

function isSkippedGroup(source: Uint8Array, start: number) {
  let cursor = start + 1;
  while ([9, 10, 13, 32].includes(source[cursor] ?? -1)) cursor += 1;
  let starred = false;
  if (source[cursor] === 92 && source[cursor + 1] === 42) {
    starred = true;
    cursor += 2;
    while ([9, 10, 13, 32].includes(source[cursor] ?? -1)) cursor += 1;
  }
  if (source[cursor] !== 92) return false;
  const control = readControl(source, cursor);
  return starred || Boolean(control.name && SKIP_DESTINATIONS.has(control.name));
}

function skipFallback(source: Uint8Array, start: number, count: number) {
  let cursor = start;
  for (let skipped = 0; skipped < count && cursor < source.length; skipped += 1) {
    if (source[cursor] !== 92) {
      cursor += 1;
      continue;
    }
    if (source[cursor + 1] === 39) {
      cursor = Math.min(source.length, cursor + 4);
      continue;
    }
    cursor = readControl(source, cursor).end;
  }
  return cursor;
}

function decodeBytes(bytes: Uint8Array, codePage: number) {
  const label = codePage === 65001 ? "utf-8" : "windows-" + codePage;
  try {
    return new TextDecoder(label).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function parseRtf(source: Uint8Array): RtfPart[] {
  const parts: RtfPart[] = [];
  const groups: GroupState[] = [{ skip: false, uc: 1 }];
  let textRaw: number[] = [];
  let textValue = "";
  let textUc = 1;
  let codePage = Number(/\\ansicpg(\d+)/i.exec(ascii(source.slice(0, 512)))?.[1] ?? 1252);

  const flush = () => {
    if (textRaw.length) parts.push({ kind: "text", raw: Uint8Array.from(textRaw), text: textValue, uc: textUc });
    textRaw = [];
    textValue = "";
  };
  const appendRaw = (raw: Uint8Array) => {
    flush();
    if (raw.length) parts.push({ kind: "raw", raw });
  };
  const appendText = (raw: Uint8Array, value: string, uc: number) => {
    if (textRaw.length && textUc !== uc) flush();
    if (!textRaw.length) textUc = uc;
    textRaw.push(...raw);
    textValue += value;
  };

  for (let cursor = 0; cursor < source.length;) {
    const byte = source[cursor];
    const state = groups[groups.length - 1];

    if (byte === 123) {
      appendRaw(source.slice(cursor, cursor + 1));
      groups.push({ skip: state.skip || isSkippedGroup(source, cursor), uc: state.uc });
      cursor += 1;
      continue;
    }
    if (byte === 125) {
      appendRaw(source.slice(cursor, cursor + 1));
      if (groups.length > 1) groups.pop();
      cursor += 1;
      continue;
    }
    if (byte !== 92) {
      const start = cursor;
      while (cursor < source.length && ![92, 123, 125, 10, 13].includes(source[cursor])) cursor += 1;
      const raw = source.slice(start, cursor);
      if (state.skip) appendRaw(raw);
      else appendText(raw, decodeBytes(raw, codePage), state.uc);
      continue;
    }

    if (source[cursor + 1] === 39 && /^[\da-f]{2}$/i.test(ascii(source.slice(cursor + 2, cursor + 4)))) {
      const raw = source.slice(cursor, cursor + 4);
      if (state.skip) appendRaw(raw);
      else appendText(raw, decodeBytes(Uint8Array.of(Number.parseInt(ascii(source.slice(cursor + 2, cursor + 4)), 16)), codePage), state.uc);
      cursor += 4;
      continue;
    }

    const control = readControl(source, cursor);
    if (control.name === "bin" && control.parameter && control.parameter > 0) {
      appendRaw(control.raw);
      const binaryEnd = Math.min(source.length, control.end + control.parameter);
      appendRaw(source.slice(control.end, binaryEnd));
      cursor = binaryEnd;
      continue;
    }
    if (control.name === "uc") {
      appendRaw(control.raw);
      groups[groups.length - 1].uc = Math.max(0, control.parameter ?? 1);
      cursor = control.end;
      continue;
    }
    if (control.name === "ansicpg") {
      appendRaw(control.raw);
      codePage = control.parameter ?? codePage;
      cursor = control.end;
      continue;
    }
    if (control.name === "u" && control.parameter !== undefined) {
      const fallbackEnd = skipFallback(source, control.end, state.uc);
      const raw = source.slice(cursor, fallbackEnd);
      const codeUnit = control.parameter < 0 ? control.parameter + 65536 : control.parameter;
      if (state.skip) appendRaw(raw);
      else appendText(raw, String.fromCharCode(codeUnit), state.uc);
      cursor = fallbackEnd;
      continue;
    }
    if (control.symbol && TEXT_SYMBOLS[control.symbol]) {
      if (state.skip) appendRaw(control.raw);
      else appendText(control.raw, TEXT_SYMBOLS[control.symbol], state.uc);
      cursor = control.end;
      continue;
    }
    if (control.symbol && ["\\", "{", "}"].includes(control.symbol)) {
      if (state.skip) appendRaw(control.raw);
      else appendText(control.raw, control.symbol, state.uc);
      cursor = control.end;
      continue;
    }
    if (control.name && TEXT_CONTROLS[control.name]) {
      if (state.skip) appendRaw(control.raw);
      else appendText(control.raw, TEXT_CONTROLS[control.name], state.uc);
      cursor = control.end;
      continue;
    }

    appendRaw(control.raw);
    cursor = control.end;
  }
  flush();
  return parts;
}

export function harvestRtf(source: Uint8Array) {
  const parts = parseRtf(source);
  const phrases: string[] = [];
  for (const part of parts) {
    if (part.kind !== "text") continue;
    const key = phrase(part.text);
    if (shouldTranslate(key)) phrases.push(key);
  }
  return { parts, phrases };
}

function encodeRtfText(value: string, originalUc: number) {
  let output = "";
  let changedUc = false;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code === 92) output += "\\\\";
    else if (code === 123) output += "\\{";
    else if (code === 125) output += "\\}";
    else if (code === 9) output += "\\tab ";
    else if (code === 10) output += "\\line ";
    else if (code === 13) continue;
    else if (code >= 32 && code <= 126) output += value[index];
    else {
      if (!changedUc) {
        output += "\\uc1";
        changedUc = true;
      }
      const signed = code > 32767 ? code - 65536 : code;
      output += "\\u" + signed + "?";
    }
  }
  if (changedUc && originalUc !== 1) output += "\\uc" + originalUc;
  return new TextEncoder().encode(output);
}

export function applyRtf(parts: RtfPart[], dict: Map<string, string>) {
  const output: Uint8Array[] = [];
  for (const part of parts) {
    if (part.kind === "raw") {
      output.push(part.raw);
      continue;
    }
    const key = phrase(part.text);
    const translated = dict.get(key);
    if (!translated || translated === key) {
      output.push(part.raw);
      continue;
    }
    const leading = /^\s*/.exec(part.text)?.[0] ?? "";
    const trailing = /\s*$/.exec(part.text)?.[0] ?? "";
    output.push(encodeRtfText(leading + translated + trailing, part.uc));
  }
  const length = output.reduce((sum, chunk) => sum + chunk.length, 0);
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of output) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
