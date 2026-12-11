-- 강의 요청(LectureCall) — Supabase SQL Editor에 전체를 붙여 넣고 한 번 실행한다.
-- 테이블 3개:
--   profiles(회원)  1 ── N  lecture_requests(강의 요청)  N ── 1  topics(강의 주제)

-- =========================================================
-- 1. 테이블
-- =========================================================
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 30),
  role       text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now()
);

-- 강사가 제공하는 강의 주제(메뉴). 요청자는 여기서 골라 요청한다.
create table if not exists public.topics (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (char_length(title) between 1 and 100),
  summary        text not null default '' check (char_length(summary) <= 2000),
  duration_hours int  not null default 2 check (duration_hours between 1 and 40),
  is_active      boolean not null default true,       -- 숨김 처리
  sort_order     int  not null default 0,
  created_at     timestamptz not null default now()
);

create table if not exists public.lecture_requests (
  id             uuid primary key default gen_random_uuid(),
  requester_id   uuid not null references public.profiles(id) on delete cascade,
  topic_id       uuid references public.topics(id) on delete restrict,   -- null = 기타/맞춤 주제. 요청이 있는 주제는 삭제 불가(숨김 사용)
  organization   text not null check (char_length(organization) between 1 and 100),  -- 기관·회사·모임 이름
  contact_name   text not null check (char_length(contact_name) between 1 and 30),
  contact_phone  text check (contact_phone ~ '^[0-9-]{9,15}$'),          -- 선택
  audience       text not null default '' check (char_length(audience) <= 100),   -- 대상(직장인, 교사 등)
  headcount      int  not null check (headcount between 1 and 1000),
  format         text not null check (format in ('offline', 'online', 'hybrid')),
  location       text not null default '' check (char_length(location) <= 200),
  preferred_date date not null,
  alt_date       date,
  duration_hours int  not null check (duration_hours between 1 and 40),
  budget         text not null default '' check (char_length(budget) <= 100),
  message        text not null default '' check (char_length(message) <= 2000),
  status         text not null default 'pending'
                 check (status in ('pending', 'reviewing', 'accepted', 'rejected', 'canceled', 'completed')),
  confirmed_date date,                                  -- 강사가 확정한 날짜
  confirmed_start time,                                 -- 확정한 강의 시작 시간
  confirmed_end   time,                                 -- 확정한 강의 종료 시간
  admin_note     text check (char_length(admin_note) <= 1000),   -- 강사 답변(요청자에게 보임)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint location_required check (format = 'online' or char_length(location) > 0),        -- 오프라인이면 장소 필수
  constraint confirmed_date_required check (status <> 'accepted' or confirmed_date is not null), -- 수락하면 확정일 필수
  constraint alt_date_differs check (alt_date is null or alt_date <> preferred_date)             -- 대체일은 희망일과 다른 날
);

-- 이미 만들어진 테이블에도 같은 칸·제약을 넣는다(여러 번 실행해도 안전)
alter table public.lecture_requests add column if not exists confirmed_start time;
alter table public.lecture_requests add column if not exists confirmed_end   time;

do $$
declare
  v_fk text;
