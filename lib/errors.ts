// DB 오류 → 사용자에게 보여 줄 한국어 메시지와 HTTP 상태 코드 (CLAUDE.md "DB 오류 코드 → 응답" 표)
// DB 원문은 응답에 넣지 않는다.
// 판단에는 code와 message만 쓴다. details에는 사용자가 입력한 행 전체("Failing row contains (...)")가
// 들어갈 수 있어, 거기서 글자를 찾으면 사용자가 입력한 문구 때문에 분류가 바뀐다. 같은 이유로 로그에도 남기지 않는다.

type DbError = { code?: string; message?: string; details?: string | null; hint?: string | null } | null | undefined;

export type KoreanError = { message: string; status: number };

export const REQUEST_NOT_FOUND: KoreanError = { message: "요청을 찾을 수 없습니다.", status: 404 };
export const TOPIC_NOT_FOUND: KoreanError = { message: "주제를 찾을 수 없습니다.", status: 404 };

// schema.sql의 guard_lecture_request 트리거가 raise exception 'XXX'로 내는 오류(code P0001)
const TRIGGER_ERRORS: Record<string, KoreanError> = {
  DATE_IN_PAST: { message: "희망 날짜는 오늘 이후로 선택해 주세요.", status: 400 },
  TOO_MANY_OPEN_REQUESTS: { message: "처리 중인 요청이 5건이라 더 요청할 수 없습니다.", status: 429 },
  REQUEST_LOCKED: { message: "강사가 검토를 시작한 요청은 수정·취소할 수 없습니다.", status: 409 },
  FORBIDDEN_CHANGE: { message: "권한이 없습니다.", status: 403 },
  BOOKED_DATE: { message: "이미 마감된 날짜입니다. 다른 날짜를 골라 주세요.", status: 409 },
};

// check 제약 이름 → 메시지. Postgres message는 'violates check constraint "이름"' 형식이다.
const CHECK_ERRORS: Record<string, KoreanError> = {
  location_required: { message: "오프라인·혼합 강의는 장소를 입력해 주세요.", status: 400 },
  confirmed_date_required: { message: "수락하려면 확정 날짜를 입력해 주세요.", status: 400 },
  alt_date_differs: { message: "대체 날짜는 희망 날짜와 다른 날로 선택해 주세요.", status: 400 },
};

export function toKoreanError(error: DbError): KoreanError {
  const code = error?.code ?? "";
  const message = error?.message ?? "";
  console.error("[db]", code, message);

  if (code === "P0001" && Object.hasOwn(TRIGGER_ERRORS, message)) return TRIGGER_ERRORS[message];
  if (code === "42501") return { message: "권한이 없습니다.", status: 403 };
  // 외래 키 위반: 요청서에서는 없는 주제 id를 보낸 경우뿐이다(requester_id는 서버가 채움)
  if (code === "23503") return { message: "강의 주제를 다시 선택해 주세요.", status: 400 };
  if (code === "23514") {
    const constraint = /violates check constraint "([^"]+)"/.exec(message)?.[1];
    if (constraint && Object.hasOwn(CHECK_ERRORS, constraint)) return CHECK_ERRORS[constraint];
    return { message: "입력값을 확인해 주세요.", status: 400 };
  }
  return { message: "잠시 후 다시 시도해 주세요.", status: 500 };
}
