import Link from "next/link";

export default function Home() {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h1 className="text-2xl font-bold sm:text-3xl">IT 강의, 여기서 바로 요청하세요</h1>
        <p className="text-slate-600">
          기관·회사·모임 담당자라면 원하는 주제와 날짜를 골라 강의를 요청할 수 있어요. 진행 상황과 강사의 답변은
          &lsquo;내 요청&rsquo;에서 확인합니다.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/login?next=/me" className="btn-primary">
            로그인하고 시작하기
          </Link>
        </div>
      </section>
      <section className="card text-sm text-slate-500">강의 주제 목록과 예약 현황 달력이 곧 이곳에 표시됩니다.</section>
    </div>
  );
}
