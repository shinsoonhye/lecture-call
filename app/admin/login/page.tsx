import { Suspense } from "react";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import AdminLoginForm from "./AdminLoginForm";
import NonAdminNotice from "./NonAdminNotice";

export const metadata = { title: "강사 로그인 | 강의 요청" };

// 세션 상태는 서버가 판단한다. 강사가 아닌 계정이면 안내만 보여 주고,
// 로그아웃은 사용자가 버튼을 눌렀을 때만 한다(화면을 열거나 링크를 누른 것만으로는 로그아웃하지 않음).
async function AdminLoginGate() {
  const session = await getSessionUser();
  if (session?.profile.role === "admin") {
    return (
      <div className="space-y-4">
        <p className="alert-info">이미 {session.profile.name} 강사님으로 로그인되어 있습니다.</p>
        <Link href="/admin" className="btn-primary">
          관리 화면으로
        </Link>
      </div>
    );
  }
  if (session) return <NonAdminNotice name={session.profile.name} />;
  return <AdminLoginForm />;
}

export default function AdminLoginPage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-1 text-2xl font-bold">강사 로그인</h1>
      <p className="mb-6 text-sm text-slate-600">강사 계정의 이메일과 비밀번호로 로그인합니다.</p>
      <div className="card">
        <Suspense fallback={<p className="text-sm text-slate-500">불러오는 중…</p>}>
          <AdminLoginGate />
        </Suspense>
      </div>
    </div>
  );
}
