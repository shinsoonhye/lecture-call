import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getSupabaseEnv } from "./env";

// 서버 컴포넌트·Route Handler용. 요청마다 새로 만든다(사용자 쿠키 기반, service_role 사용 안 함).
export async function createClient() {
  // cacheComponents 환경에서는 쿠키를 가진 채 미리 렌더링(prefetch)하는 경우가 있다.
  // 그때 supabase-js가 세션 만료를 Date.now()로 검사하면 "blocking-prerender-current-time" 오류가 난다.
  // 사용자별 데이터이므로 실제 요청이 올 때까지 기다린 뒤 실행한다.
  await connection();
  const { url, anonKey } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // 서버 컴포넌트에서는 쿠키를 쓸 수 없다. 세션 갱신은 proxy.ts가 맡으므로 무시한다.
        }
      },
    },
  });
}
