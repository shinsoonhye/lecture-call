import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/validate";

// ②에서는 자리 화면만. ③에서 실제 요청서(달력 날짜 선택 + 입력 폼)로 바꾼다.
async function RequestNew({ searchParams }: { searchParams: Promise<{ topic?: string | string[] }> }) {
  const { topic } = await searchParams;
  const topicId = typeof topic === "string" && isUuid(topic) ? topic : null;
  // 비로그인이면 로그인 후 같은 주제로 돌아오도록 next에 topic을 남긴다
  const { profile } = await requireUser(topicId ? `/request/new?topic=${topicId}` : "/request/new");

  return (
    <div className="card space-y-3">
      <p className="font-semibold">{profile.name}님, 요청서 작성 화면은 준비 중입니다.</p>
      <p className="text-sm text-slate-600">
        곧 달력에서 희망 날짜를 고르고 기관·인원·장소를 입력해 강의를 요청할 수 있게 됩니다.
      </p>
      <Link href="/" className="btn-secondary">
        첫 화면으로
      </Link>
    </div>
  );
}

export default function RequestNewPage({ searchParams }: PageProps<"/request/new">) {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">강의 요청서 쓰기</h1>
      <Suspense fallback={<p className="text-sm text-slate-500">불러오는 중…</p>}>
        <RequestNew searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
