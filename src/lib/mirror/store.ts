import { create } from "zustand";
import { pushState, pullState } from "./server";
import {
  blankRegion,
  defaultTariff,
  freshData,
  normalize,
  uid,
  type Book,
  type GlossaryEntry,
  type Job,
  type Mark,
  type Memo,
  type MemoryPair,
  type MirrorData,
  type Order,
  type OrderStatus,
  type ReaderPrefs,
  type Region,
  type TariffBook,
} from "./model";

const KEY = "mirror-info-v1";

type Store = MirrorData & {
  hydrated: boolean;
  syncError: string;
  remote: "local" | "saved" | "error";
  hydrate: () => void;
  replaceAll: (data: MirrorData) => void;
  setTariff: (tariff: TariffBook) => void;
  resetTariff: () => void;
  addRegion: () => void;
  setDraft: (draft: MirrorData["draft"]) => void;
  recordTranslation: (job: Job, srcLang: string, tgtLang: string, pairs: { source: string; target: string }[]) => void;
  addOrder: (order: Order) => void;
  setOrderStatus: (id: string, status: OrderStatus) => void;
  removeOrder: (id: string) => void;
  addMemo: (memo: Pick<Memo, "title" | "body">) => void;
  removeMemo: (id: string) => void;
  addGlossary: (entry: Pick<GlossaryEntry, "source" | "target" | "note">) => void;
  removeGlossary: (id: string) => void;
  removeMemory: (id: string) => void;
  addBook: (book: Pick<Book, "title" | "text" | "origin">) => string;
  removeBook: (id: string) => void;
  setBookPage: (id: string, page: number) => void;
  addMark: (mark: Pick<Mark, "bookId" | "page" | "quote" | "note">) => void;
  removeMark: (id: string) => void;
  toggleBookmark: (bookId: string, page: number) => void;
  setReader: (patch: Partial<ReaderPrefs>) => void;
  flush: () => Promise<void>;
};

let remoteOn = false;
let timer: number | null = null;
let pushing = false;
let queued = false;

function pick(state: Store): MirrorData {
  return {
    updatedAt: state.updatedAt,
    freeUsed: state.freeUsed,
    tariff: state.tariff,
    orders: state.orders,
    jobs: state.jobs,
    memos: state.memos,
    glossary: state.glossary,
    memory: state.memory,
    books: state.books,
    marks: state.marks,
    bookmarks: state.bookmarks,
    reader: state.reader,
    draft: state.draft,
  };
}

function saveLocal(data: MirrorData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* the cabinet still lives in memory for this visit */
  }
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshData();
    return normalize(JSON.parse(raw));
  } catch {
    return freshData();
  }
}

async function pushNow() {
  if (!remoteOn) return;
  if (pushing) {
    queued = true;
    return;
  }
  pushing = true;
  const snapshot = pick(useMirror.getState());
  try {
    const saved = await pushState({ data: { payload: JSON.stringify(snapshot), updatedAt: snapshot.updatedAt } });
    const current = useMirror.getState();
    if (saved && current.updatedAt === snapshot.updatedAt) {
      const next = normalize(JSON.parse(saved.payload));
      next.updatedAt = saved.updatedAt;
      saveLocal(next);
      useMirror.setState({ ...next, hydrated: true, remote: "saved", syncError: "" });
    } else {
      useMirror.setState({ remote: "saved", syncError: "" });
      queued = true;
    }
  } catch {
    useMirror.setState({
      remote: "error",
      syncError: "Не удалось сохранить кабинет в аккаунт. Записи остались в этом браузере.",
    });
  } finally {
    pushing = false;
    if (queued) {
      queued = false;
      void pushNow();
    }
  }
}

function schedule() {
  if (!remoteOn) return;
  if (timer) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = null;
    void pushNow();
  }, 700);
}

export function setRemote(on: boolean) {
  remoteOn = on;
}

export async function pullAndMerge() {
  remoteOn = true;
  const remote = await pullState();
  const local = pick(useMirror.getState());
  if (!remote) {
    await pushNow();
    return;
  }
  if (remote.updatedAt > local.updatedAt) {
    const next = normalize(JSON.parse(remote.payload));
    next.updatedAt = remote.updatedAt;
    useMirror.getState().replaceAll(next);
    useMirror.setState({ remote: "saved", syncError: "" });
    return;
  }
  await pushNow();
}

function commit(mutator: (data: MirrorData) => MirrorData) {
  const next = mutator(pick(useMirror.getState()));
  next.updatedAt = Date.now();
  saveLocal(next);
  useMirror.setState({ ...next, remote: remoteOn ? "local" : "local" });
  schedule();
}

