# CLAUDE.md — 강의 요청(LectureCall)

@AGENTS.md

이 파일은 Claude Code가 매 작업 전에 읽는 프로젝트 규칙집이다. 기획은 `IDEA.md`, DB는 `supabase/schema.sql`이 기준이다.

## 프로젝트 한 줄
일반인(기관·회사·모임 담당자)이 IT 강사에게 강의를 요청하고, 강사가 검토·수락·거절·답변하는 웹앱. 대학원 기말 과제로 12/18까지 Vercel에 배포한다.

## 기술 스택 (바꾸지 말 것)
- Next.js 16 App Router + TypeScript(strict) + Tailwind CSS. 버전별 변경점은 AGENTS.md가 안내하는 `node_modules/next/dist/docs`를 먼저 확인한다
- Supabase: Postgres, Auth, RLS
  - 요청자: 이메일 6자리 인증코드(`signInWithOtp` + `verifyOtp`) 또는 카카오(`signInWithOAuth`)
  - 강사: 이메일+비밀번호(`signInWithPassword`). 회원가입 화면은 만들지 않는다
- 패키지: `@supabase/supabase-js`, `@supabase/ssr` 외의 새 패키지는 설치 전에 사용자에게 묻는다
- 배포: Vercel (main 브랜치 push → 자동 배포)

## 폴더 구조
```
app/
  page.tsx                     소개 + 주제 목록(+ 맞춤 강의 카드) + 확정된 강의 일정
  topics/[id]/page.tsx         주제 상세
  login/page.tsx               요청자 로그인 (이메일 코드 + 설정 시 카카오 버튼)
  admin/login/page.tsx         강사 로그인 (비밀번호)
  auth/callback/route.ts       카카오 로그인 후 돌아오는 곳 (code → 세션 교환)
  request/new/page.tsx         요청서 작성
  me/page.tsx                  내 요청 목록
  me/requests/[id]/page.tsx    내 요청 상세·수정·취소
  admin/page.tsx               요청 목록 (강사)
  admin/requests/[id]/page.tsx 요청 처리 (강사)
  admin/topics/page.tsx        주제 관리 (강사)
  api/                         서버 로직 (Route Handlers)
lib/
  supabase/server.ts           서버용 클라이언트 (@supabase/ssr, 쿠키)
  supabase/client.ts           브라우저용 클라이언트 (로그인·로그아웃에만 사용)
  validate.ts                  입력 검증 함수 모음
  errors.ts                    DB 오류 → 한국어 메시지·상태 코드 변환
  labels.ts                    상태·방식 코드 → 한국어 표시 (pending → 접수 등)
  dates.ts                     한국 시간 기준 오늘, YYYY-MM-DD 변환, 달력용 날짜 계산
components/
  MonthCalendar.tsx            월간 달력 (지난 날 막기, 확정 강의 시간 표시, 희망일·대체일 선택)
proxy.ts                       세션 갱신 (Next.js 16부터 middleware.ts → proxy.ts로 이름이 바뀜)
supabase/schema.sql            테이블·RLS·트리거·함수 (SQL Editor에서 실행)
supabase/migrate-confirmed-time.sql  기존 DB에 확정 시간 칸 추가 (schema.sql보다 먼저 한 번)
docs/AI_LOG.md                 AI 활용 기록
```

