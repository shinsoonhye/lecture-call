import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

// 요청마다 Supabase 세션을 확인·갱신해 쿠키를 최신으로 유지한다.
// 접근 권한 판단(리다이렉트)은 여기서 하지 않고 페이지·API·RLS가 맡는다.
export async function proxy(request: NextRequest) {
  const { url, anonKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // getUser()가 만료된 토큰을 갱신하면 위 setAll이 응답 쿠키에 반영한다.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // 쿠키의 토큰이 깨졌거나 서명 키가 바뀌어 Supabase가 거부(401/403)하면, 그 토큰 때문에
  // 공개 조회(주제 목록 등)까지 PGRST301로 실패한다.
  // 만료된 토큰도 403일 수 있으므로 먼저 갱신을 한 번 시도하고, 갱신마저 인증 오류로 실패할 때만
  // 이 브라우저의 세션 쿠키를 지워 비로그인으로 되돌린다. 네트워크 오류일 때는 지우지 않는다.
  if (!user && error && (error.status === 401 || error.status === 403)) {
    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError && !isAuthRetryableFetchError(refreshError)) {
      await supabase.auth.signOut({ scope: "local" });
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
