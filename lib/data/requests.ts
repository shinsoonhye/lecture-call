import type { SupabaseClient } from "@supabase/supabase-js";
import type { LectureFormat, RequestStatus } from "@/lib/labels";

// 화면(서버 컴포넌트)과 API가 같은 조회 함수를 쓴다. 쓰기는 API에서만 한다.
// 행 단위 접근 제한은 RLS가 맡는다(요청자는 자기 것만, 강사는 전체).

export type LectureRequest = {
  id: string;
  requester_id: string;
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
  status: RequestStatus;
  confirmed_date: string | null;
  /** DB time: "10:00:00" 형식 */
  confirmed_start: string | null;
  confirmed_end: string | null;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  topics: { title: string } | null;
};

export const REQUEST_COLUMNS =
  "id, requester_id, topic_id, organization, contact_name, contact_phone, audience, headcount, format, location, preferred_date, alt_date, duration_hours, budget, message, status, confirmed_date, confirmed_start, confirmed_end, admin_note, created_at, updated_at, topics(title)";

export async function listMyRequests(supabase: SupabaseClient, userId: string, status?: RequestStatus) {
  let query = supabase
    .from("lecture_requests")
    .select(REQUEST_COLUMNS)
    .eq("requester_id", userId)
    .order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  return { data: (data ?? []) as unknown as LectureRequest[], error };
}

// 강사용(④). RLS가 강사에게만 전체를 보여 준다.
export async function listAllRequests(supabase: SupabaseClient, status?: RequestStatus) {
  let query = supabase.from("lecture_requests").select(REQUEST_COLUMNS).order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  return { data: (data ?? []) as unknown as LectureRequest[], error };
}

export async function getRequest(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase.from("lecture_requests").select(REQUEST_COLUMNS).eq("id", id).maybeSingle();
  return { data: (data ?? null) as unknown as LectureRequest | null, error };
}

// 두 시간 구간 [aStart, aEnd)와 [bStart, bEnd)가 겹치는지. "HH:MM" 또는 "HH:MM:SS" 문자열 비교로 충분하다.
// 끝과 시작이 같은 것(10:00~12:00, 12:00~14:00)은 겹치지 않는다(DB 제약의 '[)'와 같음).
export function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  const n = (t: string) => t.slice(0, 5);
  return n(aStart) < n(bEnd) && n(bStart) < n(aEnd);
}

// 강사용: 같은 날 수락된 다른 요청 중 시간이 겹치는 것이 있는지. 최종 판단은 DB 제약(no_overlapping_lectures).
export async function hasAcceptedOverlap(
  supabase: SupabaseClient,
  slot: { id: string; date: string; start: string; end: string },
) {
  const { data, error } = await supabase
    .from("lecture_requests")
    .select("id, confirmed_start, confirmed_end")
    .eq("status", "accepted")
    .eq("confirmed_date", slot.date)
    .neq("id", slot.id);
  if (error) return { overlap: false, error };
  const rows = (data ?? []) as { confirmed_start: string | null; confirmed_end: string | null }[];
  const overlap = rows.some(
    (r) => r.confirmed_start && r.confirmed_end && timesOverlap(slot.start, slot.end, r.confirmed_start, r.confirmed_end),
  );
  return { overlap, error: null };
}

// 강사용: 이 주제로 들어온 요청 수(상태 무관). 주제 삭제 전에 확인한다.
export async function countRequestsByTopic(supabase: SupabaseClient, topicId: string) {
  const { count, error } = await supabase
    .from("lecture_requests")
    .select("id", { count: "exact", head: true })
    .eq("topic_id", topicId);
  return { count: count ?? 0, error };
}

// 처리 중(pending·reviewing) 요청 수. 요청서 화면에서 5건 제한을 미리 안내할 때 쓴다(최종 판단은 트리거).
export async function countOpenRequests(supabase: SupabaseClient, userId: string) {
  const { count, error } = await supabase
    .from("lecture_requests")
    .select("id", { count: "exact", head: true })
    .eq("requester_id", userId)
    .in("status", ["pending", "reviewing"]);
  return { count: count ?? 0, error };
}
