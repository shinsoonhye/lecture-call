import type { SupabaseClient } from "@supabase/supabase-js";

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

const TOPIC_COLUMNS = "id, title, summary, duration_hours, is_active, sort_order, created_at";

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

// 확정된 날짜만(기관명·연락처 없음). DB 함수 list_booked_dates가 오늘 이후 수락 건의 날짜만 돌려준다.
export async function listBookedDates(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc("list_booked_dates");
  const dates = ((data ?? []) as { booked_date: string }[]).map((row) => row.booked_date);
  return { data: dates, error };
}
