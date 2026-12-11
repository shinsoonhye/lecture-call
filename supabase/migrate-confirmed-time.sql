-- 강의 요청(LectureCall) — 확정 시간 칸 추가 마이그레이션 (2026-12-11)
-- 이미 schema.sql을 한 번 실행한 DB에서, 바뀐 schema.sql보다 "먼저" 한 번만 실행한다.
-- 새로 만드는 DB라면 이 파일은 필요 없다(schema.sql만 실행).
--
-- 하는 일
--   1. lecture_requests에 confirmed_start, confirmed_end(time) 칸을 추가한다.
--   2. 시간 없이 수락(accepted)된 예전 요청에 시간을 채운다. 기본값은 10:00~12:00이다.
--      실제 강의 시간을 알면 아래 update의 값을 바꾸거나, id별로 따로 update한다.
--   그 뒤 schema.sql 전체를 실행하면 "수락이면 시간 필수", "시간 겹침 금지" 제약이 들어간다.
--
-- 트리거 관련 주의 (seed-test.sql과 같은 이유)
--   SQL Editor에서는 auth.uid()가 비어 있어 guard_lecture_request 트리거가 강사가 아닌 요청자로 판단한다.
--   그래서 수락 건을 고치면 REQUEST_LOCKED로 막힌다. 트랜잭션 안에서 트리거만 잠시 끄고 고친 뒤 다시 켠다.
--   중간에 오류가 나면 rollback되어 트리거도 원래대로(켜짐) 돌아간다.

-- 0. 실행 전 확인: 시간을 채울 수락 건 (실행 결과 창에서 보임)
select id, confirmed_date, organization
from public.lecture_requests
where status = 'accepted'
order by confirmed_date;

-- 0-1. 같은 날 수락 건이 2건 이상인 날짜. 결과가 있으면 아래 2번이 모두 10:00~12:00으로 채워 시간이 겹치고,
--      schema.sql의 '시간 겹침 금지' 제약을 넣을 수 없다. 그 날짜의 건은 id별로 서로 다른 시간을 넣는다. 예:
--      update public.lecture_requests set confirmed_start = '14:00', confirmed_end = '16:00' where id = '<id>';
--      (트리거 때문에 2번처럼 disable/enable trigger 사이에서 실행한다)
select confirmed_date, count(*) as accepted_count
from public.lecture_requests
where status = 'accepted'
group by confirmed_date
having count(*) > 1;

begin;

-- 1. 칸 추가
alter table public.lecture_requests add column if not exists confirmed_start time;
alter table public.lecture_requests add column if not exists confirmed_end   time;

-- 2. 시간이 빈 수락 건 채우기
alter table public.lecture_requests disable trigger guard_lecture_request;

update public.lecture_requests
   set confirmed_start = time '10:00',   -- ← 필요하면 바꾼다
       confirmed_end   = time '12:00'    -- ← 필요하면 바꾼다
 where status = 'accepted'
   and (confirmed_start is null or confirmed_end is null);

alter table public.lecture_requests enable trigger guard_lecture_request;

commit;

-- 3. 결과 확인: 수락 건 모두 시간이 있고, tgenabled = 'O'(트리거 켜짐)이면 성공
select id, confirmed_date, confirmed_start, confirmed_end
from public.lecture_requests
where status = 'accepted'
order by confirmed_date, confirmed_start;

select tgname, tgenabled from pg_trigger where tgname = 'guard_lecture_request';

-- 다음 단계: supabase/schema.sql 전체를 SQL Editor에서 실행한다.
