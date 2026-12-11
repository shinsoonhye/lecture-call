// 날짜는 한국 시간 기준 "YYYY-MM-DD" 문자열로 다룬다.
// Date 객체의 시간대 변환 때문에 하루가 밀리지 않도록 계산은 Date.UTC 숫자 계산과 문자열로만 한다.

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

// 서버 전용: 반드시 connection() 이후(요청 시점)에 호출한다. 클라이언트에는 결과를 prop으로 넘긴다.
export function todayKST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function toYMD(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

// 형식뿐 아니라 실제로 있는 날짜인지(2026-02-30 같은 값 거부)까지 확인한다.
export function isYMD(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = YMD_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(y, mo);
}

export function parseYMD(value: string): { year: number; month: number; day: number } {
  const [y, m, d] = value.split("-").map(Number);
  return { year: y, month: m, day: d };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// 0 = 일요일
export function weekdayOf(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function addMonths(year: number, month: number, n: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

// 달력 격자: 일~토 7칸 × 6주. 그 달이 아닌 칸은 null.
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = weekdayOf(year, month, 1);
  const total = daysInMonth(year, month);
  const cells: (string | null)[] = [];
  for (let i = 0; i < first; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push(toYMD(year, month, d));
  while (cells.length < 42) cells.push(null);
  return cells;
}

export function weekdayName(value: string): string {
  const { year, month, day } = parseYMD(value);
  return WEEKDAYS[weekdayOf(year, month, day)];
}

// "2026-12-24" → "12월 24일 (목)"
export function formatKoreanDate(value: string, withYear = false): string {
  if (!isYMD(value)) return value;
  const { year, month, day } = parseYMD(value);
  const base = `${month}월 ${day}일 (${weekdayName(value)})`;
  return withYear ? `${year}년 ${base}` : base;
}

export { WEEKDAYS };

// 시간은 "HH:MM" 문자열로 다룬다. DB의 time은 "10:00:00"처럼 초까지 온다.
const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)(:00)?$/;

// "10:00" 또는 "10:00:00"(초는 00만)
export function isHHMM(value: unknown): value is string {
  return typeof value === "string" && HHMM_RE.test(value);
}

// "10:00:00" → "10:00"
export function formatTime(value: string): string {
  return value.slice(0, 5);
}

// "10:00:00", "13:00:00" → "10:00~13:00"
export function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)}~${formatTime(end)}`;
}

// DB의 timestamptz(ISO 문자열) → 한국 시간 기준 YYYY-MM-DD. (slice(0, 10)은 UTC 날짜라 하루 밀릴 수 있음)
export function isoToKSTDate(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}
