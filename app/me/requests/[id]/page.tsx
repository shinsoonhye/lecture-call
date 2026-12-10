import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getRequest, type LectureRequest } from "@/lib/data/requests";
import { listBookedDates, listTopics } from "@/lib/data/topics";
import { toKoreanError } from "@/lib/errors";
import { isUuid } from "@/lib/validate";
import { formatKoreanDate, isoToKSTDate, todayKST } from "@/lib/dates";
import { FORMAT_LABEL } from "@/lib/labels";
import StatusBadge from "@/components/StatusBadge";
import type { RequestFormValues } from "@/components/RequestForm";
import PendingActions from "./PendingActions";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="break-words whitespace-pre-line text-slate-900">{children}</dd>
    </div>
  );
}

function toFormValues(r: LectureRequest): RequestFormValues {
  return {
    topic_id: r.topic_id ?? "",
    organization: r.organization,
    contact_name: r.contact_name,
    contact_phone: r.contact_phone ?? "",
    audience: r.audience,
    headcount: String(r.headcount),
    format: r.format,
    location: r.location,
    preferred_date: r.preferred_date,
    alt_date: r.alt_date ?? "",
    duration_hours: String(r.duration_hours),
    budget: r.budget,
    message: r.message,
  };
}

// 수정 폼에 필요한 주제·확정일·오늘. 지금 요청의 주제가 숨겨졌으면 선택지에 그대로 남겨 둔다.
async function EditData({ r }: { r: LectureRequest }) {
  const supabase = await createClient();
  const today = todayKST();
  const [topicsRes, bookedRes] = await Promise.all([listTopics(supabase), listBookedDates(supabase)]);
  if (topicsRes.error || bookedRes.error) {
    toKoreanError(topicsRes.error ?? bookedRes.error);
    return <p className="alert-error">수정 화면을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }
  const topics = topicsRes.data.map((t) => ({ id: t.id, title: t.title, duration_hours: t.duration_hours }));
  if (r.topic_id && !topics.some((t) => t.id === r.topic_id)) {
    topics.unshift({ id: r.topic_id, title: r.topics?.title ?? "현재 주제", duration_hours: r.duration_hours });
  }
  return (
    <PendingActions
      requestId={r.id}
      today={today}
      bookedDates={bookedRes.data}
      topics={topics}
      initial={toFormValues(r)}
    />
  );
}

async function RequestDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requireUser(isUuid(id) ? `/me/requests/${id}` : "/me");
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const { data: r, error } = await getRequest(supabase, id);
  if (error) {
    toKoreanError(error);
    return <p className="alert-error">요청을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }
  // 본인 요청만(강사도 이 화면에서는 남의 요청을 볼 수 없다. 강사는 관리 화면을 쓴다)
  if (!r || r.requester_id !== user.id) notFound();

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold">{r.topics?.title ?? "기타·맞춤 주제"}</h1>
          <StatusBadge status={r.status} />
        </div>
        <p className="text-sm text-slate-500">접수일 {formatKoreanDate(isoToKSTDate(r.created_at), true)}</p>
      </header>

      {r.status === "accepted" && r.confirmed_date && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-800">
          강의가 <strong>{formatKoreanDate(r.confirmed_date, true)}</strong>로 확정되었습니다.
        </p>
      )}

      {r.admin_note && (
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <h2 className="mb-1 text-sm font-bold text-blue-800">강사 답변</h2>
          <p className="whitespace-pre-line text-slate-800">{r.admin_note}</p>
        </section>
      )}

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

      {r.status === "pending" ? (
        <Suspense fallback={<div className="h-11 animate-pulse rounded-lg bg-slate-200" />}>
          <EditData r={r} />
        </Suspense>
      ) : (
        r.status !== "canceled" && (
          <p className="alert-info">강사가 검토를 시작한 요청은 수정·취소할 수 없습니다.</p>
        )
      )}
      {r.status === "canceled" && <p className="alert-info">취소한 요청입니다.</p>}

      <Link href="/me" className="btn-secondary">
        내 요청 목록으로
      </Link>
    </div>
  );
}

export default function MyRequestPage({ params }: PageProps<"/me/requests/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4" aria-label="불러오는 중">
          <div className="h-8 w-2/3 animate-pulse rounded bg-slate-200" />
          <div className="h-80 animate-pulse rounded-xl bg-slate-200" />
        </div>
      }
    >
      <RequestDetail params={params} />
    </Suspense>
  );
}
