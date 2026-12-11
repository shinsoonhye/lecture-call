import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getRole } from "@/lib/auth";
import { toKoreanError, type KoreanError } from "@/lib/errors";

// API 응답 도우미: 실패는 항상 { error: "한국어 메시지" } (+ 칸별 오류 fields)
export function fail(error: KoreanError | string, status?: number, fields?: Record<string, string>) {
  const body = typeof error === "string" ? { error } : { error: error.message };
  return NextResponse.json(fields ? { ...body, fields } : body, {
    status: typeof error === "string" ? (status ?? 400) : error.status,
  });
}

export function dbFail(error: Parameters<typeof toKoreanError>[0]) {
  return fail(toKoreanError(error));
}

// JSON 본문만 받는다. Content-Type 확인은 다른 사이트의 <form enctype="text/plain"> 제출을 한 겹 더 막기 위함.
export async function readJson(req: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) return { ok: false };
  try {
    return { ok: true, body: await req.json() };
  } catch {
    return { ok: false };
  }
}

export const MSG = {
  LOGIN_REQUIRED: "로그인이 필요합니다.",
  ADMIN_ONLY: "강사만 사용할 수 있습니다.",
  BAD_JSON: "요청 내용을 읽을 수 없습니다. 다시 시도해 주세요.",
  TOPIC_INVALID: "강의 주제를 다시 선택해 주세요.",
  ALREADY_CANCELED: "이미 취소한 요청입니다.",
} as const;

type ServerClient = Awaited<ReturnType<typeof createClient>>;

// 강사 전용 API의 1~4단계(클라이언트 → 로그인 401 → 강사 아님 403).
// 실패하면 response를 그대로 돌려주면 된다. 실제 데이터 접근 권한은 RLS가 최종 판단한다.
export async function requireAdminApi(): Promise<
  { ok: true; supabase: ServerClient; user: User } | { ok: false; response: NextResponse }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, response: fail(MSG.LOGIN_REQUIRED, 401) };
  if ((await getRole(supabase, user.id)) !== "admin") return { ok: false, response: fail(MSG.ADMIN_ONLY, 403) };
  return { ok: true, supabase, user };
}
