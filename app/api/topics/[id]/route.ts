import { NextResponse, type NextRequest } from "next/server";
import { TOPIC_COLUMNS } from "@/lib/data/topics";
import { countRequestsByTopic } from "@/lib/data/requests";
import { isUuid, validateTopicInput } from "@/lib/validate";
import { TOPIC_IN_USE, TOPIC_NOT_FOUND, toKoreanError } from "@/lib/errors";
import { dbFail, fail, MSG, readJson, requireAdminApi } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/topics/[id] — 강사. 보낸 칸만 바꾼다(숨김 버튼은 { is_active }만 보냄).
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  if (!isUuid(id)) return fail(TOPIC_NOT_FOUND);

  const parsed = await readJson(req);
  if (!parsed.ok) return fail(MSG.BAD_JSON, 400);

  const result = validateTopicInput(parsed.body, { partial: true });
  if (!result.ok) return fail(result.error, 400, result.fields);

  const { data, error } = await auth.supabase.from("topics").update(result.value).eq("id", id).select(TOPIC_COLUMNS);
  if (error) return dbFail(error);
  if (!data || data.length === 0) return fail(TOPIC_NOT_FOUND);
  return NextResponse.json(data[0], { status: 200 });
}

// DELETE /api/topics/[id] — 강사. 이 주제로 들어온 요청이 있으면 409(숨김을 쓰도록 안내).
// DB도 FK(on delete restrict)로 막는다 → 23503도 같은 409.
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  if (!isUuid(id)) return fail(TOPIC_NOT_FOUND);

  const { count, error: countError } = await countRequestsByTopic(auth.supabase, id);
  if (countError) return dbFail(countError);
  if (count > 0) return fail(TOPIC_IN_USE);

  const { data, error } = await auth.supabase.from("topics").delete().eq("id", id).select("id");
  if (error) {
    if (error.code === "23503") {
      toKoreanError(error); // 서버 로그만 남긴다
      return fail(TOPIC_IN_USE);
    }
    return dbFail(error);
  }
  if (!data || data.length === 0) return fail(TOPIC_NOT_FOUND);
  return NextResponse.json({ ok: true }, { status: 200 });
}
