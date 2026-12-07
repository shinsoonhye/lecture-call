import Link from "next/link";

export default function TopicNotFound() {
  return (
    <div className="card space-y-3 text-center">
      <p className="font-semibold">강의 주제를 찾을 수 없습니다.</p>
      <p className="text-sm text-slate-600">삭제되었거나 숨겨진 주제일 수 있어요.</p>
      <Link href="/" className="btn-secondary">
        주제 목록으로
      </Link>
    </div>
  );
}
