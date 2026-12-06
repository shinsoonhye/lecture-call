import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "강사 관리 | 강의 요청" };

async function AdminHome() {
  const { profile } = await requireAdmin();
  return (
    <div className="card space-y-2">
      <p className="font-semibold">{profile.name} 강사님, 환영합니다.</p>
      <p className="text-sm text-slate-600">요청 목록과 주제 관리 화면은 다음 단계에서 이곳에 추가됩니다.</p>
    </div>
  );
}

export default function AdminPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">강사 관리</h1>
      <Suspense fallback={<p className="text-sm text-slate-500">불러오는 중…</p>}>
        <AdminHome />
      </Suspense>
    </div>
  );
}
