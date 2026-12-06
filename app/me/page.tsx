import { Suspense } from "react";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "내 요청 | 강의 요청" };

async function MyHome() {
  const { profile } = await requireUser("/me");
  return (
    <div className="card space-y-2">
      <p className="font-semibold">안녕하세요, {profile.name}님.</p>
      <p className="text-sm text-slate-600">내가 보낸 강의 요청 목록은 다음 단계에서 이곳에 표시됩니다.</p>
    </div>
  );
}

export default function MyPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">내 요청</h1>
      <Suspense fallback={<p className="text-sm text-slate-500">불러오는 중…</p>}>
        <MyHome />
      </Suspense>
    </div>
  );
}
