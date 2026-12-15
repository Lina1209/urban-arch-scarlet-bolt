const DB_NAME = "mirror-original-files";
const STORE_NAME = "files";
const DB_VERSION = 1;

type StoredOriginal = {
  id: string;
  blob: Blob;
  name: string;
  type: string;
  lastModified: number;
};

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("Локальное хранилище файлов недоступно в этом браузере."));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Не удалось открыть хранилище файлов."));
    request.onblocked = () => reject(new Error("Хранилище файлов занято другой вкладкой. Закройте лишние вкладки и повторите."));
  });
}

export async function saveOriginalFile(id: string, file: File): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({
        id,
        blob: file,
        name: file.name,
        type: file.type,
        lastModified: file.lastModified,
      } satisfies StoredOriginal);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Не удалось сохранить исходный файл."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Сохранение исходного файла прервано."));
    });
  } finally {
    database.close();
  }
}

export async function getOriginalFile(id: string): Promise<File | null> {
  const database = await openDatabase();
  try {
    const record = await new Promise<StoredOriginal | undefined>((resolve, reject) => {
      const request = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve(request.result as StoredOriginal | undefined);
      request.onerror = () => reject(request.error ?? new Error("Не удалось прочитать исходный файл."));
    });
    if (!record) return null;
    return new File([record.blob], record.name, {
      type: record.type,
      lastModified: record.lastModified,
    });
  } finally {
    database.close();
  }
}

export async function removeOriginalFile(id: string): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(id);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Не удалось удалить исходный файл."));
    });
  } finally {
    database.close();
  }
}