begin
  if not exists (select 1 from pg_constraint where conname = 'alt_date_differs') then
    alter table public.lecture_requests
      add constraint alt_date_differs check (alt_date is null or alt_date <> preferred_date);
  end if;

  -- 시간 없이 수락된 예전 데이터가 있으면 아래 제약을 넣을 수 없다 → 마이그레이션 파일을 먼저 실행
  if exists (select 1 from public.lecture_requests
             where status = 'accepted' and (confirmed_start is null or confirmed_end is null)) then
    raise exception '시간 없이 수락된 요청이 있습니다. supabase/migrate-confirmed-time.sql을 먼저 실행한 뒤 이 파일을 다시 실행하세요.';
  end if;

  -- 확정 일정은 수락·완료 상태에만 둔다(거절·검토 중 등으로 바꾸면 비워야 함)
  if not exists (select 1 from pg_constraint where conname = 'confirmed_only_when_scheduled') then
    if exists (select 1 from public.lecture_requests
               where status not in ('accepted', 'completed')
                 and (confirmed_date is not null or confirmed_start is not null or confirmed_end is not null)) then
      raise exception '수락·완료가 아닌데 확정 일정이 남아 있는 요청이 있습니다. 해당 요청의 확정 일정을 비운 뒤 다시 실행하세요.';
    end if;
    alter table public.lecture_requests
      add constraint confirmed_only_when_scheduled
      check (status in ('accepted', 'completed')
             or (confirmed_date is null and confirmed_start is null and confirmed_end is null));
  end if;

  -- 수락하면 시작·종료 시간 필수
  if not exists (select 1 from pg_constraint where conname = 'confirmed_time_required') then
    alter table public.lecture_requests
      add constraint confirmed_time_required
      check (status <> 'accepted' or (confirmed_start is not null and confirmed_end is not null));
  end if;

  -- 시작 < 종료
  if not exists (select 1 from pg_constraint where conname = 'confirmed_time_order') then
    alter table public.lecture_requests
      add constraint confirmed_time_order
      check (confirmed_start is null or confirmed_end is null or confirmed_start < confirmed_end);
  end if;

  -- 수락된 강의끼리 시간이 겹치면 안 된다(같은 날 오전·오후는 가능).
  -- '[)'라서 10:00~12:00과 12:00~14:00은 겹치지 않는다. 동시에 두 건을 수락해도 하나만 통과한다(오류 23P01).
  if not exists (select 1 from pg_constraint where conname = 'no_overlapping_lectures') then
    -- 이미 시간이 겹치는 수락 건이 있으면 제약을 넣을 수 없다 → 알아보기 쉬운 메시지로 멈춘다
    if exists (select 1 from public.lecture_requests a
               join public.lecture_requests b on a.id < b.id
               where a.status = 'accepted' and b.status = 'accepted'
                 and a.confirmed_date = b.confirmed_date
                 and a.confirmed_start < b.confirmed_end and b.confirmed_start < a.confirmed_end) then
      raise exception '같은 날 시간이 겹치는 수락 건이 있습니다. supabase/migrate-confirmed-time.sql의 0-1번 조회로 찾아 시간을 나눈 뒤 다시 실행하세요.';
    end if;
    alter table public.lecture_requests
      add constraint no_overlapping_lectures
      exclude using gist (
        tsrange(confirmed_date + confirmed_start, confirmed_date + confirmed_end, '[)') with &&
      ) where (status = 'accepted' and confirmed_date is not null
               and confirmed_start is not null and confirmed_end is not null);
  end if;

  -- 주제 FK: 예전 'on delete set null'을 'on delete restrict'로 바꾼다(요청이 있는 주제는 삭제 불가)
  select conname into v_fk from pg_constraint
   where conrelid = 'public.lecture_requests'::regclass and contype = 'f'
     and confrelid = 'public.topics'::regclass and confdeltype <> 'r';
  if v_fk is not null then
    execute format('alter table public.lecture_requests drop constraint %I', v_fk);
    alter table public.lecture_requests
      add constraint lecture_requests_topic_id_fkey
      foreign key (topic_id) references public.topics(id) on delete restrict;
  end if;
end $$;

create index if not exists lecture_requests_requester_idx on public.lecture_requests(requester_id);
create index if not exists lecture_requests_status_idx    on public.lecture_requests(status);

