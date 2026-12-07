import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { listBookedDates } from "@/lib/data/topics";
import { toKoreanError } from "@/lib/errors";

// GET /api/booked-dates — 누구나. 확정된 날짜만 돌려준다(기관명·연락처 등은 포함하지 않음).
export async function GET() {
  const supabase = await createClient();
  const { data, error } = await listBookedDates(supabase);
  if (error) {
    const { message, status } = toKoreanError(error);
    return NextResponse.json({ error: message }, { status });
  }
  return NextResponse.json({ dates: data }, { status: 200 });
}
