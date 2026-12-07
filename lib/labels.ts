// 상태·방식 코드 → 한국어 표시. 배지 색은 화면 전체에서 이 표 하나만 쓴다.

export type RequestStatus = "pending" | "reviewing" | "accepted" | "rejected" | "canceled" | "completed";
export type LectureFormat = "offline" | "online" | "hybrid";

export const STATUS_LABEL: Record<RequestStatus, string> = {
  pending: "접수",
  reviewing: "검토 중",
  accepted: "수락",
  rejected: "거절",
  canceled: "취소",
  completed: "완료",
};

export const STATUS_BADGE: Record<RequestStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  reviewing: "bg-sky-100 text-sky-800",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-700",
  canceled: "bg-slate-200 text-slate-600",
  completed: "bg-indigo-100 text-indigo-800",
};

export const FORMAT_LABEL: Record<LectureFormat, string> = {
  offline: "오프라인",
  online: "온라인",
  hybrid: "혼합",
};

export function hoursLabel(hours: number): string {
  return `${hours}시간`;
}
