import Link from "next/link";

// 첫 화면 주제 목록 맨 끝의 맞춤 강의 카드.
// /request/new?topic=custom → 요청서에서 "기타·맞춤 주제"가 미리 선택된다(비로그인이면 로그인 후 그대로 복귀).
export default function CustomTopicCard() {
  return (
    <div className="card flex flex-col border-dashed border-slate-300 bg-slate-50">
      <h3 className="mb-2 font-semibold text-slate-900">원하는 주제가 없나요?</h3>
      <p className="text-sm text-slate-600">필요한 내용을 적어 주시면 맞춤 강의를 준비해 드립니다.</p>
      <div className="mt-3">
        <Link href="/request/new?topic=custom" className="btn-primary">
          맞춤 강의 요청하기
        </Link>
      </div>
    </div>
  );
}
