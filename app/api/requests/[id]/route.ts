import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRole } from "@/lib/auth";
import { getRequest, hasAcceptedOverlap, REQUEST_COLUMNS } from "@/lib/data/requests";
import { getTopic } from "@/lib/data/topics";
import { isUuid, validateAdminUpdate, validateRequestInput } from "@/lib/validate";
import { REQUEST_NOT_FOUND, TIME_OVERLAP } from "@/lib/errors";
import { todayKST } from "@/lib/dates";
import { dbFail, fail, MSG, readJson, requireAdminApi } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };
type ServerClient = Awaited<ReturnType<typeof createClient>>;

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
//  강사: { status, confirmed_date, confirmed_start, confirmed_end, admin_note } 전체를 보낸다
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(MSG.LOGIN_REQUIRED, 401);
  if (!isUuid(id)) return fail(REQUEST_NOT_FOUND);

  const parsed = await readJson(req);
  if (!parsed.ok) return fail(MSG.BAD_JSON, 400);
  const body = parsed.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return fail("요청 내용을 확인해 주세요.", 400);
  }
  const b = body as Record<string, unknown>;

  const role = await getRole(supabase, user.id);
  if (role === "admin") return patchAsAdmin(supabase, id, b);
  return patchAsRequester(supabase, id, user.id, b);
}

// 강사: 상태·확정 일정·답변. 요청자 내용(기관명 등)은 바꿀 수 없다.
async function patchAsAdmin(supabase: ServerClient, id: string, b: Record<string, unknown>) {
  const { data: current, error: currentError } = await getRequest(supabase, id);
  if (currentError) return dbFail(currentError);
  if (!current) return fail(REQUEST_NOT_FOUND);

  // '취소'는 요청자만: 취소 건의 상태 변경, 다른 건을 취소로 바꾸기 모두 409(트리거도 FORBIDDEN_CHANGE로 막음)
  if (current.status === "canceled" && b.status !== "canceled") {
    return fail("요청자가 취소한 요청은 상태를 바꿀 수 없습니다.", 409);
  }
  if (current.status !== "canceled" && b.status === "canceled") {
    return fail("취소는 요청자만 할 수 있습니다.", 409);
  }

  // 답변 칸을 보내지 않으면 지금 답변을 그대로 둔다(빠뜨렸다고 답변이 지워지지 않게)
  const withNote = "admin_note" in b ? b : { ...b, admin_note: current.admin_note };
  const result = validateAdminUpdate(withNote, todayKST(), current);
  if (!result.ok) return fail(result.error, 400, result.fields);
  const input = result.value;

  // 수락이면 같은 날 다른 수락 건과 시간이 겹치는지 미리 확인(최종 판단은 DB 제약 → 23P01도 같은 409)
  if (input.status === "accepted") {
    const { overlap, error } = await hasAcceptedOverlap(supabase, {
      id,
      date: input.confirmed_date!,
      start: input.confirmed_start!,
      end: input.confirmed_end!,
    });
    if (error) return dbFail(error);
    if (overlap) return fail(TIME_OVERLAP);
  }

  const { data, error } = await supabase
    .from("lecture_requests")
    .update(input)
    .eq("id", id)
    .select(REQUEST_COLUMNS);
  if (error) return dbFail(error);
  if (!data || data.length === 0) return fail(REQUEST_NOT_FOUND);
  return NextResponse.json(data[0], { status: 200 });
}

// 요청자: 접수 상태의 내 요청만 수정·취소
async function patchAsRequester(supabase: ServerClient, id: string, userId: string, b: Record<string, unknown>) {
  // 지금 요청을 먼저 확인한다(본인 것인지, 이미 취소했는지, 원래 주제가 무엇인지).
  // 상태 잠금(REQUEST_LOCKED)의 최종 판단은 트리거가 한다.
  const { data: current, error: currentError } = await getRequest(supabase, id);
  if (currentError) return dbFail(currentError);
  if (!current || current.requester_id !== userId) return fail(REQUEST_NOT_FOUND);
  if (current.status === "canceled") return fail(MSG.ALREADY_CANCELED, 409);

  // 취소
  if (b.status === "canceled") {
    if (Object.keys(b).length !== 1) return fail("취소와 내용 수정은 따로 요청해 주세요.", 400);
    const { data, error } = await supabase
      .from("lecture_requests")
      .update({ status: "canceled" })
      .eq("id", id)
      .eq("requester_id", userId)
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

  // 강의가 있는 날도 요청할 수 있다(하루에 여러 건 가능). 시간 겹침은 강사가 수락할 때 막는다.
  const { data, error } = await supabase
    .from("lecture_requests")
    .update(input)
    .eq("id", id)
    .eq("requester_id", userId)
    .select(REQUEST_COLUMNS);
  if (error) return dbFail(error);
  if (!data || data.length === 0) return fail(REQUEST_NOT_FOUND);
  return NextResponse.json(data[0], { status: 200 });
}

// DELETE /api/requests/[id] — 강사만. 요청자는 삭제 대신 '취소'를 쓴다(RLS도 강사만 삭제 허용).
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  if (!isUuid(id)) return fail(REQUEST_NOT_FOUND);

  const { data, error } = await auth.supabase.from("lecture_requests").delete().eq("id", id).select("id");
  if (error) return dbFail(error);
  if (!data || data.length === 0) return fail(REQUEST_NOT_FOUND);
  return NextResponse.json({ ok: true }, { status: 200 });
}
