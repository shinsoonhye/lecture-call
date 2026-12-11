-- 강의 요청(LectureCall) — 확인용 테스트 데이터
-- Supabase SQL Editor에 전체를 붙여 넣고 한 번 실행한다. 다시 실행해도 중복으로 들어가지 않는다.
-- 실명·실제 연락처는 쓰지 않는다(CLAUDE.md 규칙 6).
--
-- 미리 필요한 것: 강사 계정(profiles.role = 'admin')이 1개 있어야 한다. 없으면 2번에서 오류를 내고 전체가 취소된다.
--
-- 트리거 관련 주의
--   guard_lecture_request 트리거는 INSERT 때 "강사가 아니면" status·confirmed_date를 pending·null로 덮어쓴다.
--   SQL Editor에서는 auth.uid()가 비어 있어 is_admin()이 false이므로, 그대로 넣으면 '수락' 상태가 될 수 없다
--   (나중에 UPDATE로 바꾸려 해도 FORBIDDEN_CHANGE로 막힌다).
--   그래서 아래 2번은 트랜잭션 안에서 이 트리거만 잠시 끄고 넣은 뒤 바로 다시 켠다.
--   중간에 오류가 나면 rollback되어 트리거 상태도 원래대로(켜짐) 돌아간다.

begin;

-- 1. 강의 주제 3개 (topics에는 트리거가 없고, SQL Editor는 RLS를 적용받지 않는다)
insert into public.topics (title, summary, duration_hours, sort_order)
select v.title, v.summary, v.duration_hours, v.sort_order
from (values
  ('생성형 AI로 업무 자동화하기', '문서 요약, 메일 초안, 회의록 정리를 AI 도구로 처리하는 실습 중심 강의입니다.', 3, 1),
  ('엑셀 데이터 분석 기초',       '피벗 테이블과 함수로 업무 데이터를 정리하고 차트로 보고서를 만듭니다.',        2, 2),
  ('처음 배우는 파이썬',          '변수부터 반복문, 간단한 자동화 스크립트까지 직접 만들어 봅니다.',              4, 3)
) as v(title, summary, duration_hours, sort_order)
where not exists (select 1 from public.topics t where t.title = v.title);

-- 2. 수락된 가짜 요청 1건 (첫 화면 달력의 강의 시간 표시 확인용). 요청자는 강사 계정으로 둔다.
--    테스트 전용: 앱에서는 강사가 요청을 작성할 수 없다(API 403). 강사의 '내 요청'에는 이 건이 보일 수 있다.
do $$
begin
  if not exists (select 1 from public.profiles where role = 'admin') then
    raise exception '강사 계정이 없습니다. Authentication → Users에서 만들고 role을 admin으로 지정한 뒤 다시 실행하세요.';
  end if;
end $$;

alter table public.lecture_requests disable trigger guard_lecture_request;

insert into public.lecture_requests
  (requester_id, topic_id, organization, contact_name, contact_phone, audience, headcount,
   format, location, preferred_date, duration_hours, message, status, confirmed_date,
   confirmed_start, confirmed_end, admin_note)
select
  (select id from public.profiles where role = 'admin' order by created_at limit 1),
  (select id from public.topics where title = '생성형 AI로 업무 자동화하기' limit 1),
  '테스트 기관', '테스트 담당자', '010-0000-0000', '직장인', 20,
  'online', '', date '2026-12-24', 2, '확인용 테스트 요청입니다.',
  'accepted', date '2026-12-24', time '10:00', time '12:00', '테스트로 수락한 요청입니다.'
where not exists (
  select 1 from public.lecture_requests
  where organization = '테스트 기관' and confirmed_date = date '2026-12-24'
);

alter table public.lecture_requests enable trigger guard_lecture_request;

commit;

-- 3. 결과 확인: 주제 3개 이상, 2026-12-24 10:00~12:00이 보이면 성공
select title, duration_hours, is_active from public.topics order by sort_order;
select * from public.list_booked_dates();

-- 트리거가 다시 켜졌는지 확인: tgenabled = 'O' 이면 켜짐
select tgname, tgenabled from pg_trigger where tgname = 'guard_lecture_request';

-- 테스트 데이터 지우기(필요할 때만 주석을 풀고 실행)
-- delete from public.lecture_requests where organization = '테스트 기관';
-- delete from public.topics where title in ('생성형 AI로 업무 자동화하기', '엑셀 데이터 분석 기초', '처음 배우는 파이썬');
