import Link from "next/link";

export default function AdminRequestNotFound() {
  return (
    <div className="card space-y-3 text-center">
      <p className="font-semibold">요청을 찾을 수 없습니다.</p>
      <p className="text-sm text-slate-600">주소가 잘못되었거나 이미 삭제된 요청일 수 있어요.</p>
      <Link href="/admin" className="btn-secondary">
        요청 목록으로
      </Link>
    </div>
  );
}
