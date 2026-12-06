// 로그인 후 돌아갈 경로. 앱 내부 경로(/로 시작)만 허용하고 외부 주소로의 이동은 막는다.
export function safeNext(value: string | null | undefined, fallback = "/"): string {
  if (!value || typeof value !== "string") return fallback;
  if (!value.startsWith("/")) return fallback;
  // //evil.com, /\evil.com 은 브라우저가 외부 주소로 해석한다
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // 제어 문자 차단
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}
