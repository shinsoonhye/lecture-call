import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRole } from "@/lib/auth";
import { listAllRequests, listMyRequests, REQUEST_COLUMNS } from "@/lib/data/requests";
import { getTopic, listBookedDates } from "@/lib/data/topics";
import { isRequestStatus, validateRequestInput } from "@/lib/validate";
import { todayKST } from "@/lib/dates";
import { dbFail, fail, MSG, readJson } from "@/lib/api";

// POST /api/requests — 강의 요청 작성 (로그인)
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(MSG.LOGIN_REQUIRED, 401);

  // 강사는 요청을 받는 쪽이라 작성할 수 없다(트리거가 강사에게는 날짜·5건 제한을 적용하지 않기 때문에도)
  if ((await getRole(supabase, user.id)) === "admin") {
    return fail("강사 계정으로는 강의를 요청할 수 없습니다.", 403);
  }

  const parsed = await readJson(req);
  if (!parsed.ok) return fail(MSG.BAD_JSON, 400);

  // 금지 칸(status·admin_note·confirmed_date) 거부, 허용 칸만 골라 검증. requester_id는 버린다.
  const result = validateRequestInput(parsed.body, todayKST());
  if (!result.ok) return fail(result.error, 400, result.fields);
  const input = result.value;

  // 주제는 공개된 주제만(외래 키는 RLS를 거치지 않아 숨긴 주제 id도 통과하므로 직접 확인)
  if (input.topic_id) {
    const { data: topic, error: topicError } = await getTopic(supabase, input.topic_id);
    if (topicError) return dbFail(topicError);
    if (!topic) return fail(MSG.TOPIC_INVALID, 400, { topic_id: MSG.TOPIC_INVALID });
  }

  // 이미 확정된 날짜는 받지 않는다(달력이 막지만 API에서 한 번 더)
  const { data: booked, error: bookedError } = await listBookedDates(supabase);
  if (bookedError) return dbFail(bookedError);
  if (booked.includes(input.preferred_date) || (input.alt_date && booked.includes(input.alt_date))) {
    return fail(MSG.BOOKED, 409);
  }

  const { data, error } = await supabase
    .from("lecture_requests")
    .insert({ ...input, requester_id: user.id })
    .select(REQUEST_COLUMNS)
    .single();
  // DATE_IN_PAST(400), TOO_MANY_OPEN_REQUESTS(429), location_required(400) 등은 toKoreanError가 변환
  if (error) return dbFail(error);
  return NextResponse.json(data, { status: 201 });
}

// GET /api/requests — 요청 목록 (요청자: 내 것 / 강사: 전체), ?status= 필터
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(MSG.LOGIN_REQUIRED, 401);

  const statusParam = req.nextUrl.searchParams.get("status");
  if (statusParam !== null && !isRequestStatus(statusParam)) {
    return fail("상태 값을 확인해 주세요.", 400);
  }
  const status = statusParam ?? undefined;

  const role = await getRole(supabase, user.id);
  const { data, error } =
    role === "admin" ? await listAllRequests(supabase, status) : await listMyRequests(supabase, user.id, status);
  if (error) return dbFail(error);
  return NextResponse.json(data, { status: 200 });
}
