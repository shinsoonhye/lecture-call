import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBookedSlots, listTopics } from "@/lib/data/topics";
import { countOpenRequests } from "@/lib/data/requests";
import { toKoreanError } from "@/lib/errors";
import { isUuid } from "@/lib/validate";
import { todayKST } from "@/lib/dates";
import RequestForm, { type RequestFormValues } from "@/components/RequestForm";

const MAX_OPEN = 5;
const CUSTOM_TOPIC = "custom";

async function RequestNew({ searchParams }: { searchParams: Promise<{ topic?: string | string[] }> }) {
  const { topic } = await searchParams;
  // ?topic=<주제 id> 또는 ?topic=custom(첫 화면의 맞춤 강의 카드 → "기타·맞춤 주제" 미리 선택)
  const topicParam =
    typeof topic === "string" && (isUuid(topic) || topic === CUSTOM_TOPIC) ? topic : null;
  // 비로그인이면 로그인 후 같은 주제로 돌아오도록 next에 topic을 남긴다
  const { user, profile } = await requireUser(topicParam ? `/request/new?topic=${topicParam}` : "/request/new");

  // 강사는 요청을 받는 쪽이라 작성할 수 없다(API도 403으로 막음)
  if (profile.role === "admin") {
    return (
      <div className="card space-y-3">
        <p className="font-semibold">강사 계정으로는 강의를 요청할 수 없습니다.</p>
        <p className="text-sm text-slate-600">요청서 화면을 확인하려면 요청자 계정으로 로그인해 주세요.</p>
        <Link href="/admin" className="btn-primary">
          관리 화면으로
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const today = todayKST();
  const [topicsRes, bookedRes, openRes] = await Promise.all([
    listTopics(supabase),
    listBookedSlots(supabase),
    countOpenRequests(supabase, user.id),
  ]);

  if (topicsRes.error || bookedRes.error) {
    toKoreanError(topicsRes.error ?? bookedRes.error);
    return <p className="alert-error">요청서를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }

  if (!openRes.error && openRes.count >= MAX_OPEN) {
    return (
      <div className="card space-y-3">
        <p className="font-semibold">처리 중인 요청이 {MAX_OPEN}건이라 더 요청할 수 없습니다.</p>
        <p className="text-sm text-slate-600">
          접수·검토 중인 요청이 처리되거나, 필요 없는 요청을 취소한 뒤 다시 요청해 주세요.
        </p>
        <Link href="/me" className="btn-primary">
          내 요청 보기
        </Link>
      </div>
    );
  }

  const topics = topicsRes.data.map((t) => ({ id: t.id, title: t.title, duration_hours: t.duration_hours }));
  const selected = topicParam === CUSTOM_TOPIC ? undefined : (topics.find((t) => t.id === topicParam) ?? topics[0]);

  const initial: RequestFormValues = {
    topic_id: selected?.id ?? "",
    organization: "",
    contact_name: "",
    contact_phone: "",
    audience: "",
    headcount: "",
    format: "",
    location: "",
    preferred_date: "",
    alt_date: "",
    duration_hours: String(selected?.duration_hours ?? 2),
    budget: "",
    message: "",
  };

  return (
    // 다른 주제(?topic=)로 다시 들어오면 새 폼으로 시작한다(같은 주제면 작성 중인 초안을 보존)
    <RequestForm
      key={selected?.id ?? "custom"}
      mode="create"
      today={today}
      slots={bookedRes.data}
      topics={topics}
      initial={initial}
    />
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-4" aria-label="요청서를 불러오는 중">
      <div className="h-11 animate-pulse rounded-lg bg-slate-200" />
      <div className="h-96 animate-pulse rounded-xl bg-slate-200" />
      <div className="h-40 animate-pulse rounded-xl bg-slate-200" />
    </div>
  );
}

export default function RequestNewPage({ searchParams }: PageProps<"/request/new">) {
  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">강의 요청서 쓰기</h1>
      <p className="mb-6 text-sm text-slate-600">
        보내신 요청은 &lsquo;내 요청&rsquo;에서 확인할 수 있고, 강사가 검토를 시작하기 전까지 수정·취소할 수 있어요.
      </p>
      <Suspense fallback={<FormSkeleton />}>
        <RequestNew searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
