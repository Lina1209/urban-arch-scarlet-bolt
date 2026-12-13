type Entry = { value: string; bytes: number };

const BUDGET = 1_500_000;

const segments = new Map<string, Entry>();
let resident = 0;
let hits = 0;
let saved = 0;
let sourceHold = "";

function evict(need: number) {
  for (const [key, entry] of segments) {
    if (resident + need <= BUDGET) break;
    segments.delete(key);
    resident -= entry.bytes;
  }
}

export function memoRecall(key: string) {
  const entry = segments.get(key);
  if (!entry) return null;
  segments.delete(key);
  segments.set(key, entry);
  hits += 1;
  saved += entry.bytes;
  return entry.value;
}

export function memoRemember(key: string, value: string) {
  const compact = value.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");
  if (compact.length > BUDGET / 2) return compact;
  const prev = segments.get(key);
  if (prev) {
    segments.delete(key);
    resident -= prev.bytes;
  }
  evict(compact.length);
  segments.set(key, { value: compact, bytes: compact.length });
  resident += compact.length;
  return compact;
}

export function holdSource(text: string) {
  sourceHold = text;
}

export function readSource() {
  return sourceHold;
}

export function memoCompact() {
  let freed = sourceHold.length;
  sourceHold = "";
  for (const [key, entry] of segments) {
    if (entry.bytes > 20_000) {
      segments.delete(key);
      resident -= entry.bytes;
      freed += entry.bytes;
    }
  }
  return freed;
}

export function memoStats() {
  return { hits, saved, resident, entries: segments.size, held: sourceHold.length };
}
