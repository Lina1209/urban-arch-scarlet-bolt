export type ServiceId = "translate" | "convert" | "edit";
export type Unit = "page" | "word" | "char";
export type Urgency = "normal" | "urgent" | "express";
export type OrderStatus = "Новая" | "В работе" | "Выполнена" | "Отменена";
export type ReaderTheme = "paper" | "sepia" | "graphite" | "night";
export type ReaderFont = "georgia" | "book" | "sans";
export type ReaderAlign = "justify" | "left";

export type ServiceRule = { rate: number; unit: Unit; min: number };

export type Region = {
  id: string;
  label: string;
  currency: string;
  symbol: string;
  services: Record<ServiceId, ServiceRule>;
  urgency: Record<Urgency, number>;
  extras: { ocr: number; layout: number; handwriting: number };
  langs: { code: string; k: number }[];
};

export type TariffBook = { freeFiles: number; regions: Region[] };

export type QuoteInput = {
  regionId: string;
  services: ServiceId[];
  urgency: Urgency;
  lang: string;
  chars: number;
  words: number;
  ocr: boolean;
  layout: boolean;
  handwriting: boolean;
};

export type QuoteLine = {
  service: ServiceId;
  units: number;
  unit: Unit;
  rate: number;
  sum: number;
};

export type Quote = {
  regionId: string;
  label: string;
  currency: string;
  symbol: string;
  lines: QuoteLine[];
  extras: number;
  total: number;
  empty: boolean;
};

export type Order = {
  id: string;
  createdAt: number;
  status: OrderStatus;
  name: string;
  contact: string;
  comment: string;
  input: QuoteInput;
  total: number;
  symbol: string;
  currency: string;
  lines: QuoteLine[];
  verified: boolean;
};

export type Job = {
  id: string;
  createdAt: number;
  fileName: string;
  srcLang: string;
  tgtLang: string;
  chars: number;
  sourcePreview: string;
  resultPreview: string;
  fromMemory: number;
};

export type Memo = { id: string; createdAt: number; title: string; body: string };
export type GlossaryEntry = { id: string; source: string; target: string; note: string };
export type MemoryPair = {
  id: string;
  srcLang: string;
  tgtLang: string;
  source: string;
  target: string;
  uses: number;
  updatedAt: number;
};
export type Book = { id: string; createdAt: number; title: string; text: string; origin: string; page: number };
export type Mark = { id: string; createdAt: number; bookId: string; page: number; quote: string; note: string };
export type Bookmark = { bookId: string; page: number };
export type ReaderPrefs = { theme: ReaderTheme; size: number; line: number; margin: number; font: ReaderFont; align: ReaderAlign; graphite: boolean };
export type Draft = { chars: number; words: number; name: string; physicalPages: number | null };

export type MirrorData = {
  updatedAt: number;
  freeUsed: number;
  tariff: TariffBook;
  orders: Order[];
  jobs: Job[];
  memos: Memo[];
  glossary: GlossaryEntry[];
  memory: MemoryPair[];
  books: Book[];
  marks: Mark[];
  bookmarks: Bookmark[];
  reader: ReaderPrefs;
  draft: Draft;
};

export const SERVICES: ServiceId[] = ["translate", "convert", "edit"];
export const STATUSES: OrderStatus[] = ["Новая", "В работе", "Выполнена", "Отменена"];

export const SERVICE_LABEL: Record<ServiceId, string> = {
  translate: "Перевод",
  convert: "Конвертация",
  edit: "Редактура",
};

export const UNIT_LABEL: Record<Unit, string> = {
  page: "стр. (1800)",
  word: "слово",
  char: "знак",
};

export const URGENCY_LABEL: Record<Urgency, string> = {
  normal: "Обычный",
  urgent: "Срочно",
  express: "Экспресс",
};