## API 목록 (화면은 데이터를 반드시 이 API로만 바꾼다)
| 메서드·경로 | 하는 일 | 권한 |
|---|---|---|
| GET `/api/topics` | 공개 주제 목록. `?all=1`이면 숨김 포함(강사만, 아니면 401/403) | 누구나 |
| POST `/api/topics` | 주제 등록 | 강사 |
| PATCH `/api/topics/[id]` | 주제 수정·숨김 | 강사 |
| DELETE `/api/topics/[id]` | 주제 삭제 | 강사 |
| GET `/api/booked-dates` | 확정된 강의 일정 `{ slots: [{ date, start, end }] }` (`rpc('list_booked_dates')`, 날짜·시간만) | 누구나 |
| POST `/api/requests` | 강의 요청 작성 | 로그인 |
| GET `/api/requests` | 요청 목록 (요청자: 내 것 / 강사: 전체, `?status=` 필터) | 로그인 |
| GET `/api/requests/[id]` | 요청 상세 | 본인·강사 |
| PATCH `/api/requests/[id]` | 요청자: 내용 수정·취소 / 강사: 상태·확정일·시작·종료 시간·답변 | 본인·강사 |
| DELETE `/api/requests/[id]` | 요청 삭제 | 강사 |

## 반드시 지킬 규칙
1. **비밀키**: `service_role` / `sb_secret_` 키는 이 프로젝트에서 쓰지 않는다. 브라우저에 노출돼도 되는 URL·anon(publishable) 키만 `.env.local`(양식은 `env.example`)과 Vercel 환경변수에 둔다. 코드에 키나 Supabase URL을 직접 쓰지 않는다.
2. **권한은 DB가 최종 판단**: API에서 로그인·역할을 확인하되, 같은 규칙이 RLS와 `guard_lecture_request` 트리거에도 있다. RLS를 끄거나 우회하는 코드를 만들지 않는다.
3. **요청자가 정할 수 없는 값**: `requester_id`는 서버에서 `user.id`로 채운다. 요청자가 보낸 `status`(pending/canceled 외), `admin_note`, `confirmed_date`·`confirmed_start`·`confirmed_end`는 API에서 무시하거나 400으로 거부한다(트리거도 막는다).
4. **입력 검증은 두 번**: 화면에서 1차(사용자 안내용), API에서 2차(`lib/validate.ts`). 길이·형식 제한은 schema.sql의 check 조건과 같게 맞춘다. 날짜는 `YYYY-MM-DD`, 한국 시간 기준 오늘 이후.
5. **오류 응답 형식**: `{ error: "한국어 메시지" }` + 상태 코드(400 검증, 401 로그인 필요, 403 권한 없음, 404 없음, 409 상태 충돌, 429 요청 과다, 500 기타). 400 검증 실패는 칸별 안내용으로 `fields: { 칸: "한국어 메시지" }`를 함께 보낼 수 있다(메시지는 코드에 고정된 문구만, 사용자 입력·DB 원문은 넣지 않음). DB 원문 오류를 사용자에게 그대로 보여 주지 않는다.
6. **개인정보**: 요청의 연락처·기관명은 본인과 강사만 본다. 공개 화면에는 확정된 강의의 **날짜와 시간만** 보여 준다. 테스트 데이터에 실명·실제 전화번호를 쓰지 않는다(예: 010-0000-0000).
7. **UI**: 모든 문구는 한국어. 상태는 색 배지로(접수·검토 중·수락·거절·취소·완료). 모바일 우선 반응형. 로딩·빈 목록·오류 상태를 항상 보여 준다. 색과 버튼 스타일은 한 가지 체계를 유지한다.
8. 작게 만들고 바로 확인한다. 한 번에 화면 하나 또는 API 하나씩.

## 로그인 구현 규칙
- **이메일 코드**: 1단계 `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })` → 2단계 6자리 입력 → `supabase.auth.verifyOtp({ email, token, type: 'email' })`. 링크가 아니라 **코드**를 입력받는다. 재전송 버튼은 60초 뒤 활성화.
- **카카오**: `signInWithOAuth({ provider: 'kakao', options: { redirectTo: `${origin}/auth/callback?next=...`, scopes: 'profile_nickname' } })`. 개인 개발자 앱은 이메일 동의(account_email)를 받을 수 없으므로 scope에 넣지 않는다. 버튼은 환경변수 `NEXT_PUBLIC_KAKAO_ENABLED`가 `true`일 때만 보인다(없으면 숨김).
- **`/auth/callback`**: `exchangeCodeForSession(code)` 후 `next`로 이동. `next`는 `/`로 시작하는 앱 내부 경로만 허용(외부 주소로의 이동 금지).
- 로그인 후에는 원래 가려던 화면(예: 요청서)으로 돌아간다.
- 요청자 이메일이 없을 수 있다(카카오). 연락은 요청서의 담당자·연락처 칸을 쓴다.

