// 입력 검증 함수 모음. 길이·형식 제한은 supabase/schema.sql의 check 조건과 같게 맞춘다.
// 순수 함수라 화면(1차, 안내용)과 API(2차)에서 같이 쓴다. 최종 판단은 DB(check·트리거·RLS)가 한다.

import { formatTime, isHHMM, isYMD } from "./dates";
import type { LectureFormat, RequestStatus } from "./labels";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE_RE = /^[0-9-]{9,15}$/;
const FORMATS: readonly LectureFormat[] = ["offline", "online", "hybrid"];
export const REQUEST_STATUSES: readonly RequestStatus[] = [
  "pending",
  "reviewing",
  "accepted",
  "rejected",
  "canceled",
  "completed",
];

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function isRequestStatus(value: unknown): value is RequestStatus {
  return typeof value === "string" && (REQUEST_STATUSES as readonly string[]).includes(value);
}

// Postgres char_length와 같게 코드 포인트 수로 센다(이모지 1자 = 1)
export function charLength(s: string): number {
  return [...s].length;
}

export type RequestInput = {
  topic_id: string | null;
  organization: string;
  contact_name: string;
  contact_phone: string | null;
  audience: string;
  headcount: number;
  format: LectureFormat;
  location: string;
  preferred_date: string;
  alt_date: string | null;
  duration_hours: number;
  budget: string;
  message: string;
};

export type RequestField = keyof RequestInput;
export type FieldErrors = Partial<Record<RequestField, string>>;

export type ValidationResult =
  | { ok: true; value: RequestInput }
  | { ok: false; error: string; fields: FieldErrors };

export const REQUESTER_FORBIDDEN_MESSAGE = "요청자는 상태·확정일·답변을 정할 수 없습니다.";

// 요청자가 보내면 안 되는 칸: admin_note, 확정 일정(날짜·시작·종료), pending·canceled가 아닌 status
export function hasRequesterForbiddenField(body: Record<string, unknown>): boolean {
  if (
    "admin_note" in body ||
    "confirmed_date" in body ||
    "confirmed_start" in body ||
    "confirmed_end" in body
  ) {
    return true;
  }
  if ("status" in body && body.status !== "pending" && body.status !== "canceled") return true;
  return false;
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function int(v: unknown): number | null {
  if (typeof v === "number") return Number.isInteger(v) ? v : null;
  if (typeof v === "string" && /^\s*-?\d+\s*$/.test(v)) return Number(v);
  return null;
}

/**
 * 강의 요청서 입력 검증. today는 한국 시간 기준 오늘(YYYY-MM-DD).
 * 허용한 칸만 골라 돌려준다(requester_id 등 모르는 칸은 버림).
 */
export function validateRequestInput(body: unknown, today: string): ValidationResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "요청 내용을 확인해 주세요.", fields: {} };
  }
  const b = body as Record<string, unknown>;
  if (hasRequesterForbiddenField(b)) {
    return { ok: false, error: REQUESTER_FORBIDDEN_MESSAGE, fields: {} };
  }

  const fields: FieldErrors = {};

  // 주제: uuid 또는 비움(기타·맞춤 주제)
  let topic_id: string | null = null;
  if (b.topic_id !== undefined && b.topic_id !== null && b.topic_id !== "") {
    if (isUuid(b.topic_id)) topic_id = b.topic_id;
    else fields.topic_id = "강의 주제를 다시 선택해 주세요.";
  }

  const organization = str(b.organization);
  if (charLength(organization) < 1) fields.organization = "기관·회사·모임 이름을 입력해 주세요.";
  else if (charLength(organization) > 100) fields.organization = "기관 이름은 100자 이하로 입력해 주세요.";

  const contact_name = str(b.contact_name);
  if (charLength(contact_name) < 1) fields.contact_name = "담당자 이름을 입력해 주세요.";
  else if (charLength(contact_name) > 30) fields.contact_name = "담당자 이름은 30자 이하로 입력해 주세요.";

  const phoneRaw = str(b.contact_phone);
  const contact_phone = phoneRaw === "" ? null : phoneRaw;
  if (contact_phone !== null && !PHONE_RE.test(contact_phone)) {
    fields.contact_phone = "연락처는 숫자와 -만 9~15자로 입력해 주세요. (예: 010-0000-0000)";
  }

  const audience = str(b.audience);
  if (charLength(audience) > 100) fields.audience = "대상은 100자 이하로 입력해 주세요.";

  const headcount = int(b.headcount);
  if (headcount === null || headcount < 1 || headcount > 1000) {
    fields.headcount = "인원은 1~1000명 사이의 숫자로 입력해 주세요.";
  }

  const format = (FORMATS as readonly unknown[]).includes(b.format) ? (b.format as LectureFormat) : null;
  if (!format) fields.format = "강의 방식을 선택해 주세요.";

  const location = str(b.location);
  if (charLength(location) > 200) fields.location = "장소는 200자 이하로 입력해 주세요.";
  else if (format && format !== "online" && charLength(location) === 0) {
    fields.location = "오프라인·혼합 강의는 장소를 입력해 주세요.";
  }

  const preferred_date = typeof b.preferred_date === "string" ? b.preferred_date : "";
  if (!isYMD(preferred_date)) fields.preferred_date = "달력에서 희망 날짜를 선택해 주세요.";
  else if (preferred_date < today) fields.preferred_date = "희망 날짜는 오늘 이후로 선택해 주세요.";

  let alt_date: string | null = null;
  if (b.alt_date !== undefined && b.alt_date !== null && b.alt_date !== "") {
    if (!isYMD(b.alt_date)) fields.alt_date = "대체 날짜를 다시 선택해 주세요.";
    else if (b.alt_date < today) fields.alt_date = "대체 날짜는 오늘 이후로 선택해 주세요.";
    else if (b.alt_date === preferred_date) fields.alt_date = "대체 날짜는 희망 날짜와 다른 날로 선택해 주세요.";
    else alt_date = b.alt_date;
  }

  const duration_hours = int(b.duration_hours);
  if (duration_hours === null || duration_hours < 1 || duration_hours > 40) {
    fields.duration_hours = "강의 시간은 1~40시간 사이의 숫자로 입력해 주세요.";
  }

  const budget = str(b.budget);
  if (charLength(budget) > 100) fields.budget = "예산은 100자 이하로 입력해 주세요.";

  const message = str(b.message);
  if (charLength(message) > 2000) fields.message = "요청 메시지는 2000자 이하로 입력해 주세요.";

  const firstError = Object.values(fields)[0];
  if (firstError) return { ok: false, error: firstError, fields };

  return {
    ok: true,
    value: {
      topic_id,
      organization,
      contact_name,
      contact_phone,
      audience,
      headcount: headcount!,
      format: format!,
      location,
      preferred_date,
      alt_date,
      duration_hours: duration_hours!,
      budget,
      message,
    },
  };
}

