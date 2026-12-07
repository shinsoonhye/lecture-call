import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listTopics } from "@/lib/data/topics";
import { toKoreanError } from "@/lib/errors";

// GET /api/topics — 누구나. 공개 주제 목록.
// ?all=1 — 강사 전용. 숨긴 주제까지 포함(주제 관리 화면용).
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const includeHidden = req.nextUrl.searchParams.get("all") === "1";

  if (includeHidden) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) {
      const { message, status } = toKoreanError(profileError);
      return NextResponse.json({ error: message }, { status });
    }
    if (profile?.role !== "admin") {
      return NextResponse.json({ error: "강사만 사용할 수 있습니다." }, { status: 403 });
    }
  }

  const { data, error } = await listTopics(supabase, { includeHidden });
  if (error) {
    const { message, status } = toKoreanError(error);
    return NextResponse.json({ error: message }, { status });
  }
  return NextResponse.json(data, { status: 200 });
}