## 달력 (components/MonthCalendar.tsx)
- 추가 패키지 없이 Tailwind로 만든다. 월 이동(이전/다음), 오늘 표시, 일~토 7칸 격자.
- 지난 날짜는 회색으로 표시하고 누를 수 없다.
- 강의는 하루에 여러 건(오전·오후) 가능하다. `/api/booked-dates`의 확정 일정은 그날 칸에 `10:00~13:00`처럼 **시간만** 표시하고(여러 건이면 여러 줄), 그날도 선택할 수 있다. 시간 겹침은 강사가 수락할 때 막는다(API 409 + DB 제약 `no_overlapping_lectures`).
- 요청서에서는 첫 클릭 = 희망일, 두 번째 클릭 = 대체일, 같은 날을 다시 누르면 해제. 선택한 날짜는 달력 아래에 글자로도 보여 준다.
- 날짜는 한국 시간 기준 `YYYY-MM-DD` 문자열로 다룬다(`new Date()`의 UTC 변환 때문에 하루 밀리는 실수 주의).
- 모바일에서 한 칸이 손가락으로 누를 만큼 크게(최소 40px). 키보드로도 선택 가능하게 button 요소를 쓴다.
- 첫 화면(`/`)과 강사 요청 상세(확정일 선택)에서도 같은 컴포넌트를 재사용한다.

## DB 오류 코드 → 응답 (lib/errors.ts)
| DB 오류 | 상태 | 메시지 |
|---|---|---|
| `DATE_IN_PAST` | 400 | 희망 날짜는 오늘 이후로 선택해 주세요. |
| `location_required` 제약 위반 | 400 | 오프라인·혼합 강의는 장소를 입력해 주세요. |
| `confirmed_date_required` 제약 위반 | 400 | 수락하려면 확정 날짜를 입력해 주세요. |
| `confirmed_time_required` 제약 위반 | 400 | 수락하려면 시작·종료 시간을 입력해 주세요. |
| `confirmed_time_order` 제약 위반 | 400 | 종료 시간은 시작 시간보다 늦어야 합니다. |
| `confirmed_only_when_scheduled` 제약 위반 | 400 | 수락·완료가 아닌 요청에는 확정 일정을 둘 수 없습니다. |
| `alt_date_differs` 제약 위반 | 400 | 대체 날짜는 희망 날짜와 다른 날로 선택해 주세요. |
| 시간 겹침 제외 제약(`no_overlapping_lectures`, `23P01`) | 409 | 이 시간에 이미 확정된 다른 강의가 있습니다. 달력에 표시된 시간을 피해 주세요. |
| 주제 삭제 시 FK restrict 위반(`23503`, 주제 삭제 API에서만) | 409 | 이 주제로 들어온 요청이 있어 삭제할 수 없습니다. 숨김을 사용해 주세요. |
| 그 밖의 check 제약 위반(`23514`) | 400 | 입력값을 확인해 주세요. |
| `TOO_MANY_OPEN_REQUESTS` | 429 | 처리 중인 요청이 5건이라 더 요청할 수 없습니다. |
| `REQUEST_LOCKED` | 409 | 강사가 검토를 시작한 요청은 수정·취소할 수 없습니다. |
| `FORBIDDEN_CHANGE`, RLS 위반(`42501`) | 403 | 권한이 없습니다. |
| update/delete 결과 0행 | 404 | 요청을 찾을 수 없습니다. |

