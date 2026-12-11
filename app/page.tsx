import { Suspense } from "react";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBookedSlots, listTopics } from "@/lib/data/topics";
import { toKoreanError } from "@/lib/errors";
import { todayKST } from "@/lib/dates";
import TopicCard from "@/components/TopicCard";
import CustomTopicCard from "@/components/CustomTopicCard";
import MonthCalendar from "@/components/MonthCalendar";

// 로그인 상태에 따라 버튼을 바꾼다(비로그인: 로그인 / 요청자: 요청서 쓰기 / 강사: 관리 화면)
async function HomeActions() {
  const session = await getSessionUser();
  if (!session) {
    return (
      <Link href="/login?next=/request/new" className="btn-primary">
        로그인하고 시작하기
      </Link>
    );
  }
  if (session.profile.role === "admin") {
    return (
      <Link href="/admin" className="btn-primary">
        관리 화면
      </Link>
    );
  }
  return (
    <>
      <Link href="/request/new" className="btn-primary">
        강의 요청서 쓰기
      </Link>
      <Link href="/me" className="btn-secondary">
        내 요청 보기
      </Link>
    </>
  );
}

function ActionsSkeleton() {
  return <div className="h-11 w-40 animate-pulse rounded-lg bg-slate-200" aria-label="불러오는 중" />;
}

async function TopicList() {
  const supabase = await createClient();
  const { data: topics, error } = await listTopics(supabase);
  if (error) {
    toKoreanError(error);
    return <p className="alert-error">주제를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }
  return (
    <div className="space-y-3">
      {topics.length === 0 && <p className="card text-sm text-slate-500">아직 등록된 강의 주제가 없습니다.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {topics.map((topic) => (
          <TopicCard key={topic.id} topic={topic} />
        ))}
        {/* 목록 맨 끝: 원하는 주제가 없을 때 맞춤 강의로 요청 */}
        <CustomTopicCard />
      </div>
    </div>
  );
}

function TopicListSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-label="주제를 불러오는 중">
      {[0, 1].map((i) => (
        <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-200" />
      ))}
    </div>
  );
}

async function BookedCalendar() {
  const supabase = await createClient(); // connection() 이후이므로 아래 todayKST()는 요청 시점 값
  const today = todayKST();
  const { data: slots, error } = await listBookedSlots(supabase);
  if (error) toKoreanError(error);
  return (
    <div className="card">
      {error && (
        <p className="alert-error mb-3">강의 일정을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
      )}
      <MonthCalendar today={today} slots={slots} mode="view" />
    </div>
  );
}

function CalendarSkeleton() {
  return <div className="h-96 animate-pulse rounded-xl bg-slate-200" aria-label="달력을 불러오는 중" />;
}

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-2xl font-bold sm:text-3xl">IT 강의, 여기서 바로 요청하세요</h1>
        <p className="text-slate-600">
          기관·회사·모임 담당자라면 원하는 주제와 날짜를 골라 강의를 요청할 수 있어요. 진행 상황과 강사의 답변은
          &lsquo;내 요청&rsquo;에서 확인합니다.
        </p>
        <div className="flex flex-wrap gap-2">
          <Suspense fallback={<ActionsSkeleton />}>
            <HomeActions />
          </Suspense>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">강의 주제</h2>
        <Suspense fallback={<TopicListSkeleton />}>
          <TopicList />
        </Suspense>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold">예약 현황</h2>
          <p className="text-sm text-slate-600">
            시간이 적힌 날은 이미 강의가 확정된 시간입니다. 하루에 여러 강의가 가능하니, 겹치지 않는 시간이면 그날도
            요청할 수 있어요.
          </p>
        </div>
        <Suspense fallback={<CalendarSkeleton />}>
          <BookedCalendar />
        </Suspense>
      </section>
    </div>
  );
}
