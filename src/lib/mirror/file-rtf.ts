import { phrase, shouldTranslate } from "./file-markup";

type RtfPart =
  | { kind: "raw"; raw: string }
  | { kind: "text"; raw: string; text: string; uc: number };

type GroupState = { skip: boolean; uc: number };
type Control = { name?: string; symbol?: string; parameter?: number; raw: string; end: number };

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

const SEPARATOR_CONTROLS = new Set([
  "par", "line", "tab", "cell", "row", "nestcell", "nestrow",
  "page", "sect", "column", "chftn",
]);

function readControl(source: string, start: number): Control {
  let cursor = start + 1;
  if (cursor >= source.length) return { raw: source.slice(start), end: source.length };
  const first = source[cursor];
  if (/[a-z]/i.test(first)) {
    const wordStart = cursor;
    while (cursor < source.length && /[a-z]/i.test(source[cursor])) cursor += 1;
    const name = source.slice(wordStart, cursor).toLowerCase();
    const numberStart = cursor;
    if (source[cursor] === "-") cursor += 1;
    while (cursor < source.length && /\d/.test(source[cursor])) cursor += 1;
    const parameter = cursor > numberStart && source.slice(numberStart, cursor) !== "-"
      ? Number.parseInt(source.slice(numberStart, cursor), 10)
      : undefined;
    if (source[cursor] === " ") cursor += 1;
    return { name, parameter, raw: source.slice(start, cursor), end: cursor };
  }
  return { symbol: first, raw: source.slice(start, start + 2), end: Math.min(source.length, start + 2) };
}

function isSkippedGroup(source: string, start: number) {
  let cursor = start + 1;
  while (/\s/.test(source[cursor] ?? "")) cursor += 1;
  let starred = false;
  if (source.slice(cursor, cursor + 2) === "\\*") {
    starred = true;
    cursor += 2;
    while (/\s/.test(source[cursor] ?? "")) cursor += 1;
  }
  if (source[cursor] !== "\\") return false;
  const control = readControl(source, cursor);
  return starred || Boolean(control.name && SKIP_DESTINATIONS.has(control.name));
}

function skipFallback(source: string, start: number, count: number) {
  let cursor = start;
  for (let skipped = 0; skipped < count && cursor < source.length; skipped += 1) {
    if (source[cursor] !== "\\") {
      cursor += 1;
      continue;
    }
    if (source[cursor + 1] === "'" && /^[\da-f]{2}$/i.test(source.slice(cursor + 2, cursor + 4))) {
      cursor += 4;
      continue;
    }
    cursor = readControl(source, cursor).end;
  }
  return cursor;
}

function decodeHexByte(hex: string, codePage: number) {
  const label = codePage === 65001 ? "utf-8" : "windows-" + codePage;
  try {
    return new TextDecoder(label).decode(Uint8Array.of(Number.parseInt(hex, 16)));
  } catch {
    return new TextDecoder("windows-1252").decode(Uint8Array.of(Number.parseInt(hex, 16)));
  }
}

function parseRtf(source: string): RtfPart[] {
  const parts: RtfPart[] = [];
  const groups: GroupState[] = [{ skip: false, uc: 1 }];
  let textRaw = "";
  let textValue = "";
  let textUc = 1;
  let codePage = Number(/\\ansicpg(\d+)/i.exec(source.slice(0, 512))?.[1] ?? 1252);

  const flush = () => {
    if (textRaw) parts.push({ kind: "text", raw: textRaw, text: textValue, uc: textUc });
    textRaw = "";
    textValue = "";
  };
  const appendRaw = (raw: string) => {
    flush();
    parts.push({ kind: "raw", raw });
  };
  const appendText = (raw: string, value: string, uc: number) => {
    if (textRaw && textUc !== uc) flush();
    if (!textRaw) textUc = uc;
    textRaw += raw;
    textValue += value;
  };

  for (let cursor = 0; cursor < source.length;) {
    const char = source[cursor];
    const state = groups[groups.length - 1];

    if (char === "{") {
      appendRaw(char);
      groups.push({ skip: state.skip || isSkippedGroup(source, cursor), uc: state.uc });
      cursor += 1;
      continue;
    }
    if (char === "}") {
      appendRaw(char);
      if (groups.length > 1) groups.pop();
      cursor += 1;
      continue;
    }
    if (char !== "\\") {
      if (state.skip || char === "\r" || char === "\n") appendRaw(char);
      else appendText(char, char, state.uc);
      cursor += 1;
      continue;
    }

    if (source[cursor + 1] === "'" && /^[\da-f]{2}$/i.test(source.slice(cursor + 2, cursor + 4))) {
      const raw = source.slice(cursor, cursor + 4);
      if (state.skip) appendRaw(raw);
      else appendText(raw, decodeHexByte(source.slice(cursor + 2, cursor + 4), codePage), state.uc);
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
      const fallbackCount = state.uc;
      const fallbackEnd = skipFallback(source, control.end, fallbackCount);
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

    if (control.name && SEPARATOR_CONTROLS.has(control.name)) appendRaw(control.raw);
    else appendRaw(control.raw);
    cursor = control.end;
  }
  flush();
  return parts;
}

export function decodeRtfBytes(bytes: Uint8Array) {
  const header = new TextDecoder("windows-1252").decode(bytes.slice(0, 512));
  const codePage = Number(/\\ansicpg(\d+)/i.exec(header)?.[1] ?? 1252);
  const label = codePage === 65001 ? "utf-8" : "windows-" + codePage;
  try {
    return new TextDecoder(label).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function harvestRtf(source: string) {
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
  return output;
}

export function applyRtf(parts: RtfPart[], dict: Map<string, string>) {
  return parts.map((part) => {
    if (part.kind === "raw") return part.raw;
    const key = phrase(part.text);
    const translated = dict.get(key);
    if (!translated || translated === key) return part.raw;
    const leading = /^\s*/.exec(part.text)?.[0] ?? "";
    const trailing = /\s*$/.exec(part.text)?.[0] ?? "";
    return encodeRtfText(leading + translated + trailing, part.uc);
  }).join("");
}
