import type { SupabaseClient } from "@supabase/supabase-js";
import { formatTime } from "@/lib/dates";

// 화면(서버 컴포넌트)과 API가 같은 조회 함수를 쓴다. 쓰기는 API에서만 한다.

export type Topic = {
  id: string;
  title: string;
  summary: string;
  duration_hours: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
};

export const TOPIC_COLUMNS = "id, title, summary, duration_hours, is_active, sort_order, created_at";

// includeHidden=false면 강사가 로그인해 있어도 공개 주제만 돌려준다(RLS는 강사에게 숨김도 보여 주므로 조건을 명시).
export async function listTopics(supabase: SupabaseClient, { includeHidden = false } = {}) {
  let query = supabase
    .from("topics")
    .select(TOPIC_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (!includeHidden) query = query.eq("is_active", true);
  const { data, error } = await query;
  return { data: (data ?? []) as Topic[], error };
}

export async function getTopic(supabase: SupabaseClient, id: string, { includeHidden = false } = {}) {
  let query = supabase.from("topics").select(TOPIC_COLUMNS).eq("id", id);
  if (!includeHidden) query = query.eq("is_active", true);
  const { data, error } = await query.maybeSingle();
  return { data: (data ?? null) as Topic | null, error };
}

// 확정된 강의 일정 한 건: 날짜(YYYY-MM-DD)와 시간(HH:MM)만. 기관명·연락처는 없다.
export type BookedSlot = { date: string; start: string; end: string };

// DB 함수 list_booked_dates가 오늘 이후 수락 건의 날짜·시간만 돌려준다(날짜·시작 시간 순).
export async function listBookedSlots(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc("list_booked_dates");
  const rows = (data ?? []) as { booked_date: string; start_time: string | null; end_time: string | null }[];
  const slots: BookedSlot[] = rows
    .filter((row) => row.start_time && row.end_time)
    .map((row) => ({ date: row.booked_date, start: formatTime(row.start_time!), end: formatTime(row.end_time!) }));
  return { data: slots, error };
}
