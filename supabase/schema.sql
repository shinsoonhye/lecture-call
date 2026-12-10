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
  topic_id       uuid references public.topics(id) on delete set null,   -- null = 기타/맞춤 주제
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
  admin_note     text check (char_length(admin_note) <= 1000),   -- 강사 답변(요청자에게 보임)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint location_required check (format = 'online' or char_length(location) > 0),        -- 오프라인이면 장소 필수
  constraint confirmed_date_required check (status <> 'accepted' or confirmed_date is not null), -- 수락하면 확정일 필수
  constraint alt_date_differs check (alt_date is null or alt_date <> preferred_date)             -- 대체일은 희망일과 다른 날
);

-- 이미 만들어진 테이블에도 같은 제약을 넣는다(여러 번 실행해도 안전)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'alt_date_differs') then
    alter table public.lecture_requests
      add constraint alt_date_differs check (alt_date is null or alt_date <> preferred_date);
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
    -- 요청자는 상태·답변·확정일을 정할 수 없다
    new.status := 'pending';
    new.admin_note := null;
    new.confirmed_date := null;
    if new.preferred_date < v_today or (new.alt_date is not null and new.alt_date < v_today) then
      raise exception 'DATE_IN_PAST';
    end if;
    -- 이미 확정(수락)된 날짜로는 요청할 수 없다
    if exists (select 1 from public.lecture_requests
               where status = 'accepted' and confirmed_date in (new.preferred_date, new.alt_date)) then
      raise exception 'BOOKED_DATE';
    end if;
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
  if public.is_admin() then return new; end if;

  -- 요청자: 접수(pending) 상태에서만 수정·취소 가능, 상태는 pending 또는 canceled로만
  if old.status <> 'pending' then
    raise exception 'REQUEST_LOCKED';
  end if;
  if new.status not in ('pending', 'canceled')
     or new.admin_note is distinct from old.admin_note
     or new.confirmed_date is distinct from old.confirmed_date then
    raise exception 'FORBIDDEN_CHANGE';
  end if;
  if new.status = 'pending'
     and (new.preferred_date < v_today or (new.alt_date is not null and new.alt_date < v_today)) then
    raise exception 'DATE_IN_PAST';
  end if;
  if new.status = 'pending'
     and exists (select 1 from public.lecture_requests
                 where id <> new.id and status = 'accepted'
                   and confirmed_date in (new.preferred_date, new.alt_date)) then
    raise exception 'BOOKED_DATE';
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
-- 6. 이미 확정된 날짜 (누구나 조회, 날짜만 공개 — 기관명·연락처는 숨김)
-- =========================================================
create or replace function public.list_booked_dates()
returns table (booked_date date)
language sql stable security definer set search_path = public
as $$
  select distinct confirmed_date
  from public.lecture_requests
  where status = 'accepted'
    and confirmed_date >= (now() at time zone 'Asia/Seoul')::date
  order by 1;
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
