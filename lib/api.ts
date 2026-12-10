import { NextResponse } from "next/server";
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
  BAD_JSON: "요청 내용을 읽을 수 없습니다. 다시 시도해 주세요.",
  BOOKED: "이미 마감된 날짜입니다. 다른 날짜를 골라 주세요.",
  TOPIC_INVALID: "강의 주제를 다시 선택해 주세요.",
  ALREADY_CANCELED: "이미 취소한 요청입니다.",
} as const;