-- =========================================================
-- 2. 처음 로그인(이메일 코드·카카오)할 때 profiles 자동 생성
-- =========================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    -- 휴대폰·카카오 로그인은 이메일이 없을 수 있어 마지막에 '요청자'로 채운다
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''),
                  nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                  nullif(trim(new.raw_user_meta_data->>'nickname'), ''),
                  nullif(trim(new.raw_user_meta_data->>'preferred_username'), ''),
                  nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
                  '요청자'), 30)
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========================================================
-- 3. 권한 도우미
-- =========================================================
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- =========================================================
-- 4. 요청 규칙 (RLS만으로는 "어떤 칸을 바꿀 수 있나"를 막기 어려워 트리거로 판단)
--    오류 코드는 API(lib/errors.ts)에서 한국어로 바꾼다.
-- =========================================================
create or replace function public.guard_lecture_request()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_open  int;
begin
  if tg_op = 'INSERT' then
    if public.is_admin() then return new; end if;
    -- 요청자는 상태·답변·확정 일정을 정할 수 없다
    new.status := 'pending';
    new.admin_note := null;
    new.confirmed_date := null;
    new.confirmed_start := null;
    new.confirmed_end := null;
    if new.preferred_date < v_today or (new.alt_date is not null and new.alt_date < v_today) then
      raise exception 'DATE_IN_PAST';
    end if;
    -- 강의가 있는 날도 요청할 수 있다(하루에 여러 건 가능). 시간 겹침은 강사가 수락할 때 막는다.
    -- 도배 방지: 처리 중인 요청은 1인당 5건까지
    select count(*) into v_open from public.lecture_requests
      where requester_id = new.requester_id and status in ('pending', 'reviewing');
    if v_open >= 5 then
      raise exception 'TOO_MANY_OPEN_REQUESTS';
    end if;
    return new;
  end if;

  -- UPDATE
  new.updated_at := now();
  if new.requester_id <> old.requester_id or new.created_at <> old.created_at then
    raise exception 'FORBIDDEN_CHANGE';
  end if;
  if public.is_admin() then
    -- 강사: '취소'는 요청자만 할 수 있고, 요청자가 취소한 건의 상태는 바꿀 수 없다(답변·삭제만)
    if (old.status = 'canceled') <> (new.status = 'canceled') then
      raise exception 'FORBIDDEN_CHANGE';
    end if;
    -- 강사는 상태·확정 일정·답변만 바꾼다. 요청자가 쓴 내용은 그대로 둔다.
    if new.topic_id is distinct from old.topic_id
       or new.organization is distinct from old.organization
       or new.contact_name is distinct from old.contact_name
       or new.contact_phone is distinct from old.contact_phone
       or new.audience is distinct from old.audience
       or new.headcount is distinct from old.headcount
       or new.format is distinct from old.format
       or new.location is distinct from old.location
       or new.preferred_date is distinct from old.preferred_date
       or new.alt_date is distinct from old.alt_date
       or new.duration_hours is distinct from old.duration_hours
       or new.budget is distinct from old.budget
       or new.message is distinct from old.message then
      raise exception 'FORBIDDEN_CHANGE';
    end if;
    -- 완료: 수락(또는 이미 완료)한 요청만, 확정 일정은 그대로
    if new.status = 'completed'
       and (old.status not in ('accepted', 'completed')
            or new.confirmed_date is distinct from old.confirmed_date
            or new.confirmed_start is distinct from old.confirmed_start
            or new.confirmed_end is distinct from old.confirmed_end) then
      raise exception 'FORBIDDEN_CHANGE';
    end if;
    return new;
  end if;

  -- 요청자: 접수(pending) 상태에서만 수정·취소 가능, 상태는 pending 또는 canceled로만
  if old.status <> 'pending' then
    raise exception 'REQUEST_LOCKED';
  end if;
  if new.status not in ('pending', 'canceled')
     or new.admin_note is distinct from old.admin_note
     or new.confirmed_date is distinct from old.confirmed_date
     or new.confirmed_start is distinct from old.confirmed_start
     or new.confirmed_end is distinct from old.confirmed_end then
    raise exception 'FORBIDDEN_CHANGE';
  end if;
  if new.status = 'pending'
     and (new.preferred_date < v_today or (new.alt_date is not null and new.alt_date < v_today)) then
    raise exception 'DATE_IN_PAST';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_lecture_request on public.lecture_requests;