// =========================================================
// 강사: 요청 처리(상태·확정 일정·답변)
// =========================================================

export type AdminUpdateInput = {
  status: RequestStatus;
  confirmed_date: string | null;
  /** "HH:MM" */
  confirmed_start: string | null;
  confirmed_end: string | null;
  admin_note: string | null;
};

export type AdminUpdateField = keyof AdminUpdateInput;
export type AdminFieldErrors = Partial<Record<AdminUpdateField, string>>;

export type AdminUpdateResult =
  | { ok: true; value: AdminUpdateInput }
  | { ok: false; error: string; fields: AdminFieldErrors };

const ADMIN_FIELDS: readonly string[] = ["status", "confirmed_date", "confirmed_start", "confirmed_end", "admin_note"];
export const ADMIN_NOTE_MAX = 1000;

function emptyToNull(v: unknown): unknown {
  return v === undefined || v === null || v === "" ? null : v;
}

/**
 * 강사의 요청 처리 검증. today는 한국 시간 기준 오늘, current는 지금 DB의 요청.
 * - 수락: 확정일·시작·종료 필수, 시작 < 종료, 확정일을 바꾸면 오늘 이후만
 * - 완료: 지금 '수락'·'완료'인 요청만, 확정 일정은 지금 값 그대로(바꿀 수 없음)
 * - 그 밖의 상태: 확정 일정을 비운다
 * - '취소'는 요청자만 정한다. 이미 취소된 요청은 '취소' 그대로(답변만 바꿈)
 */
