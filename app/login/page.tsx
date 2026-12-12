import { Suspense } from "react";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { KAKAO_ENABLED } from "@/lib/supabase/env";
import LoginForm from "./LoginForm";

export const metadata = { title: "로그인 | 강의 요청" };

async function LoginGate() {
  const session = await getSessionUser();
  if (session) {
    return (
      <div className="space-y-4">
        <p className="alert-info">이미 {session.profile.name}님으로 로그인되어 있습니다.</p>
        <div className="flex gap-2">
          <Link href="/" className="btn-secondary">
            첫 화면
          </Link>
          <Link href={session.profile.role === "admin" ? "/admin" : "/me"} className="btn-primary">
            {session.profile.role === "admin" ? "관리 화면" : "내 요청"}
          </Link>
        </div>
      </div>
    );
  }
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-1 text-2xl font-bold">로그인</h1>
      <p className="mb-6 text-sm text-slate-600">
        회원가입 없이 이메일로 받은 6자리 {KAKAO_ENABLED ? "코드나 카카오 계정으로" : "코드로"} 바로 시작할 수 있어요.
      </p>
      <div className="card">
        <Suspense fallback={<p className="text-sm text-slate-500">불러오는 중…</p>}>
          <LoginGate />
        </Suspense>
      </div>
    </div>
  );
}
