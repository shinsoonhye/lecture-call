import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getRequest } from "@/lib/data/requests";
import { listBookedSlots } from "@/lib/data/topics";
import { toKoreanError } from "@/lib/errors";
import { isUuid } from "@/lib/validate";
import { formatKoreanDate, formatTime, formatTimeRange, isoToKSTDate, todayKST } from "@/lib/dates";
import { FORMAT_LABEL } from "@/lib/labels";
import StatusBadge from "@/components/StatusBadge";
import Row from "@/components/DetailRow";
import AdminRequestEditor from "./AdminRequestEditor";

async function AdminRequestDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const today = todayKST();
  const [requestRes, slotsRes] = await Promise.all([getRequest(supabase, id), listBookedSlots(supabase)]);
  if (requestRes.error) {
    toKoreanError(requestRes.error);
    return <p className="alert-error">요청을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }
  const r = requestRes.data;
  if (!r) notFound();
  if (slotsRes.error) toKoreanError(slotsRes.error);

  // 달력에는 "다른" 수락 건의 시간만 보여 준다(이 요청 자신의 확정 일정은 뺀다)
  const ownStart = r.confirmed_start ? formatTime(r.confirmed_start) : null;
  const ownEnd = r.confirmed_end ? formatTime(r.confirmed_end) : null;
  // (수락 건끼리는 시간이 겹칠 수 없으므로 날짜·시간이 같은 일정은 이 요청 자신뿐이다)
  const ownIndex =
    r.status === "accepted"
      ? slotsRes.data.findIndex((s) => s.date === r.confirmed_date && s.start === ownStart && s.end === ownEnd)
      : -1;
  const otherSlots = slotsRes.data.filter((_, i) => i !== ownIndex);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold">{r.topics?.title ?? "기타·맞춤 주제"}</h1>
          <StatusBadge status={r.status} />
        </div>
        <p className="text-sm text-slate-500">접수일 {formatKoreanDate(isoToKSTDate(r.created_at), true)}</p>
        {(r.status === "accepted" || r.status === "completed") && r.confirmed_date && (
          <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-800">
            확정 일정:{" "}
            <strong>
              {formatKoreanDate(r.confirmed_date, true)}
              {r.confirmed_start && r.confirmed_end && ` ${formatTimeRange(r.confirmed_start, r.confirmed_end)}`}
            </strong>
          </p>
        )}
      </header>

      <section className="card">
        <h2 className="mb-2 font-bold">요청 내용</h2>
        <dl className="divide-y divide-slate-100">
          <Row label="희망일">{formatKoreanDate(r.preferred_date, true)}</Row>
          <Row label="대체일">{r.alt_date ? formatKoreanDate(r.alt_date, true) : "없음"}</Row>
          <Row label="기관">{r.organization}</Row>
          <Row label="담당자">{r.contact_name}</Row>
          <Row label="연락처">{r.contact_phone ?? "없음"}</Row>
          <Row label="대상">{r.audience || "없음"}</Row>
          <Row label="인원">{r.headcount}명</Row>
          <Row label="방식">{FORMAT_LABEL[r.format]}</Row>
          <Row label="장소">{r.location || "없음"}</Row>
          <Row label="강의 시간">{r.duration_hours}시간</Row>
          <Row label="예산">{r.budget || "없음"}</Row>
          <Row label="요청 메시지">{r.message || "없음"}</Row>
        </dl>
      </section>

      {slotsRes.error && (
        <p className="alert-error">다른 강의 일정을 불러오지 못했습니다. 저장할 때 시간 겹침은 서버가 다시 확인합니다.</p>
      )}

      <AdminRequestEditor
        request={{
          id: r.id,
          status: r.status,
          preferred_date: r.preferred_date,
          alt_date: r.alt_date,
          confirmed_date: r.confirmed_date,
          confirmed_start: ownStart,
          confirmed_end: ownEnd,
          admin_note: r.admin_note,
        }}
        today={today}
        slots={otherSlots}
      />

      <Link href="/admin" className="btn-secondary">
        요청 목록으로
      </Link>
    </div>
  );
}

export default function AdminRequestPage({ params }: PageProps<"/admin/requests/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4" aria-label="불러오는 중">
          <div className="h-8 w-2/3 animate-pulse rounded bg-slate-200" />
          <div className="h-80 animate-pulse rounded-xl bg-slate-200" />
        </div>
      }
    >
      <AdminRequestDetail params={params} />
    </Suspense>
  );
}