export function validateAdminUpdate(
  body: unknown,
  today: string,
  current: {
    status: RequestStatus;
    confirmed_date: string | null;
    confirmed_start: string | null;
    confirmed_end: string | null;
  },
): AdminUpdateResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "요청 내용을 확인해 주세요.", fields: {} };
  }
  const b = body as Record<string, unknown>;
  if (Object.keys(b).some((k) => !ADMIN_FIELDS.includes(k))) {
    return { ok: false, error: "강사는 상태·확정 일정·답변만 바꿀 수 있습니다.", fields: {} };
  }

  const fields: AdminFieldErrors = {};

  const status = isRequestStatus(b.status) ? b.status : null;
  if (!status) fields.status = "상태를 선택해 주세요.";
  else if (status === "canceled" && current.status !== "canceled") {
    fields.status = "취소는 요청자만 할 수 있습니다.";
  }

  const noteRaw = typeof b.admin_note === "string" ? b.admin_note.trim() : b.admin_note;
  let admin_note: string | null = null;
  if (noteRaw !== undefined && noteRaw !== null && typeof noteRaw !== "string") {
    fields.admin_note = "답변을 다시 입력해 주세요.";
  } else if (typeof noteRaw === "string" && noteRaw !== "") {
    if (charLength(noteRaw) > ADMIN_NOTE_MAX) fields.admin_note = `답변은 ${ADMIN_NOTE_MAX}자 이하로 입력해 주세요.`;
    else admin_note = noteRaw;
  }

  let confirmed_date: string | null = null;
  let confirmed_start: string | null = null;
  let confirmed_end: string | null = null;

  if (status === "completed") {
    // 완료: 수락(또는 이미 완료)한 요청만, 확정 일정은 지금 값 그대로(보낸 값은 쓰지 않음)
    if (current.status !== "accepted" && current.status !== "completed") {
      fields.status = "수락한 요청만 완료로 바꿀 수 있습니다.";
    } else if (!current.confirmed_date) {
      fields.confirmed_date = "완료하려면 확정 날짜가 있어야 합니다.";
    } else {
      confirmed_date = current.confirmed_date;
      confirmed_start = current.confirmed_start ? formatTime(current.confirmed_start) : null;
      confirmed_end = current.confirmed_end ? formatTime(current.confirmed_end) : null;
    }
  }

  if (status === "accepted") {
    const date = emptyToNull(b.confirmed_date);
    const start = emptyToNull(b.confirmed_start);
    const end = emptyToNull(b.confirmed_end);

    if (date === null) {
      fields.confirmed_date = "수락하려면 확정 날짜를 선택해 주세요.";
    } else if (!isYMD(date)) {
      fields.confirmed_date = "확정 날짜를 다시 선택해 주세요.";
    } else if (date !== current.confirmed_date && date < today) {
      fields.confirmed_date = "확정 날짜는 오늘 이후로 선택해 주세요.";
    } else {
      confirmed_date = date;
    }

    {
      if (start === null) fields.confirmed_start = "시작 시간을 입력해 주세요.";
      else if (!isHHMM(start)) fields.confirmed_start = "시작 시간을 다시 입력해 주세요.";
      else confirmed_start = formatTime(start);

      if (end === null) fields.confirmed_end = "종료 시간을 입력해 주세요.";
      else if (!isHHMM(end)) fields.confirmed_end = "종료 시간을 다시 입력해 주세요.";
      else confirmed_end = formatTime(end);

      if (confirmed_start && confirmed_end && confirmed_start >= confirmed_end) {
        fields.confirmed_end = "종료 시간은 시작 시간보다 늦어야 합니다.";
      }
    }
  }

  const firstError = Object.values(fields)[0];
  if (firstError) return { ok: false, error: firstError, fields };

  return {
    ok: true,
    value: { status: status!, confirmed_date, confirmed_start, confirmed_end, admin_note },
  };
}

// =========================================================
// 강사: 강의 주제 등록·수정
// =========================================================

export type TopicInput = {
  title: string;
  summary: string;
  duration_hours: number;
  is_active: boolean;
  sort_order: number;
};

export type TopicField = keyof TopicInput;
export type TopicFieldErrors = Partial<Record<TopicField, string>>;

export type TopicResult =
  | { ok: true; value: Partial<TopicInput> }
  | { ok: false; error: string; fields: TopicFieldErrors };

const TOPIC_FIELDS: readonly string[] = ["title", "summary", "duration_hours", "is_active", "sort_order"];

/**
 * 주제 입력 검증. partial=false(등록)면 제목 필수·나머지는 기본값, partial=true(수정)면 보낸 칸만 검사한다.
 * 모르는 칸(id, created_at 등)이 있으면 거부한다.
 */
export function validateTopicInput(body: unknown, { partial }: { partial: boolean }): TopicResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "주제 내용을 확인해 주세요.", fields: {} };
  }
  const b = body as Record<string, unknown>;
  const keys = Object.keys(b);
  if (keys.some((k) => !TOPIC_FIELDS.includes(k))) {
    return { ok: false, error: "주제에서 바꿀 수 없는 칸이 있습니다.", fields: {} };
  }
  if (partial && keys.length === 0) {
    return { ok: false, error: "바꿀 내용이 없습니다.", fields: {} };
  }

  const has = (k: TopicField) => !partial || k in b;
  const fields: TopicFieldErrors = {};
  const value: Partial<TopicInput> = {};

  if (has("title")) {
    const title = str(b.title);
    if (charLength(title) < 1) fields.title = "주제 제목을 입력해 주세요.";
    else if (charLength(title) > 100) fields.title = "주제 제목은 100자 이하로 입력해 주세요.";
    else value.title = title;
  }

  if (has("summary")) {
    const summary = str(b.summary);
    if (charLength(summary) > 2000) fields.summary = "설명은 2000자 이하로 입력해 주세요.";
    else value.summary = summary;
  }

  if (has("duration_hours")) {
    const hours = b.duration_hours === undefined && !partial ? 2 : int(b.duration_hours);
    if (hours === null || hours < 1 || hours > 40) fields.duration_hours = "강의 시간은 1~40시간 사이의 숫자로 입력해 주세요.";
    else value.duration_hours = hours;
  }

  if (has("is_active")) {
    if (b.is_active === undefined && !partial) value.is_active = true;
    else if (typeof b.is_active !== "boolean") fields.is_active = "공개 여부를 다시 선택해 주세요.";
    else value.is_active = b.is_active;
  }

  if (has("sort_order")) {
    const order = (b.sort_order === undefined || b.sort_order === "") && !partial ? 0 : int(b.sort_order);
    if (order === null || order < -9999 || order > 9999) fields.sort_order = "정렬 순서는 -9999~9999 사이의 정수로 입력해 주세요.";
    else value.sort_order = order;
  }

  const firstError = Object.values(fields)[0];
  if (firstError) return { ok: false, error: firstError, fields };
  return { ok: true, value };
}
