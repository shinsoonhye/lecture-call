import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listTopics, TOPIC_COLUMNS } from "@/lib/data/topics";
import { validateTopicInput } from "@/lib/validate";
import { dbFail, fail, MSG, readJson, requireAdminApi } from "@/lib/api";

// GET /api/topics — 누구나. 공개 주제 목록.
// ?all=1 — 강사 전용. 숨긴 주제까지 포함(주제 관리 화면용).
export async function GET(req: NextRequest) {
  const includeHidden = req.nextUrl.searchParams.get("all") === "1";

  let supabase: Awaited<ReturnType<typeof createClient>>;
  if (includeHidden) {
    const auth = await requireAdminApi();
    if (!auth.ok) return auth.response;
    supabase = auth.supabase;
  } else {
    supabase = await createClient();
  }

  const { data, error } = await listTopics(supabase, { includeHidden });
  if (error) return dbFail(error);
  return NextResponse.json(data, { status: 200 });
}

// POST /api/topics — 강사. 주제 등록 { title, summary?, duration_hours?, is_active?, sort_order? }
export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const parsed = await readJson(req);
  if (!parsed.ok) return fail(MSG.BAD_JSON, 400);

  const result = validateTopicInput(parsed.body, { partial: false });
  if (!result.ok) return fail(result.error, 400, result.fields);

  const { data, error } = await auth.supabase.from("topics").insert(result.value).select(TOPIC_COLUMNS).single();
  if (error) return dbFail(error);
  return NextResponse.json(data, { status: 201 });
}
