import type { AuthError } from "@supabase/supabase-js";

// Supabase Auth 오류 → 사용자에게 보여 줄 한국어 문구. 원문은 콘솔에만 남긴다.
export function authErrorMessage(error: AuthError | null | undefined, fallback: string): string {
  if (!error) return fallback;
  console.error("[auth]", error.code, error.status, error.message);
  switch (error.code) {
    case "otp_expired":
      return "코드가 틀렸거나 만료되었습니다. 메일의 최신 코드를 확인하거나 다시 받아 주세요.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
    case "email_address_invalid":
    case "validation_failed":
      return "이메일 주소를 확인해 주세요.";
    case "invalid_credentials":
      return "이메일 또는 비밀번호가 올바르지 않습니다.";
    case "email_not_confirmed":
      return "이메일 인증이 끝나지 않은 계정입니다.";
    case "signup_disabled":
      return "현재 새 로그인을 받을 수 없습니다. 강사에게 문의해 주세요.";
  }
  if (error.status === 429) return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  return fallback;
}
