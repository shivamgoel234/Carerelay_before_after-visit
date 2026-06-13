import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/** Get the current session's Bearer token for backend API calls */
export async function getAuthToken(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

/** Refreshes the current Supabase session and returns the new Bearer token. */
export async function refreshAuthToken(): Promise<string | null> {
  const { data: { session }, error } = await supabase.auth.refreshSession();
  if (error) return null;
  return session?.access_token ?? null;
}
