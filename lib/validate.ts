// 입력 검증 함수 모음. 길이·형식 제한은 supabase/schema.sql의 check 조건과 같게 맞춘다.
// (요청서·주제 검증 함수는 ③④ 단계에서 추가)

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}
