import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { secureStorage } from '@/lib/secureStorage';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * Standard Supabase client instance.
 * Configuration:
 * - Persistent session using secureStorage (AES-GCM sobre localStorage,
 *   chave nao-extraivel em IndexedDB — ver src/lib/secureStorage.ts).
 * - Automatic token refreshing.
 */
export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: secureStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});
