import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { secureStorage } from '@/lib/secureStorage';
import { REQUEST_ID_HEADER, nextRequestId } from '@/lib/requestId';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * Carimba `x-request-id` em toda chamada do client (PostgREST, Auth, Storage e
 * `functions.invoke`), que e o ponto unico por onde o supabase-js faz rede.
 *
 * `global.headers` resolveria em uma linha, mas o valor seria fixo pelo tempo de
 * vida do client: todas as chamadas da aba chegariam na edge com o mesmo id e
 * nao daria para separar uma requisicao da outra. Por isso um fetch proprio, que
 * gera um id por chamada. Um `x-request-id` ja posto pelo caller e preservado.
 */
export const fetchComRequestId: typeof fetch = (input, init) => {
  const headers = new Headers(
    init?.headers ?? (input instanceof Request ? input.headers : undefined),
  );
  if (!headers.has(REQUEST_ID_HEADER)) {
    headers.set(REQUEST_ID_HEADER, nextRequestId());
  }
  return fetch(input, { ...init, headers });
};

/**
 * Standard Supabase client instance.
 * Configuration:
 * - Persistent session using secureStorage (AES-GCM sobre localStorage,
 *   chave nao-extraivel em IndexedDB — ver src/lib/secureStorage.ts).
 * - Automatic token refreshing.
 * - `x-request-id` por requisicao para correlacionar log do front com o da edge.
 */
export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: secureStorage,
    persistSession: true,
    autoRefreshToken: true,
  },
  global: {
    fetch: fetchComRequestId,
  }
});