export const useMirror = create<Store>((set, get) => ({
  ...freshData(),
  hydrated: false,
  syncError: "",
  remote: "local",
  hydrate: () => {
    if (get().hydrated) return;
    set({ ...loadLocal(), hydrated: true });
  },
  replaceAll: (data) => {
    const next = normalize(data);
    saveLocal(next);
    set({ ...next, hydrated: true });
  },
  setTariff: (tariff) => commit((data) => ({ ...data, tariff })),
  resetTariff: () => commit((data) => ({ ...data, tariff: defaultTariff() })),
  addRegion: () =>
    commit((data) => ({
      ...data,
      tariff: { ...data.tariff, regions: [...data.tariff.regions, blankRegion()] },
    })),
  setDraft: (draft) => commit((data) => ({ ...data, draft })),
  recordTranslation: (job, srcLang, tgtLang, pairs) =>
    commit((data) => {
      const memory = [...data.memory];
      for (const pair of pairs) {
        const key = pair.source.replace(/\s+/g, " ").trim();
        const index = memory.findIndex(
          (item) => item.srcLang === srcLang && item.tgtLang === tgtLang && item.source.replace(/\s+/g, " ").trim() === key,
        );
        if (index >= 0) {
          const prev = memory[index];
          memory[index] = { ...prev, target: pair.target, uses: prev.uses + 1, updatedAt: Date.now() };
        } else {
          memory.unshift({
            id: uid(),
            srcLang,
            tgtLang,
            source: pair.source,
            target: pair.target,
            uses: 1,
            updatedAt: Date.now(),
          } satisfies MemoryPair);
        }
      }
      return {
        ...data,
        freeUsed: data.freeUsed + 1,
        jobs: [job, ...data.jobs].slice(0, 60),
        memory: memory.slice(0, 400),
      };
    }),
  addOrder: (order) => commit((data) => ({ ...data, orders: [order, ...data.orders].slice(0, 100) })),
  setOrderStatus: (id, status) =>
    commit((data) => ({
      ...data,
      orders: data.orders.map((order) => (order.id === id ? { ...order, status } : order)),
    })),
  removeOrder: (id) => commit((data) => ({ ...data, orders: data.orders.filter((order) => order.id !== id) })),
  addMemo: (memo) =>
    commit((data) => ({
      ...data,
      memos: [{ id: uid(), createdAt: Date.now(), title: memo.title.trim(), body: memo.body.trim() }, ...data.memos].slice(0, 100),
    })),
  removeMemo: (id) => commit((data) => ({ ...data, memos: data.memos.filter((memo) => memo.id !== id) })),
  addGlossary: (entry) =>
    commit((data) => ({
      ...data,
      glossary: [
        { id: uid(), source: entry.source.trim(), target: entry.target.trim(), note: entry.note.trim() },
        ...data.glossary,
      ].slice(0, 200),
    })),
  removeGlossary: (id) => commit((data) => ({ ...data, glossary: data.glossary.filter((entry) => entry.id !== id) })),
  removeMemory: (id) => commit((data) => ({ ...data, memory: data.memory.filter((item) => item.id !== id) })),
  addBook: (book) => {
    const id = uid();
    commit((data) => ({
      ...data,
      books: [
        { id, createdAt: Date.now(), title: book.title.trim() || "Без названия", text: book.text, origin: book.origin, page: 0 },
        ...data.books,
      ].slice(0, 30),
    }));
    return id;
  },
  removeBook: (id) =>
    commit((data) => ({
      ...data,
      books: data.books.filter((book) => book.id !== id),
      marks: data.marks.filter((mark) => mark.bookId !== id),
      bookmarks: data.bookmarks.filter((mark) => mark.bookId !== id),
    })),
  setBookPage: (id, page) =>
    commit((data) => ({
      ...data,
      books: data.books.map((book) => (book.id === id ? { ...book, page } : book)),
    })),
  addMark: (mark) =>
    commit((data) => ({
      ...data,
      marks: [{ id: uid(), createdAt: Date.now(), ...mark }, ...data.marks].slice(0, 300),
    })),
  removeMark: (id) => commit((data) => ({ ...data, marks: data.marks.filter((mark) => mark.id !== id) })),
  toggleBookmark: (bookId, page) =>
    commit((data) => {
      const exists = data.bookmarks.some((item) => item.bookId === bookId && item.page === page);
      return {
        ...data,
        bookmarks: exists
          ? data.bookmarks.filter((item) => !(item.bookId === bookId && item.page === page))
          : [{ bookId, page }, ...data.bookmarks].slice(0, 200),
      };
    }),
  setReader: (patch) => commit((data) => ({ ...data, reader: { ...data.reader, ...patch } })),
  flush: async () => {
    if (timer) {
      window.clearTimeout(timer);
      timer = null;
    }
    await pushNow();
  },
}));

export function updateRegion(tariff: TariffBook, id: string, patch: (region: Region) => Region) {
  return { ...tariff, regions: tariff.regions.map((region) => (region.id === id ? patch(region) : region)) };
}
