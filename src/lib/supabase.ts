import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

let browserClient: SupabaseClient<Database> | null = null;

export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function createSupabaseServerClient(): SupabaseClient<Database> {
  const config = getSupabaseConfig();
  if (!config) {
    throw new Error(
      "Chưa cấu hình Supabase. Hãy sao chép .env.example thành .env.local, điền NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY, sau đó khởi động lại ứng dụng.",
    );
  }
  return createClient<Database>(config.url, config.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function createSupabaseBrowserClient(): SupabaseClient<Database> | null {
  const config = getSupabaseConfig();
  if (!config) return null;
  browserClient ??= createClient<Database>(config.url, config.anonKey);
  return browserClient;
}