create trigger guard_lecture_request
  before insert or update on public.lecture_requests
  for each row execute function public.guard_lecture_request();

-- =========================================================
-- 5. RLS
-- =========================================================
alter table public.profiles         enable row level security;
alter table public.topics           enable row level security;
alter table public.lecture_requests enable row level security;

-- profiles: 본인 것만 조회, 강사는 전체 조회. 앱에서 수정 불가(역할 변경 방지)
drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- topics: 공개된 주제는 누구나 조회, 강사는 숨김까지 전체 조회·관리
drop policy if exists "topics: read active or admin" on public.topics;
create policy "topics: read active or admin" on public.topics
  for select to anon, authenticated
  using (is_active or public.is_admin());

drop policy if exists "topics: admin insert" on public.topics;
create policy "topics: admin insert" on public.topics
  for insert to authenticated with check (public.is_admin());

drop policy if exists "topics: admin update" on public.topics;
create policy "topics: admin update" on public.topics
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "topics: admin delete" on public.topics;
create policy "topics: admin delete" on public.topics
  for delete to authenticated using (public.is_admin());

-- lecture_requests: 본인 요청만 조회·작성·수정, 강사는 전체. 삭제는 강사만(요청자는 '취소')
drop policy if exists "requests: read own or admin" on public.lecture_requests;
create policy "requests: read own or admin" on public.lecture_requests
  for select to authenticated
  using (requester_id = auth.uid() or public.is_admin());

drop policy if exists "requests: create own" on public.lecture_requests;
create policy "requests: create own" on public.lecture_requests
  for insert to authenticated
  with check (requester_id = auth.uid());

drop policy if exists "requests: update own or admin" on public.lecture_requests;
create policy "requests: update own or admin" on public.lecture_requests
  for update to authenticated
  using (requester_id = auth.uid() or public.is_admin())
  with check (requester_id = auth.uid() or public.is_admin());

drop policy if exists "requests: admin delete" on public.lecture_requests;
create policy "requests: admin delete" on public.lecture_requests
  for delete to authenticated using (public.is_admin());

-- =========================================================
-- 6. 이미 확정된 강의 일정 (누구나 조회, 날짜·시간만 공개 — 기관명·연락처는 숨김)
--    반환 칸이 바뀌어 create or replace로는 고칠 수 없으므로 지우고 다시 만든다(권한은 8번에서 다시 준다).
-- =========================================================
drop function if exists public.list_booked_dates();
create function public.list_booked_dates()
returns table (booked_date date, start_time time, end_time time)
language sql stable security definer set search_path = public
as $$
  select confirmed_date, confirmed_start, confirmed_end
  from public.lecture_requests
  where status = 'accepted'
    and confirmed_date >= (now() at time zone 'Asia/Seoul')::date
  order by 1, 2;
$$;

-- =========================================================
-- 7. 테이블 접근 권한 (Data API용). 꼭 필요한 만큼만 열고, 행 단위 제한은 위 RLS가 맡는다.
--    프로젝트를 만들 때 "Grant API access to new tables automatically"를 껐어도 동작하도록 직접 준다.
-- =========================================================
grant usage on schema public to anon, authenticated;
grant select                         on public.topics           to anon;
grant select, insert, update, delete on public.topics           to authenticated;
grant select                         on public.profiles         to authenticated;
grant select, insert, update, delete on public.lecture_requests to authenticated;
-- anon(비로그인)은 lecture_requests·profiles에 아무 권한도 없다

-- =========================================================
-- 8. 함수 실행 권한
-- =========================================================
revoke execute on function public.list_booked_dates() from public;
grant  execute on function public.list_booked_dates() to anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- =========================================================
-- 강사(관리자) 지정 — 대시보드 Authentication → Users → Add user로 강사 계정을 만든 뒤 한 번 실행
-- update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'teacher@example.com');
-- =========================================================
