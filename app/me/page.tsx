import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listMyRequests } from "@/lib/data/requests";
import { toKoreanError } from "@/lib/errors";
import { formatKoreanDate, formatTimeRange } from "@/lib/dates";
import { FORMAT_LABEL } from "@/lib/labels";
import StatusBadge from "@/components/StatusBadge";

export const metadata = { title: "내 요청 | 강의 요청" };

async function MyRequests() {
  const { user, profile } = await requireUser("/me");
  const supabase = await createClient();
  const { data: requests, error } = await listMyRequests(supabase, user.id);

  if (error) {
    toKoreanError(error);
    return <p className="alert-error">요청 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }

  if (requests.length === 0) {
    return (
      <div className="card space-y-3 text-center">
        <p className="font-semibold">{profile.name}님, 아직 보낸 요청이 없습니다.</p>
        <p className="text-sm text-slate-600">원하는 주제와 날짜를 골라 첫 강의를 요청해 보세요.</p>
        <Link href="/request/new" className="btn-primary">
          강의 요청서 쓰기
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-slate-600">모두 {requests.length}건</p>
        <Link href="/request/new" className="btn-primary">
          새 요청서 쓰기
        </Link>
      </div>
      <ul className="space-y-3">
        {requests.map((r) => (
          <li key={r.id}>
            <Link
              href={`/me/requests/${r.id}`}
              className="card block transition-colors hover:border-blue-300 hover:bg-blue-50/40"
            >
              <div className="mb-1 flex items-start justify-between gap-3">
                <p className="font-semibold text-slate-900">{r.topics?.title ?? "기타·맞춤 주제"}</p>
                <StatusBadge status={r.status} />
              </div>
              <p className="text-sm text-slate-600">
                {r.organization} · {r.headcount}명 · {FORMAT_LABEL[r.format]}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {r.status === "accepted" && r.confirmed_date ? (
                  <span className="font-semibold text-green-700">확정일 {formatKoreanDate(r.confirmed_date, true)}
                    {r.confirmed_start && r.confirmed_end && ` ${formatTimeRange(r.confirmed_start, r.confirmed_end)}`}
                  </span>
                ) : (
                  <>희망일 {formatKoreanDate(r.preferred_date, true)}</>
                )}
              </p>
              {r.admin_note && <p className="mt-2 text-sm font-medium text-blue-700">강사 답변이 있습니다 →</p>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-label="요청 목록을 불러오는 중">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200" />
      ))}
    </div>
  );
}

export default function MyPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">내 요청</h1>
      <Suspense fallback={<ListSkeleton />}>
        <MyRequests />
      </Suspense>
    </div>
  );
}
