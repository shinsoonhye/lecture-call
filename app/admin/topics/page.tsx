import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listTopics } from "@/lib/data/topics";
import { toKoreanError } from "@/lib/errors";
import TopicManager from "./TopicManager";

export const metadata = { title: "주제 관리 | 강의 요청" };

async function Topics() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: topics, error } = await listTopics(supabase, { includeHidden: true });
  if (error) {
    toKoreanError(error);
    return <p className="alert-error">주제를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }
  return <TopicManager topics={topics} />;
}

function Skeleton() {
  return (
    <div className="space-y-3" aria-label="주제를 불러오는 중">
      <div className="h-64 animate-pulse rounded-xl bg-slate-200" />
      {[0, 1].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200" />
      ))}
    </div>
  );
}

export default function AdminTopicsPage() {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">강의 주제 관리</h1>
        <Link href="/admin" className="btn-secondary">
          요청 목록
        </Link>
      </div>
      <Suspense fallback={<Skeleton />}>
        <Topics />
      </Suspense>
    </div>
  );
}
