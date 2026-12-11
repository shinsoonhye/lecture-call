import type { ReactNode } from "react";

// 요청 상세의 "항목 이름 | 값" 한 줄 (<dl> 안에서 사용). 요청자·강사 상세 화면이 같이 쓴다.
export default function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="break-words whitespace-pre-line text-slate-900">{children}</dd>
    </div>
  );
}
