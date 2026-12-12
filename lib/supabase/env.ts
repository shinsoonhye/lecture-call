// NEXT_PUBLIC_ 값은 빌드 때 그대로 문자열로 치환되므로 반드시 이 형태로 직접 읽는다.
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 환경변수가 없습니다. env.example을 참고해 .env.local을 채워 주세요.",
    );
  }
  return { url, anonKey };
}

// 카카오 버튼은 START.md 3단계 설정을 마친 뒤 이 값을 "true"로 했을 때만 보인다(빌드 때 정해짐).
export const KAKAO_ENABLED = process.env.NEXT_PUBLIC_KAKAO_ENABLED === "true";
