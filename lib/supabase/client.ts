import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";

// 브라우저용. 로그인·로그아웃에만 쓴다(데이터 변경은 반드시 /api를 거친다).
export function createClient() {
  const { url, anonKey } = getSupabaseEnv();
  return createBrowserClient(url, anonKey);
}
