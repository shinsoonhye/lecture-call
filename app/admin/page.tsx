import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listAllRequests } from "@/lib/data/requests";
import { toKoreanError } from "@/lib/errors";
import { isRequestStatus, REQUEST_STATUSES } from "@/lib/validate";
import { formatKoreanDate, formatTimeRange, isoToKSTDate } from "@/lib/dates";
import { FORMAT_LABEL, STATUS_LABEL, type RequestStatus } from "@/lib/labels";
import StatusBadge from "@/components/StatusBadge";

export const metadata = { title: "강사 관리 | 강의 요청" };

type SearchParams = Promise<{ status?: string | string[] }>;

function StatusTabs({ current }: { current: RequestStatus | null }) {
  const tabs: { key: RequestStatus | null; label: string }[] = [
    { key: null, label: "전체" },
    ...REQUEST_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s] })),
  ];
  return (
    <nav aria-label="상태 필터" className="-mx-1 flex gap-1 overflow-x-auto pb-1">
      {tabs.map((t) => {
        const active = t.key === current;
        return (
          <Link
            key={t.key ?? "all"}
            href={t.key ? `/admin?status=${t.key}` : "/admin"}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium ${
              active
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:border-blue-400"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

async function RequestList({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const { status: raw } = await searchParams;
  const invalid = raw !== undefined && !isRequestStatus(raw);
  const status = typeof raw === "string" && isRequestStatus(raw) ? raw : null;

  const supabase = await createClient();
  const { data: requests, error } = await listAllRequests(supabase, status ?? undefined);
  if (error) toKoreanError(error); // 서버 로그만 남긴다

  return (
    <div className="space-y-4">
      <StatusTabs current={status} />
      {invalid && <p className="alert-info">알 수 없는 상태라 전체 목록을 보여 드립니다.</p>}

      {error ? (
        <p className="alert-error">요청 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
      ) : requests.length === 0 ? (
        <p className="card text-center text-sm text-slate-500">
          {status ? `'${STATUS_LABEL[status]}' 상태의 요청이 없습니다.` : "아직 들어온 요청이 없습니다."}
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-600">모두 {requests.length}건</p>
          <ul className="space-y-3">
            {requests.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/admin/requests/${r.id}`}
                  className="card block transition-colors hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <div className="mb-1 flex items-start justify-between gap-3">
                    <p className="font-semibold text-slate-900">{r.topics?.title ?? "기타·맞춤 주제"}</p>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-sm text-slate-700">
                    {r.organization} · {r.contact_name}
                  </p>
                  <p className="text-sm text-slate-600">
                    {r.headcount}명 · {FORMAT_LABEL[r.format]}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {(r.status === "accepted" || r.status === "completed") && r.confirmed_date ? (
                      <span className="font-semibold text-green-700">
                        확정 {formatKoreanDate(r.confirmed_date, true)}
                        {r.confirmed_start && r.confirmed_end && ` ${formatTimeRange(r.confirmed_start, r.confirmed_end)}`}
                      </span>
                    ) : (
                      <>
                        희망일 {formatKoreanDate(r.preferred_date, true)}
                        {r.alt_date && <> · 대체일 {formatKoreanDate(r.alt_date)}</>}
                      </>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">접수 {formatKoreanDate(isoToKSTDate(r.created_at), true)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-label="요청 목록을 불러오는 중">
      <div className="h-9 animate-pulse rounded-full bg-slate-200" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200" />
      ))}
    </div>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">강의 요청 관리</h1>
        <Link href="/admin/topics" className="btn-secondary">
          주제 관리
        </Link>
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <RequestList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
