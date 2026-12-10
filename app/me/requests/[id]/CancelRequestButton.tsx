"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CancelRequestButton({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleCancel() {
    if (!window.confirm("요청을 취소할까요? 취소한 요청은 되돌릴 수 없습니다.")) return;
    setPending(true);
    setError("");
    try {
      const res = await fetch(`/api/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "canceled" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "잠시 후 다시 시도해 주세요.");
        // 409(검토 시작) 등은 화면 상태가 낡은 것이므로 새로 불러온다
        if (res.status === 409) router.refresh();
        setPending(false);
        return;
      }
      router.refresh();
    } catch {
      setError("네트워크 오류가 발생했습니다. 연결을 확인하고 다시 시도해 주세요.");
      setPending(false);
    }
  }

  return (
    <div className="sm:flex-1">
      <button type="button" className="btn-danger w-full" onClick={handleCancel} disabled={pending}>
        {pending ? "취소하는 중…" : "요청 취소"}
      </button>
      {error && (
        <p role="alert" className="alert-error mt-2">
          {error}
        </p>
      )}
    </div>
  );
}
