import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import LogoutButton from "./LogoutButton";

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 px-4">
        <Link href="/" className="text-base font-bold text-blue-700">
          강의 요청
        </Link>
        <nav className="flex items-center gap-2 text-sm">{children}</nav>
      </div>
    </header>
  );
}

export function SiteHeaderFallback() {
  return <Shell />;
}

export default async function SiteHeader() {
  const session = await getSessionUser();

  if (!session) {
    return (
      <Shell>
        <Link href="/login" className="btn-primary">
          로그인
        </Link>
      </Shell>
    );
  }

  const isAdmin = session.profile.role === "admin";
  return (
    <Shell>
      <span className="hidden text-slate-600 sm:inline">{session.profile.name}님</span>
      {isAdmin ? (
        <Link href="/admin" className="btn-secondary">
          관리
        </Link>
      ) : (
        <Link href="/me" className="btn-secondary">
          내 요청
        </Link>
      )}
      <LogoutButton />
    </Shell>
  );
}
