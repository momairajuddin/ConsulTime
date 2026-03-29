import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

let _supabase: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (_supabase) return _supabase;
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return null;
  _supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return _supabase;
}

export const supabase = {
  from(table: string) {
    const client = getSupabase();
    if (!client) {
      return {
        insert: async () => ({ error: { message: "Supabase not configured" } }),
        select: async () => ({ data: null, error: { message: "Supabase not configured" } }),
        update: async () => ({ error: { message: "Supabase not configured" } }),
        delete: async () => ({ error: { message: "Supabase not configured" } }),
      };
    }
    return client.from(table);
  },
};