## 작업 방식
- 새 기능은 Plan 모드로 계획을 먼저 보여 주고 승인 후 구현한다.
- 코드 수정 후 `npm run build`가 통과해야 완료다. 실패하면 원인 → 수정 → 재실행. **같은 오류로 3회 연속 실패하면 멈추고** 상황을 요약해 사용자에게 묻는다.
- 새 API를 만들 때는 `api-route` 스킬을 따른다.
- 기능 하나를 끝내면 `security-reviewer` 서브에이전트에게 검토를 맡기고, 지적 사항을 사용자에게 보여 준 뒤 고친다.
- 의미 있는 AI 작업(잘된 것, 기대와 달랐던 것, 사람이 고친 것)이 끝나면 `ai-log` 스킬로 `docs/AI_LOG.md`에 기록한다.
- 파일을 저장할 때마다 훅(`.claude/hooks/check-secrets.mjs`)이 키 노출을 검사한다. 훅이 막으면 키를 지우고 환경변수로 옮긴다.

## 커밋 규칙
- 형식: `종류: 무엇을 했는지` (한국어 가능). 종류는 feat / fix / docs / chore / refactor
- 예: `feat: 강의 요청서 작성 API와 입력 검증 추가`
- "update", "수정" 한 단어 커밋 금지. push 전 `npm run build` 통과 필수.
- 커밋·push는 사용자가 요청할 때만 한다.

## 완료 기준 (Definition of Done)
- [ ] 배포 URL에서 이메일 코드 로그인이 된다
- (선택) 카카오 로그인: 설정 시 동작, 이번 제출은 이메일 코드만
- [ ] 로그인 → 달력에서 날짜 선택 → 요청서 작성 → 내 요청 확인 → 수정 → 취소가 오류 없이 된다
- [ ] 달력에서 지난 날짜는 선택할 수 없고, 확정된 강의는 그날 칸에 시간만 보인다
- [ ] 강사 계정으로 주제 등록·수정·숨김·삭제, 요청 상태 변경·확정일과 시간·답변·삭제가 된다(같은 날 시간이 겹치면 수락 거부)
- [ ] 강사가 수락하면 요청자 화면에 상태와 답변이, 첫 화면에 확정 날짜가 보인다
- [ ] 로그인 안 함, 강사 아님, 지난 날짜, 장소 누락, 검토 시작 후 수정이 각각 한국어 메시지로 거부된다
- [ ] 저장소에 키가 없고 `.env*`가 .gitignore에 있다
- [ ] README에 주제, 실행 방법, 배포 URL, 사용 기술, AI 활용 기록 링크가 있다

## 주의 (자주 틀리는 곳)
- `@supabase/ssr`의 `createServerClient`는 Next.js 버전에 맞는 `cookies()` 사용법을 따른다(최신 Next.js에서는 `await cookies()`). 동적 경로의 `params`도 `await` 한다.
- 이메일 코드가 안 오면: Supabase 기본 메일 서버는 팀원에게만, 시간당 2통만 보낸다. Custom SMTP(Gmail 앱 비밀번호)가 켜져 있는지, 메일 템플릿에 `{{ .Token }}`이 있는지 확인한다(START.md 1단계).
- 카카오 KOE205 오류 = scope에 account_email이 들어감. KOE006 오류 = 카카오 개발자 사이트의 Redirect URI가 `https://<프로젝트>.supabase.co/auth/v1/callback`과 다름.
- 배포 후 Supabase Authentication → URL Configuration의 Site URL을 Vercel 주소로 바꾸고, Redirect URLs에 `http://localhost:3000/**`와 `https://<vercel주소>/**`를 넣는다.
- 강사 계정은 대시보드 Authentication → Users → Add user(비밀번호, Auto Confirm)로 만들고 SQL Editor에서 `update profiles set role='admin' ...`으로 지정한다(앱에서 역할을 바꾸는 기능은 만들지 않는다).
- Supabase는 RLS로 막힌 update/delete를 오류 없이 0행으로 돌려준다. `.select()`를 붙여 결과 행 수를 확인한다.
