import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRole } from "@/lib/auth";
import { getRequest, REQUEST_COLUMNS } from "@/lib/data/requests";
import { getTopic, listBookedDates } from "@/lib/data/topics";
import { isUuid, validateRequestInput } from "@/lib/validate";
import { REQUEST_NOT_FOUND } from "@/lib/errors";
import { todayKST } from "@/lib/dates";
import { dbFail, fail, MSG, readJson } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/requests/[id] — 요청 상세 (본인·강사). 남의 요청은 RLS 때문에 "없음"(404)으로 보인다.
export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(MSG.LOGIN_REQUIRED, 401);
  if (!isUuid(id)) return fail(REQUEST_NOT_FOUND);

  const { data, error } = await getRequest(supabase, id);
  if (error) return dbFail(error);
  if (!data) return fail(REQUEST_NOT_FOUND);
  return NextResponse.json(data, { status: 200 });
}

// PATCH /api/requests/[id]
//  요청자: { "status": "canceled" } 하나면 취소, 그 밖에는 내용 전체 수정(부분 수정 없음)
//  강사: ④ 단계에서 상태·확정일·답변 처리를 추가한다
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(MSG.LOGIN_REQUIRED, 401);
  if (!isUuid(id)) return fail(REQUEST_NOT_FOUND);

  const role = await getRole(supabase, user.id);
  if (role === "admin") return fail("강사용 처리 화면에서 변경해 주세요.", 403);

  const parsed = await readJson(req);
  if (!parsed.ok) return fail(MSG.BAD_JSON, 400);
  const body = parsed.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return fail("요청 내용을 확인해 주세요.", 400);
  }
  const b = body as Record<string, unknown>;

  // 지금 요청을 먼저 확인한다(본인 것인지, 이미 취소했는지, 원래 주제가 무엇인지).
  // 상태 잠금(REQUEST_LOCKED)의 최종 판단은 트리거가 한다.
  const { data: current, error: currentError } = await getRequest(supabase, id);
  if (currentError) return dbFail(currentError);
  if (!current || current.requester_id !== user.id) return fail(REQUEST_NOT_FOUND);
  if (current.status === "canceled") return fail(MSG.ALREADY_CANCELED, 409);

  // 취소
  if (b.status === "canceled") {
    if (Object.keys(b).length !== 1) return fail("취소와 내용 수정은 따로 요청해 주세요.", 400);
    const { data, error } = await supabase
      .from("lecture_requests")
      .update({ status: "canceled" })
      .eq("id", id)
      .eq("requester_id", user.id)
      .select(REQUEST_COLUMNS);
    // 검토가 시작된 요청이면 트리거가 REQUEST_LOCKED → 409
    if (error) return dbFail(error);
    if (!data || data.length === 0) return fail(REQUEST_NOT_FOUND);
    return NextResponse.json(data[0], { status: 200 });
  }

  // 내용 수정: 새 요청서와 같은 규칙으로 전체를 다시 검증 (금지 칸은 400)
  const result = validateRequestInput(b, todayKST());
  if (!result.ok) return fail(result.error, 400, result.fields);
  const input = result.value;

  // 주제: 공개 주제이거나, 지금 요청의 주제(나중에 숨겨졌더라도 그대로 두는 것은 허용)
  if (input.topic_id && input.topic_id !== current.topic_id) {
    const { data: topic, error: topicError } = await getTopic(supabase, input.topic_id);
    if (topicError) return dbFail(topicError);
    if (!topic) return fail(MSG.TOPIC_INVALID, 400, { topic_id: MSG.TOPIC_INVALID });
  }

  const { data: booked, error: bookedError } = await listBookedDates(supabase);
  if (bookedError) return dbFail(bookedError);
  if (booked.includes(input.preferred_date) || (input.alt_date && booked.includes(input.alt_date))) {
    return fail(MSG.BOOKED, 409);
  }

  const { data, error } = await supabase
    .from("lecture_requests")
    .update(input)
    .eq("id", id)
    .eq("requester_id", user.id)
    .select(REQUEST_COLUMNS);
  if (error) return dbFail(error);
  if (!data || data.length === 0) return fail(REQUEST_NOT_FOUND);
  return NextResponse.json(data[0], { status: 200 });
}
