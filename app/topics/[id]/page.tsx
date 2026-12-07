import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getTopic } from "@/lib/data/topics";
import { toKoreanError } from "@/lib/errors";
import { isUuid } from "@/lib/validate";
import { hoursLabel } from "@/lib/labels";

async function TopicDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const { data: topic, error } = await getTopic(supabase, id);
  if (error) {
    toKoreanError(error);
    return <p className="alert-error">주제를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }
  if (!topic) notFound();

  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
          {hoursLabel(topic.duration_hours)}
        </span>
        <h1 className="text-2xl font-bold">{topic.title}</h1>
      </header>
      <div className="card whitespace-pre-line text-slate-700">
        {topic.summary || "강의 소개가 아직 없습니다. 요청서에 궁금한 점을 적어 주세요."}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link href={`/request/new?topic=${topic.id}`} className="btn-primary">
          이 주제로 요청하기
        </Link>
        <Link href="/" className="btn-secondary">
          주제 목록으로
        </Link>
      </div>
    </article>
  );
}

export default function TopicPage({ params }: PageProps<"/topics/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4" aria-label="불러오는 중">
          <div className="h-8 w-2/3 animate-pulse rounded bg-slate-200" />
          <div className="h-40 animate-pulse rounded-xl bg-slate-200" />
        </div>
      }
    >
      <TopicDetail params={params} />
    </Suspense>
  );
}