export const LANGS: { id: string; label: string }[] = [
  { id: "auto", label: "Определить" },
  { id: "ru", label: "Русский" },
  { id: "en", label: "English" },
  { id: "kk", label: "Қазақша" },
  { id: "uk", label: "Українська" },
  { id: "be", label: "Беларуская" },
  { id: "de", label: "Deutsch" },
  { id: "fr", label: "Français" },
  { id: "es", label: "Español" },
  { id: "it", label: "Italiano" },
  { id: "pt", label: "Português" },
  { id: "pl", label: "Polski" },
  { id: "nl", label: "Nederlands" },
  { id: "sv", label: "Svenska" },
  { id: "da", label: "Dansk" },
  { id: "fi", label: "Suomi" },
  { id: "cs", label: "Čeština" },
  { id: "sk", label: "Slovenčina" },
  { id: "ro", label: "Română" },
  { id: "hu", label: "Magyar" },
  { id: "bg", label: "Български" },
  { id: "el", label: "Ελληνικά" },
  { id: "tr", label: "Türkçe" },
  { id: "ar", label: "العربية" },
  { id: "he", label: "עברית" },
  { id: "fa", label: "فارسی" },
  { id: "hi", label: "हिन्दी" },
  { id: "zh-CN", label: "中文" },
  { id: "ja", label: "日本語" },
  { id: "ko", label: "한국어" },
  { id: "th", label: "ไทย" },
  { id: "vi", label: "Tiếng Việt" },
  { id: "id", label: "Bahasa Indonesia" },
  { id: "uz", label: "Oʻzbek" },
  { id: "ky", label: "Кыргызча" },
  { id: "az", label: "Azərbaycan" },
  { id: "hy", label: "Հայերեն" },
  { id: "ka", label: "ქართული" },
  { id: "lt", label: "Lietuvių" },
  { id: "lv", label: "Latviešu" },
  { id: "et", label: "Eesti" },
];

export const SAMPLE_TEXT = `На краю стола лежал раскрытый лист. Графит ещё не остыл: тонкая черта подчёркивала одно слово и обрывалась, будто автор ушёл налить воду и забыл вернуться.

Переводчик не торопил страницу. Сначала он считал знаки, потом сверял повтор — то самое «тихое окно», которое уже встречалось в первой главе. Память подсказала прежний вариант, и рука только поправила падеж.

За окном Семей держал сухой свет. Бумага была теплее экрана. На полях осталось место для короткой пометы: не комментарий к сюжету, а напоминание, как звучит фраза вслух.`;

function rule(rate: number, min: number): ServiceRule {
  return { rate, unit: "page", min };
}

export function defaultTariff(): TariffBook {
  return {
    freeFiles: 3,
    regions: [
      {
        id: "ru",
        label: "Россия",
        currency: "RUB",
        symbol: "₽",
        services: {
          translate: rule(450, 300),
          convert: rule(220, 300),
          edit: rule(280, 300),
        },
        urgency: { normal: 1, urgent: 1.4, express: 1.8 },
        extras: { ocr: 0, layout: 0, handwriting: 0 },
        langs: [],
      },
      {
        id: "kz",
        label: "Казахстан",
        currency: "KZT",
        symbol: "₸",
        services: {
          translate: rule(2400, 2000),
          convert: rule(700, 2000),
          edit: rule(1500, 2000),
        },
        urgency: { normal: 1, urgent: 1.4, express: 1.8 },
        extras: { ocr: 0, layout: 0, handwriting: 0 },
        langs: [],
      },
    ],
  };
}

export function freshData(): MirrorData {
  return {
    updatedAt: 0,
    freeUsed: 0,
    tariff: defaultTariff(),
    orders: [],
    jobs: [],
    memos: [],
    glossary: [],
    memory: [],
    books: [],
    marks: [],
    bookmarks: [],
    reader: { theme: "paper", size: 18, line: 1.65, margin: 1.4, font: "georgia", align: "justify", graphite: false },
    draft: { chars: 0, words: 0, name: "", physicalPages: null },
  };
}

export function uid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function countText(text: string) {
  const chars = text.length;
  const words = (text.trim().match(/\S+/g) || []).length;
  return { chars, words, pages: chars / 1800 };
}

export function money(amount: number, symbol: string) {
  return `${Math.round(amount).toLocaleString("ru-RU")} ${symbol}`.trim();
}

