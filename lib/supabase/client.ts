import { createBrowserClient } from '@supabase/ssr';
import { hasSupabaseEnv } from './env';

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('Supabase is not configured');
  }
  return createBrowserClient(url, key);
}

export function tryCreateClient() {
  if (!hasSupabaseEnv()) return null;
  try {
    return createClient();
  } catch {
    return null;
  }
}
