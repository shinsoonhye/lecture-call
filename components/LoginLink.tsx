"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { safeNext } from "@/lib/safe-next";

const CLASS_NAME = "btn-primary";

// 지금 보고 있는 경로를 next로 넘겨, 로그인 후 같은 화면으로 돌아오게 한다.
function LoginLinkWithNext() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  // 로그인 화면에서 누르면 지금 주소(기존 next 포함)를 그대로 유지한다
  if (pathname === "/login") {
    return (
      <Link href={search ? `/login?${search}` : "/login"} className={CLASS_NAME}>
        로그인
      </Link>
    );
  }

  // /admin/login 등 다른 로그인 화면이나 첫 화면에서는 next를 붙이지 않는다
  const current = safeNext(search ? `${pathname}?${search}` : pathname);
  const href =
    current === "/" || pathname.startsWith("/admin/login") || pathname.startsWith("/auth/")
      ? "/login"
      : `/login?next=${encodeURIComponent(current)}`;

  return (
    <Link href={href} className={CLASS_NAME}>
      로그인
    </Link>
  );
}

export default function LoginLink() {
  return (
    <Suspense
      fallback={
        <Link href="/login" className={CLASS_NAME}>
          로그인
        </Link>
      }
    >
      <LoginLinkWithNext />
    </Suspense>
  );
}