export function formatUnits(n: number, unit: Unit) {
  if (unit === "page") return n.toLocaleString("ru-RU", { maximumFractionDigits: 2, minimumFractionDigits: 0 });
  return Math.round(n).toLocaleString("ru-RU");
}

export function freeLeft(data: Pick<MirrorData, "tariff" | "freeUsed">) {
  return Math.max(0, Math.round(Number(data.tariff.freeFiles) || 0) - (Number(data.freeUsed) || 0));
}

function num(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function serviceRule(value: unknown, fallback: ServiceRule): ServiceRule {
  const v = (value ?? {}) as Partial<ServiceRule>;
  const unit: Unit = v.unit === "word" || v.unit === "char" || v.unit === "page" ? v.unit : fallback.unit;
  return { rate: num(v.rate, fallback.rate), unit, min: num(v.min, fallback.min) };
}

function normalizeRegion(value: unknown, index: number): Region {
  const fallback = defaultTariff().regions[index] ?? defaultTariff().regions[0];
  const v = (value ?? {}) as Partial<Region>;
  const services = (v.services ?? {}) as Partial<Record<ServiceId, ServiceRule>>;
  const urgency = (v.urgency ?? {}) as Partial<Record<Urgency, number>>;
  const extras = (v.extras ?? {}) as Partial<Region["extras"]>;
  return {
    id: String(v.id || fallback.id || uid()),
    label: String(v.label || "Регион"),
    currency: String(v.currency || fallback.currency),
    symbol: String(v.symbol || fallback.symbol),
    services: {
      translate: serviceRule(services.translate, fallback.services.translate),
      convert: serviceRule(services.convert, fallback.services.convert),
      edit: serviceRule(services.edit, fallback.services.edit),
    },
    urgency: {
      normal: num(urgency.normal, 1) || 1,
      urgent: num(urgency.urgent, 1.4) || 1,
      express: num(urgency.express, 1.8) || 1,
    },
    extras: {
      ocr: num(extras.ocr, 0),
      layout: num(extras.layout, 0),
      handwriting: num(extras.handwriting, 0),
    },
    langs: Array.isArray(v.langs)
      ? v.langs
          .filter((item) => item && String(item.code || "").trim())
          .slice(0, 40)
          .map((item) => ({ code: String(item.code).trim(), k: num(item.k, 1) || 1 }))
      : [],
  };
}

export function normalize(raw: unknown): MirrorData {
  const base = freshData();
  if (!raw || typeof raw !== "object") return base;
  const v = raw as Partial<MirrorData>;
  const tariffRaw = v.tariff;
  const regions = Array.isArray(tariffRaw?.regions) ? tariffRaw.regions.map(normalizeRegion) : base.tariff.regions;
  const theme = v.reader?.theme;
  return {
    updatedAt: num(v.updatedAt),
    freeUsed: Math.max(0, Math.round(num(v.freeUsed))),
    tariff: {
      freeFiles: Math.max(0, Math.round(num(tariffRaw?.freeFiles, base.tariff.freeFiles))),
      regions: regions.length ? regions : base.tariff.regions,
    },
    orders: Array.isArray(v.orders) ? v.orders.slice(0, 100) : [],
    jobs: Array.isArray(v.jobs) ? v.jobs.slice(0, 60) : [],
    memos: Array.isArray(v.memos) ? v.memos.slice(0, 100) : [],
    glossary: Array.isArray(v.glossary) ? v.glossary.slice(0, 200) : [],
    memory: Array.isArray(v.memory) ? v.memory.slice(0, 400) : [],
    books: Array.isArray(v.books)
      ? v.books.slice(0, 30).map((book) => ({
          ...book,
          text: String(book.text || "").slice(0, 400_000),
          page: Math.max(0, Math.round(num(book.page))),
        }))
      : [],
    marks: Array.isArray(v.marks) ? v.marks.slice(0, 300) : [],
    bookmarks: Array.isArray(v.bookmarks) ? v.bookmarks.slice(0, 200) : [],
    reader: {
      theme: theme === "sepia" || theme === "graphite" || theme === "night" || theme === "paper" ? theme : "paper",
      size: Math.min(28, Math.max(14, Math.round(num(v.reader?.size, 18)))),
      line: Math.min(2.1, Math.max(1.3, Number(v.reader?.line) || 1.65)),
      margin: Math.min(2.6, Math.max(0.6, Number(v.reader?.margin) || 1.4)),
      font: v.reader?.font === "book" || v.reader?.font === "sans" ? v.reader.font : "georgia",
      align: v.reader?.align === "left" ? "left" : "justify",
      graphite: Boolean(v.reader?.graphite),
    },
    draft: {
      chars: Math.max(0, Math.round(num(v.draft?.chars))),
      words: Math.max(0, Math.round(num(v.draft?.words))),
      name: String(v.draft?.name || ""),
      physicalPages: v.draft?.physicalPages == null ? null : Math.max(0, Math.round(num(v.draft.physicalPages))),
    },
  };
}

export function quote(book: TariffBook, input: QuoteInput): Quote {
  const region = book.regions.find((item) => item.id === input?.regionId) ?? book.regions[0];
  if (!region || !input) {
    return { regionId: "", label: "", currency: "", symbol: "", lines: [], extras: 0, total: 0, empty: true };
  }
  const langK = region.langs.find((item) => item.code === input.lang)?.k ?? 1;
  const urgencyK = num(region.urgency?.[input.urgency], 1) || 1;
  const lines: QuoteLine[] = [];
  const services = Array.isArray(input.services) ? input.services : [];
  for (const serviceId of services) {
    const serviceRule = region.services?.[serviceId];
    if (!serviceRule) continue;
    const units =
      serviceRule.unit === "word" ? num(input.words) : serviceRule.unit === "char" ? num(input.chars) : num(input.chars) / 1800;
    const raw = units * num(serviceRule.rate) * urgencyK * (num(langK, 1) || 1);
    lines.push({
      service: serviceId,
      units,
      unit: serviceRule.unit,
      rate: num(serviceRule.rate),
      sum: Math.max(num(serviceRule.min), Math.round(raw)),
    });
  }
  let extras = 0;
  if (input.ocr) extras += num(region.extras?.ocr);
  if (input.layout) extras += num(region.extras?.layout);
  if (input.handwriting) extras += num(region.extras?.handwriting);
  extras = Math.round(extras);
  const total = lines.reduce((sum, line) => sum + line.sum, 0) + extras;
  return {
    regionId: region.id,
    label: region.label,
    currency: region.currency,
    symbol: region.symbol,
    lines,
    extras,
    total,
    empty: lines.length === 0 && extras === 0,
  };
}

export function lockOrders(data: MirrorData): MirrorData {
  return {
    ...data,
    orders: data.orders.map((order) => {
      if (order.verified || !order.input) return order;
      const priced = quote(data.tariff, order.input);
      return {
        ...order,
        total: priced.total,
        symbol: priced.symbol,
        currency: priced.currency,
        lines: priced.lines,
        verified: true,
      };
    }),
  };
}

export function paginate(text: string, size = 880) {
  const paras = text
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (!paras.length) return ["Пустая страница."];
  const pages: string[] = [];
  let buf: string[] = [];
  let len = 0;
  const flush = () => {
    if (buf.length) pages.push(buf.join("\n\n"));
    buf = [];
    len = 0;
  };
  for (const para of paras) {
    if (para.length > size) {
      flush();
      for (let i = 0; i < para.length; i += size) pages.push(para.slice(i, i + size));
      continue;
    }
    if (len && len + para.length > size) flush();
    buf.push(para);
    len += para.length + 2;
  }
  flush();
  return pages.length ? pages : ["Пустая страница."];
}

export function blankRegion(): Region {
  return {
    id: uid(),
    label: "Новый регион",
    currency: "EUR",
    symbol: "€",
    services: {
      translate: { rate: 0, unit: "word", min: 0 },
      convert: { rate: 0, unit: "page", min: 0 },
      edit: { rate: 0, unit: "page", min: 0 },
    },
    urgency: { normal: 1, urgent: 1.5, express: 2 },
    extras: { ocr: 0, layout: 0, handwriting: 0 },
    langs: [],
  };
}
