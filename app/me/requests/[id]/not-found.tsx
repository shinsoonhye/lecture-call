import Link from "next/link";

export default function RequestNotFound() {
  return (
    <div className="card space-y-3 text-center">
      <p className="font-semibold">요청을 찾을 수 없습니다.</p>
      <p className="text-sm text-slate-600">주소가 잘못되었거나 다른 사람의 요청일 수 있어요.</p>
      <Link href="/me" className="btn-secondary">
        내 요청 목록으로
      </Link>
    </div>
  );
}
