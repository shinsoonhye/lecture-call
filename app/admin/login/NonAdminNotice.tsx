"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// 강사가 아닌 계정으로 로그인된 상태. 사용자가 버튼을 눌렀을 때만 로그아웃한다.
export default function NonAdminNotice({ name }: { name: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleSwitch() {
    setPending(true);
    await createClient().auth.signOut();
    // ?error=not_admin을 지워 로그아웃 뒤 안내가 남지 않게 한다
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <p role="alert" className="alert-error">
        지금 {name}님 계정으로 로그인되어 있습니다. 이 계정은 강사 계정이 아니라 관리 화면을 쓸 수 없습니다.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" className="btn-primary flex-1" onClick={handleSwitch} disabled={pending}>
          {pending ? "로그아웃 중…" : "로그아웃하고 강사로 로그인"}
        </button>
        <Link href="/me" className="btn-secondary flex-1">
          내 요청으로 돌아가기
        </Link>
      </div>
    </div>
  );
}
