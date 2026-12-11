import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listBookedSlots } from "@/lib/data/topics";
import { toKoreanError } from "@/lib/errors";

// GET /api/booked-dates — 누구나. 확정된 강의의 날짜·시간만 돌려준다(기관명·연락처 등은 포함하지 않음).
// 응답: { slots: [{ date: "2026-12-24", start: "10:00", end: "12:00" }] }
export async function GET() {
  const supabase = await createClient();
  const { data, error } = await listBookedSlots(supabase);
  if (error) {
    const { message, status } = toKoreanError(error);
    return NextResponse.json({ error: message }, { status });
  }
  return NextResponse.json({ slots: data }, { status: 200 });
}
