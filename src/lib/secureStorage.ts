/**
 * Transparent AES-GCM encryption wrapper over localStorage.
 *
 * Key lifecycle:
 *  - A random 256-bit AES-GCM key is generated once per browser and kept as
 *    a non-extractable CryptoKey in IndexedDB (never exported to a string),
 *    so it survives a closed tab/new tab and JS on the same origin can USE
 *    the key (encrypt/decrypt) but never READ its raw bytes.
 *  - Data in localStorage is encrypted with that key; without it the
 *    ciphertext is unreadable even with physical access to the storage file.
 *
 * This mitigates:
 *  - Shared-computer data exposure across sessions
 *  - Raw localStorage inspection from disk or devtools while logged out
 *
 * It does NOT protect against active XSS on the same origin: same-origin JS
 * can still call secureStorage.getItem/setItem as an encrypt/decrypt oracle.
 *
 * Key custody moved from sessionStorage (F-018, 8301bf21) to IndexedDB with
 * a non-extractable key (ver docs/pendencias/_indice.md e a PR que ligou
 * isto): a chave exportavel em sessionStorage nao sobrevivia a uma aba nova,
 * o que tornava o modulo inutilizavel para qualquer dado que precisasse
 * persistir. jsdom (ambiente de teste) nao tem IndexedDB — os testes usam a
 * devDependency `fake-indexeddb`.
 */

const DB_NAME = "psv2_secure_storage";
const DB_VERSION = 1;
const STORE_NAME = "keys";
const KEY_RECORD_ID = "aes-gcm-key";

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Falha ao abrir IndexedDB"));
  });
}

async function readKeyFromDb(db: IDBDatabase): Promise<CryptoKey | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(KEY_RECORD_ID);
    req.onsuccess = () => resolve((req.result as CryptoKey | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error("Falha ao ler a chave"));
  });
}

async function writeKeyToDb(db: IDBDatabase, key: CryptoKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(key, KEY_RECORD_ID);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Falha ao gravar a chave"));
  });
}

let cachedKeyPromise: Promise<CryptoKey> | null = null;

/**
 * Chave AES-GCM nao-extraivel, guardada no IndexedDB. Cacheada em memoria
 * por aba para nao reabrir o banco a cada leitura/escrita.
 */
async function getOrCreateKey(): Promise<CryptoKey> {
  if (cachedKeyPromise) return cachedKeyPromise;
  cachedKeyPromise = (async () => {
    const db = await openKeyDb();
    const existing = await readKeyFromDb(db);
    if (existing) return existing;
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    await writeKeyToDb(db, key);
    return key;
  })();
  return cachedKeyPromise;
}

async function encrypt(plaintext: string): Promise<string> {
  const key = await getOrCreateKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plaintext));
  const combined = new Uint8Array(iv.byteLength + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.byteLength);
  return btoa(String.fromCharCode(...combined));
}

async function decrypt(encoded: string): Promise<string> {
  const key = await getOrCreateKey();
  const combined = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  return new TextDecoder().decode(plaintext);
}

const ENCRYPTED_PREFIX = "enc2:";
/** Esquema antigo (chave em sessionStorage): so leitura, para nao perder dado gravado antes desta migracao. */
const LEGACY_SESSION_ENCRYPTED_PREFIX = "enc1:";

export const secureStorage = {
  async setItem(key: string, value: string): Promise<void> {
    // Sem fallback em texto claro: se a cifra falhar, quem chamou precisa
    // saber (o fallback anterior anulava o proposito do modulo para
    // qualquer credencial).
    const ciphertext = await encrypt(value);
    localStorage.setItem(key, ENCRYPTED_PREFIX + ciphertext);
  },

  async getItem(key: string): Promise<string | null> {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    if (raw.startsWith(ENCRYPTED_PREFIX)) {
      try {
        return await decrypt(raw.slice(ENCRYPTED_PREFIX.length));
      } catch {
        // Nao apaga: a falha pode ser o IndexedDB inacessivel nesta aba
        // (modo privado, quota), nao necessariamente dado corrompido.
        return null;
      }
    }
    if (raw.startsWith(LEGACY_SESSION_ENCRYPTED_PREFIX)) {
      // Esquema antigo (chave em sessionStorage, ja perdida entre abas) —
      // nao ha como decifrar; nao apaga, so nao decifra.
      return null;
    }
    return raw; // legacy plaintext
  },

  removeItem(key: string): void {
    localStorage.removeItem(key);
  },

  /** Synchronous read for callers that need sync access — returns raw value (may be ciphertext). */
  getRawItem(key: string): string | null {
    return localStorage.getItem(key);
  },
};
