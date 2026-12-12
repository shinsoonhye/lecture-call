# AI 활용 기록 — 강의 요청(LectureCall)

> 답안지 6장 근거 문서. 작업 기록은 `ai-log` 스킬로 추가한다.

## 1. 선택한 AI 기능과 이유

| 기능 | 파일 | 왜 골랐나 (이 프로젝트와의 연결) |
|---|---|---|
| CLAUDE.md | `CLAUDE.md` | 요청자/강사 두 역할, API 10개, 상태 흐름·수정 가능 조건처럼 "매번 지켜야 하는 규칙"이 많다. 대화마다 다시 설명하지 않도록 스택·폴더·권한 표·오류 형식·커밋 규칙을 고정했다. <br><br>소감: 처음에 CLAUDE.md에 기술 스택, 권한 규칙, 오류 메시지 형식, 커밋 규칙을 적어 두었더니, 대화를 새로 시작해도 Claude가 같은 규칙으로 작업해서 매번 설명할 필요가 없었다. 특히 '버전별 변경점은 AGENTS.md를 먼저 확인하라'는 한 줄 덕분에 Next.js 16의 바뀐 점(cacheComponents)을 Claude가 미리 확인해 첫 빌드 오류를 피했다. 다만 화면 상태가 보존되는 문제처럼 미리 찾지 못한 것은 직접 테스트하며 찾아야 했다. 설계가 바뀔 때(오전·오후 강의 허용 등)마다 CLAUDE.md도 함께 고치게 해서 규칙과 코드가 어긋나지 않게 유지할 수 있었다. |
| 스킬 | `.claude/skills/api-route`, `.claude/skills/ai-log` | API를 10개 만들어야 하고, 모두 같은 순서(인증→권한→검증→DB→오류 변환)를 따라야 한다. 반복 작업이라 스킬로 묶었다. AI 기록도 매번 같은 형식이 필요해 스킬로 만들었다. |
| 서브에이전트 | `.claude/agents/security-reviewer.md` | 요청서에는 기관명·연락처가 들어가므로 "남의 요청을 볼 수 없음", "요청자는 스스로 수락 처리를 못 함"이 핵심이다. 만든 AI가 스스로 검토하면 놓치기 쉬워 검토 역할을 분리하고, 도구를 Read/Grep/Glob으로 제한해 코드를 못 고치게 했다. |
| 훅 | `.claude/settings.json`, `.claude/hooks/check-secrets.mjs` | 키 노출은 -5점이고 한 번 push되면 되돌리기 어렵다. 사람이 매번 확인하는 대신 저장할 때마다 자동 검사·기록되게 했다. |

### 선택하지 않은 기능
- 플러그인: 혼자 쓰는 한 프로젝트라 스킬·에이전트·훅을 다른 곳에 배포할 일이 없다.
- 멀티에이전트: 앱 규모(화면 9개, 테이블 3개)가 작아 역할을 여러 에이전트로 나누면 조율 비용이 더 크다. 검토 하나만 분리하면 충분했다.

## 2. 기능별 사용 횟수
(Claude Code 세션 기록의 실제 호출 수를 센 값)

| 기능 | 횟수 | 비고 |
|---|---|---|
| api-route 스킬 | 2 (+1) | 2단계 GET /api/topics, GET /api/booked-dates / 3단계 POST·GET /api/requests, GET·PATCH /api/requests/[id]. (+1)은 4단계 강사 API 5개로, 스킬을 호출하지 않고 SKILL.md를 읽고 그 순서를 따름 |
| ai-log 스킬 | 11 (+2) | 1단계 기록, 자동 로그아웃 → 버튼 방식 결정, 수동 테스트·코드 길이·dev 오류, 2단계, 2단계 수동 테스트·헤더 로그인 개선, 3단계, 두 번째 요청서 멈춤 버그, 3단계 수동 테스트·백그라운드 서버, 4단계 설계 변경·검토·남은 서버 프로세스, 사람의 DB 사전 검증, 4단계 수동 테스트. (+2)는 스킬을 호출하지 않고 SKILL.md 형식대로 적은 12/12 기록: 확정 시간 24시간제 선택 상자, 선택 상자·휴대폰 폭 수동 확인 |
| security-reviewer | 4 | 1단계 로그인 검토(낮음 3건), 2단계 검토(낮음 4건), 3단계 검토(중간 1건·낮음 5건), 4단계 검토(중간 1건·낮음 7건) |
| Plan 모드 | 4 | 1~4단계를 시작할 때마다 계획을 먼저 보고 승인 |
| 훅 실행 / 막은 횟수 | 115 / 0 | 실행 횟수는 `.claude/logs/edits.log`의 줄 수(12/12 기준). Bash(node 스크립트)로 고친 파일은 훅을 거치지 않음 |

## 3. 작업 기록
(아래에 ai-log 스킬로 추가)

### [2026-12-06] 1단계: Supabase 클라이언트·세션 갱신·요청자/강사 로그인 구현
- 분류: 잘된 사례 (+ 서브에이전트 검토로 AI가 스스로 고친 부분 포함)
- 사용한 기능: Plan 모드, CLAUDE.md, 서브에이전트(security-reviewer), 스킬(ai-log), 훅(저장 시 키 검사 — 막힌 일 없음)
- 프롬프트 요지: "IDEA.md와 CLAUDE.md, supabase/schema.sql을 읽고 Plan 모드로 강의 요청 앱 MVP 전체 구현 계획을 제시해 줘 … 승인하면 오늘은 ①만 진행해."
- AI 결과: 4단계 전체 계획을 만든 뒤 승인받아 ①을 구현. `lib/supabase/{env,server,client}.ts`, `proxy.ts`, `lib/auth.ts`(getSessionUser·requireUser·requireAdmin), `lib/safe-next.ts`, `lib/auth-errors.ts`, `app/auth/callback/route.ts`, `app/login/*`(이메일 6자리 코드 + 60초 재전송 + 카카오 버튼), `app/admin/login/*`, `app/admin/page.tsx`·`app/me/page.tsx`(자리 화면), `components/SiteHeader.tsx`·`LogoutButton.tsx`, `app/layout.tsx`·`globals.css`·`page.tsx` 정리
- 문제·판단:
  - 잘된 점: 코드를 쓰기 전에 `next.config.ts`의 `cacheComponents: true`와 Next 16 문서(blocking-route)를 확인했다. 쿠키를 읽는 부분을 모두 `<Suspense>` 안에 두어 첫 `npm run build`가 바로 통과했다. 실행 서버에 curl로 `/auth/callback?code=x&next=//evil.com`을 보내 외부로 이동하지 않고 `/login?error=callback`으로 가는 것을 확인했다. 비로그인으로 `/me`, `/admin`에 들어가면 각각 `/login?next=/me`, `/admin/login`으로 이동하는 것도 확인했다.
  - 기대와 달랐던 점: (1) `server-only` 패키지가 설치되어 있지 않아 import를 뺐다(새 패키지 설치 금지 규칙). (2) Tailwind v4에서는 `@layer components` 클래스를 `@apply`로 재사용할 수 없다고 판단해, 빌드 전에 `@utility`로 바꿨다(오류를 실제로 확인하지는 않음). (3) 카카오가 꺼져 있으면 Supabase가 영어 JSON 오류 화면을 띄운다. 그래서 이동 전에 주소를 먼저 확인해 한국어로 안내하게 했다.
  - security-reviewer 지적(높음·중간 0건, 낮음 3건): ① `proxy.ts` matcher 정규식의 역슬래시가 하나 빠져 `\.`이 아무 문자에나 맞음 ② `/admin/login?error=not_admin` 링크만 열어도 누구든 로그아웃됨(로그아웃 CSRF) ③ 코드 입력은 6~8자리를 받는데 규칙은 6자리. 그 밖에 "Supabase Kakao provider가 account_email scope를 자동으로 붙일 수 있다"는 추측도 있었다. 카카오 설정 후 실제 동의 화면에서 확인해야 한다.
- 수정: AI가 지적 3건을 고쳤다. ① 역슬래시 두 개로 고침 ② 서버(`AdminLoginGate`)가 "로그인했지만 강사 아님"을 확인한 경우에만 로그아웃하도록 바꿈 ③ 6자리로 통일. 고친 뒤 `npm run build`와 `npm run lint`가 통과했다.
- 근거: 커밋 `8a4e468` (파일: `proxy.ts`, `app/admin/login/page.tsx`, `app/admin/login/AdminLoginForm.tsx`, `app/login/LoginForm.tsx`)

### [2026-12-06] 강사 아닌 계정의 자동 로그아웃 → "버튼을 눌렀을 때만 로그아웃"으로 변경
- 분류: 사람이 직접 판단한 사례 (양식의 "사람이 직접 고친 사례"에 해당. 방향은 사람이 정했고 코드는 AI가 고침)
- 사용한 기능: 서브에이전트(security-reviewer) 지적 후속, 스킬(ai-log), CLAUDE.md(build 통과 규칙)
- 프롬프트 요지: (1) "security-reviewer가 지적한 내용과 네가 실제로 고친 것을 표로 정리해서 보여 줘 … 고치지 않은 것이 있으면 그 이유까지." (2) "버튼을 눌렀을 때만 로그아웃하는 방식으로 바꿔 줘. 바꾼 뒤 build 확인하고, 이 결정을 ai-log에 '사람이 직접 판단한 사례'로 기록해 줘."
- AI 결과: 강사가 아닌 계정으로 로그인된 상태면 `/admin/login`에 "이 계정은 강사 계정이 아니라 관리 화면을 쓸 수 없습니다" 안내와 함께 [로그아웃하고 강사로 로그인]·[내 요청으로 돌아가기] 버튼을 보여 준다. 로그아웃은 첫 번째 버튼을 눌렀을 때만 하고, 로그아웃한 뒤에는 `?error=not_admin`을 지운 `/admin/login`으로 이동한다. 바뀐 파일:
  - `app/admin/login/NonAdminNotice.tsx`(새로 만듦)
  - `app/admin/login/page.tsx`: 서버가 세션을 보고 강사·강사 아님·비로그인에 따라 다른 화면을 보여 줌
  - `app/admin/login/AdminLoginForm.tsx`: 자동 로그아웃(`useEffect`)과 `useSearchParams`를 지움
- 문제·판단: security-reviewer가 "`?error=not_admin` 링크만으로 남을 로그아웃시킬 수 있다(로그아웃 CSRF)"고 지적했다. AI는 서버가 "로그인했지만 강사 아님"을 확인할 때만 자동으로 로그아웃하도록 고쳤다. 그러면서 "일반 요청자가 `/admin/login`을 열기만 해도 로그아웃된다"는 부작용을 사용자에게 알리고 선택을 물었다. 사람은 사용자가 모르는 사이에 로그아웃되지 않도록 명시적인 버튼 방식을 골랐다.
- 수정: 방향은 사람이 정하고, AI가 위 3개 파일을 고쳤다. `npm run build`와 `npm run lint`가 통과했다. 실제 계정으로 화면 흐름을 확인하는 것은 아직 하지 않았다(일반 요청자로 로그인 → `/admin` 접근 → 안내와 버튼 확인 예정).
- 근거: 커밋 `8a4e468` (파일: `app/admin/login/NonAdminNotice.tsx`, `app/admin/login/page.tsx`, `app/admin/login/AdminLoginForm.tsx`)

### [2026-12-06] 1단계 수동 테스트 — 이메일 코드 로그인·요청자 /admin 차단·강사 로그인 성공
- 분류: 잘된 사례
- 사용한 기능: CLAUDE.md(완료 기준), 스킬(ai-log)
- 프롬프트 요지: "오늘 수동 테스트 결과를 ai-log에 기록해 줘: 이메일 코드 로그인·요청자의 /admin 차단·강사 로그인 모두 성공."
- AI 결과: 1단계에서 만든 `/login`, `/admin/login`, `/admin`, `lib/auth.ts`의 `requireAdmin()`
- 문제·판단: 사람이 `npm run dev`에서 직접 확인했다.
  - 이메일 6자리 코드 로그인 성공(아래 코드 길이 문제를 해결한 뒤)
  - 일반 요청자 계정은 `/admin`에 들어가지 못함
  - 강사 계정은 이메일+비밀번호로 로그인해 `/admin`에 들어감
  - 카카오 로그인은 아직 설정 전이라 테스트하지 않았다.
- 수정: 없음
- 근거: 커밋 `8a4e468` (테스트한 코드)

### [2026-12-06] Supabase 인증 코드 길이(8자리)와 앱 입력칸(6자리)이 달라 로그인 실패
- 분류: 기대와 달랐던 사례 (사람이 설정을 바꿔 해결)
- 사용한 기능: 서브에이전트(security-reviewer), CLAUDE.md(로그인 구현 규칙: "6자리 입력")
- 프롬프트 요지: "기대와 달랐던 사례로 'Supabase 기본 코드 길이 8자리와 앱 입력칸 6자리가 달라 로그인 실패 → 사람이 Supabase 설정을 6자리로 바꿔 해결'"
- AI 결과: 처음 만든 `app/login/LoginForm.tsx`는 6~8자리를 받았다. security-reviewer가 "CLAUDE.md 규칙(6자리)과 다르다"고 지적했고, AI가 6자리만 받도록 고쳤다. AI는 완료 보고에서 "Supabase의 OTP 길이가 6인지 확인해 달라, 8이면 입력할 수 없다"고 안내했다.
- 문제·판단: 이 Supabase 프로젝트의 기본 코드 길이는 8자리였다. 그래서 6자리 입력칸으로는 로그인할 수 없었다. AI가 가능성은 미리 안내했지만, 코드는 규칙에 맞춰 6자리로 좁혀 둔 상태였다. "CLAUDE.md 규칙"과 "실제 외부 서비스 설정"이 어긋날 수 있다는 점은 사람이 실제로 로그인해 봐야 드러났다.
- 수정: 사람이 Supabase 대시보드에서 이메일 OTP 길이를 6자리로 바꿔 해결했다. 코드는 바꾸지 않았다.
- 근거: Supabase 대시보드 설정(저장소 밖), `app/login/LoginForm.tsx`

### [2026-12-06] 사람이 찾은 문제 2건: 첫 화면의 로그인 버튼, dev의 `Date.now()` 사전 렌더링 오류
- 분류: 사람이 직접 고친 사례 (문제는 사람이 찾았고, 두 번째 문제는 AI가 고침)
- 사용한 기능: CLAUDE.md(build 통과 규칙, AGENTS.md의 Next.js 문서 확인 규칙), 스킬(ai-log)
- 프롬프트 요지: "npm run dev 터미널에 'blocking-prerender-current-time' 오류가 나왔어(app/layout.tsx 30행 SiteHeader 근처, footer도 의심). 원인을 찾아 고치고 npm run build로 확인해 줘."
- AI 결과:
  1. **첫 화면 버튼**: 로그인한 상태에서도 `/`에 '로그인하고 시작하기' 버튼이 보인다. 사람이 발견했고, 2단계(첫 화면 완성)에서 고치기로 했다. 이번에는 고치지 않았다.
  2. **dev 오류**: `/`, `/admin`, `/admin/login`에서 "Next.js encountered the unstable value `Date.now()` while prerendering" 오류가 났다. AI가 `lib/supabase/server.ts`의 `createClient()` 맨 앞에 `await connection()`을 넣었다.
- 문제·판단:
  - footer는 고정 문구라 원인이 아니었다. 우리 코드(app·components·lib)에도 `Date`를 쓰는 곳이 없었다.
  - AI는 사람이 띄운 dev 서버의 로그(`.next/dev/logs/next-development.log`)를 읽었다. 가짜 세션 쿠키를 붙여 요청하면 오류가 나고, 쿠키가 없으면 나지 않는 것을 확인했다.
  - 원인: cacheComponents가 쿠키를 가진 채 미리 렌더링할 때, supabase-js의 `getUser()`가 세션 만료를 `Date.now()`로 검사한다(`@supabase/auth-js`의 GoTrueClient). 그래서 `SiteHeader`가 있는 모든 화면에서 이 오류가 날 수 있었다.
  - 1단계 build는 처음부터 통과했다. 이 문제는 build로 드러나지 않고 로그인한 상태의 dev에서만 보였다.
- 수정: AI가 Next.js 문서(`blocking-prerender-current-time.md`, `connection.md`)의 방법대로 Supabase 서버 클라이언트를 만들기 전에 `await connection()`을 기다리게 했다. Supabase를 쓰는 서버 코드는 사용자별 데이터라 실제 요청 시점에 실행되는 것이 맞다.
  - 확인: 고친 뒤 같은 가짜 쿠키로 `/`, `/login`, `/admin`, `/admin/login`, `/me`를 요청했고 새 오류는 0건이었다. `npm run build`와 `npm run lint`도 통과했다.
- 근거: 커밋 `8a4e468` (파일: `lib/supabase/server.ts`)

### [2026-12-07] 2단계: 주제 목록·상세, 확정일 달력, 첫 화면(로그인 상태별 버튼)
- 분류: 잘된 사례
- 사용한 기능: Plan 모드, CLAUDE.md, 스킬(api-route, ai-log), 서브에이전트(security-reviewer)
- 프롬프트 요지: "계획의 ② 주제·달력·첫 화면을 진행하려고 해. 진행 계획을 먼저 보여 줘. 추가로: 어제 찾은 문제(로그인 상태인데 첫 화면에 '로그인하고 시작하기' 버튼이 보임)도 고쳐서, 로그인 상태면 '강의 요청서 쓰기' 버튼(②에서는 /request/new 자리만)으로 바꿔 줘."
- AI 결과:
  - lib: `lib/dates.ts`(한국 시간 오늘, 달력 격자), `lib/errors.ts`, `lib/validate.ts`(`isUuid`), `lib/labels.ts`, `lib/data/topics.ts`(화면과 API가 같이 쓰는 조회 함수)
  - API: `GET /api/topics`(`?all=1`은 강사만), `GET /api/booked-dates`
  - 컴포넌트: `components/MonthCalendar.tsx`(view·pick2·pick1 모드), `components/TopicCard.tsx`
  - 화면: `app/page.tsx`, `app/topics/[id]/page.tsx`·`not-found.tsx`, `app/request/new/page.tsx`(자리 화면)
  - CLAUDE.md의 API 표 설명 2줄을 실제 동작에 맞게 고침
- 문제·판단:
  - 잘된 점 1: ①의 dev 오류에서 배운 것을 계획 단계에서 반영했다. 클라이언트 달력이 렌더링 중에 `new Date()`를 부르면 같은 계열의 오류(`blocking-prerender-current-time-client`)가 난다는 것을 Next 문서로 미리 확인했다. 그래서 "오늘"은 서버가 요청 시점에 한국 시간으로 계산해 `today` prop으로 넘기게 했고, build는 단계마다 한 번에 통과했다.
  - 잘된 점 2: dev 서버에서 비로그인과 가짜 세션 쿠키 두 경우로 7개 경로를 요청했고 `blocking-prerender` 오류는 0건이었다. 첫 화면 버튼은 버튼 영역만 Suspense 안의 `HomeActions`로 떼어 냈다. 비로그인이면 [로그인하고 시작하기](`/login?next=/request/new`), 요청자면 [강의 요청서 쓰기]·[내 요청 보기], 강사면 [관리 화면]이 보인다. `/request/new?topic=…`에 비로그인으로 들어가면 `next`에 topic이 유지되는 것을 curl로 확인했다.
  - 계획과 다른 점: 계획에는 "`/topics/abc`가 404"라고 적었다. 실제로는 Suspense 안에서 스트리밍 중에 `notFound()`가 처리되어 상태 코드는 200이고, 화면에만 "강의 주제를 찾을 수 없습니다"가 보인다.
  - 사람 확인 전: 실제 로그인 상태(요청자·강사)에서 버튼이 바뀌는 것과 휴대폰 폭의 달력 크기는 아직 사람이 확인하지 않았다(가짜 쿠키는 유효한 세션이 아니라 비로그인으로 처리됨). → 로그인 상태별 버튼은 이후 사람이 직접 확인했다(아래 "2단계 수동 테스트" 항목). 휴대폰 폭 달력 크기는 확인 결과를 받지 않았다.
- 수정: 아래 두 항목 참고
- 근거: 커밋 `3145565`

### [2026-12-07] 깨진 세션 쿠키 때문에 공개 화면의 주제 목록까지 실패(PGRST301)
- 분류: 기대와 달랐던 사례 (AI가 테스트 중 발견해 고침)
- 사용한 기능: CLAUDE.md(작게 만들고 바로 확인), 서브에이전트(security-reviewer)
- 프롬프트 요지: (위 2단계 요청 중 발견)
- AI 결과: `proxy.ts`에서 처리하게 했다. `getUser()`가 401/403이면 먼저 `refreshSession()`을 한 번 시도하고, 갱신마저 인증 오류로 실패할 때만 `signOut({ scope: 'local' })`로 이 브라우저의 세션 쿠키를 지운다. 네트워크 오류(`isAuthRetryableFetchError`)일 때는 지우지 않는다.
- 문제·판단:
  - 발견: 가짜 세션 쿠키로 `/`를 요청하자 주제 목록 자리에 빈 목록 안내가 보이지 않았다. 서버 로그를 보니 `[db] PGRST301 JWT cryptographic operation failed`가 있었다. Supabase는 잘못된 토큰이 붙은 요청을 비로그인으로 처리하지 않고 거부한다. 그래서 쿠키가 깨진 사용자는 공개 화면도 볼 수 없었다.
  - AI의 첫 수정은 401/403이면 바로 로그아웃하는 것이었다. security-reviewer가 "만료된 토큰도 403(bad_jwt)일 수 있어, 갱신하면 살릴 수 있는 사용자까지 로그아웃될 수 있다(추측)"고 지적했다. 이를 받아들여 "갱신을 먼저 시도"로 바꿨다.
- 수정: AI가 `proxy.ts`를 위와 같이 고쳤다.
  - 확인: 같은 가짜 쿠키로 요청하면 갱신이 실패하고, 그 뒤 세션 쿠키 삭제(`Max-Age=0`)가 응답에 실린다. 같은 요청에서 주제 목록이 정상으로 보이고 DB 오류 로그는 0건이었다. 비로그인 요청에서는 쿠키를 건드리지 않았다.
  - 확인 못 한 것: "만료됐지만 갱신 가능한 진짜 세션이 살아남는지"는 실제 세션이 필요해 확인하지 못했다.
- 근거: 커밋 `3145565` (파일: `proxy.ts`)

### [2026-12-07] security-reviewer 2단계 검토: 지적 4건 중 3건 수정, 1건은 일부만 수정
- 분류: 잘된 사례 (검토 역할 분리가 실제 결함을 찾음)
- 사용한 기능: 서브에이전트(security-reviewer), CLAUDE.md, 스킬(api-route)
- 프롬프트 요지: (CLAUDE.md 작업 방식 "기능 하나를 끝내면 security-reviewer에게 검토를 맡기고, 지적 사항을 사용자에게 보여 준 뒤 고친다")
- AI 결과: 높음 0건, 낮음 4건(1건은 추측)
- 문제·판단 및 수정:

  | # | 지적 | 판단 | 수정 |
  |---|---|---|---|
  | 1 | `lib/errors.ts`가 `message`와 `details`를 이어 붙인 문자열에서 오류 종류를 찾는다. check 위반이면 `details`에 사용자가 입력한 행 전체가 들어가서, 메모에 "FORBIDDEN_CHANGE" 같은 글자를 쓰면 400이 403으로 바뀐다 | 맞음 | 트리거 오류는 `code === 'P0001'`이면서 message가 정확히 같을 때만, check 위반은 message의 제약 이름으로만 판단. `in` 대신 `Object.hasOwn`(message가 "constructor"일 때 오판 방지) |
  | 2 | `console.error`가 `details`(③부터는 기관명·연락처 포함)를 서버 로그에 남긴다 | 맞음 | 로그에는 `code`와 `message`만 남김 |
  | 3 | 강사 전용 403 문구 "강사만 사용할 수 있습니다."가 CLAUDE.md 표의 "권한이 없습니다."와 다르다. `NOT_FOUND`가 "요청을 찾을 수 없습니다."로 고정돼 있다 | 일부만 맞음 | 403 문구는 api-route 스킬이 정한 문구라 유지(CLAUDE.md 표는 DB 오류용). 404는 `REQUEST_NOT_FOUND`·`TOPIC_NOT_FOUND`로 나눔 |
  | 4 | proxy의 401/403 로그아웃 조건(추측) | 타당 | 위 항목처럼 "갱신 먼저 시도"로 바꿈 |

  - 확인: 고친 `toKoreanError`에 대표 오류 7가지를 넣어 실행했다. 모두 CLAUDE.md 표대로 분류됐고, `details`에 섞인 글자에도 영향받지 않았다. 그 뒤 `npm run build`와 `npm run lint`가 통과했다.
- 근거: 커밋 `3145565` (파일: `lib/errors.ts`, `proxy.ts`)

### [2026-12-07] 2단계 수동 테스트 — 로그인 상태별 첫 화면, 달력, 주제 상세, 로그인 후 복귀 모두 정상
- 분류: 잘된 사례
- 사용한 기능: CLAUDE.md(완료 기준), 스킬(ai-log)
- 프롬프트 요지: "직접 확인 결과: 강사·비로그인·요청자별 첫 화면 버튼, 주제 카드 3개, 달력(오늘 테두리, 지난 날짜 회색, 24일 마감, 다음 달 이동), 주제 상세, [이 주제로 요청하기] → 로그인 → /request/new?topic=... 복귀까지 모두 정상이야."
- AI 결과: 2단계 화면 전체. 테스트 데이터는 AI가 만든 `supabase/seed-test.sql`(주제 3개, 12월 24일 수락된 가짜 요청 1건)이다. 이 파일은 `guard_lecture_request` 트리거가 SQL Editor에서도 상태를 pending으로 덮어쓰는 것을 고려해, 트랜잭션 안에서 트리거를 잠시 끄고 넣도록 만들었다. AI는 DB에 직접 접속할 수 없어 이 판단은 schema.sql을 읽고 한 것이다.
- 문제·판단: 사람이 실제 계정으로 아래를 확인했고 모두 정상이었다.
  - 강사·비로그인·요청자별 첫 화면 버튼
  - 주제 카드 3개
  - 달력: 오늘 테두리, 지난 날짜 회색, 24일 "마감", 다음 달 이동
  - 주제 상세
  - [이 주제로 요청하기] → 로그인 → `/request/new?topic=…` 복귀
  - 1단계에서 사람이 찾은 "로그인 상태인데 '로그인하고 시작하기'가 보임" 문제도 해결된 것을 확인했다.
- 수정: 없음
- 근거: 커밋 `3145565`

### [2026-12-07] 사람이 테스트하며 제안한 사용성 개선: 헤더 [로그인]이 지금 보던 화면으로 돌아오게
- 분류: 사람이 직접 고친 사례 (사람이 테스트하며 제안한 사용성 개선. 코드는 AI가 고침)
- 사용한 기능: CLAUDE.md(로그인 구현 규칙 "로그인 후에는 원래 가려던 화면으로 돌아간다", next는 앱 내부 경로만), 스킬(ai-log)
- 프롬프트 요지: "화면 위쪽 헤더의 [로그인] 버튼은 지금 next 없이 /login 으로 가는 것 같은데, 지금 보고 있는 경로를 next로 넘기도록 고쳐 줘(safeNext 통과)."
- AI 결과:
  - `components/LoginLink.tsx`(새로 만듦, client): `usePathname`·`useSearchParams`로 지금 경로와 쿼리를 읽고 `safeNext`를 통과시켜 `/login?next=…`를 만든다.
    - 첫 화면(`/`), `/admin/login`, `/auth/*`에서는 `next`를 붙이지 않는다.
    - `/login`에서는 지금 주소(기존 `next` 포함)를 그대로 유지한다.
    - Next 16 문서대로 두 훅을 쓰는 부분을 Suspense로 감쌌고, 경로를 모를 때는 `next` 없는 링크를 보여 준다.
  - `components/SiteHeader.tsx`의 [로그인] 링크를 이 컴포넌트로 바꿨다.
- 문제·판단: AI가 처음 만든 헤더는 서버 컴포넌트라 지금 경로를 알 수 없었고, `/login`으로만 보냈다. 첫 화면과 주제 상세의 버튼에는 `next`를 넣었지만 헤더 버튼은 놓쳤고, 사람이 실제로 써 보면서 발견했다.
- 수정: AI가 위와 같이 고쳤다.
  - 확인: `npm run build`와 `npm run lint`가 통과했다. 실행 서버에서 경로마다 헤더 링크를 확인했다.

    | 지금 보는 화면 | 헤더 [로그인] 링크 |
    |---|---|
    | `/` | `/login` |
    | `/topics/<id>` | `/login?next=%2Ftopics%2F<id>` |
    | `/request/new?topic=<id>` | `next`에 쿼리까지 유지 |
    | `/me` | `/login?next=%2Fme` |
    | `/login?next=%2Fme` | 그대로 유지 |
    | `/admin/login` | `/login` |

    쿼리에 `//evil.com`을 넣어도 경로가 `/topics/…`로 시작해 앱 안에 머문다.
  - 확인 못 한 것: 실제 브라우저에서 눌러 보는 것은 사람이 아직 하지 않았다.
- 근거: 커밋 `3145565` (파일: `components/LoginLink.tsx`, `components/SiteHeader.tsx`)

### [2026-12-10] 3단계: 요청서 작성, 내 요청 목록·상세·수정·취소
- 분류: 잘된 사례
- 사용한 기능: Plan 모드, CLAUDE.md, 스킬(api-route, ai-log), 서브에이전트(security-reviewer)
- 프롬프트 요지: "계획의 ③ 요청서·내 요청을 진행하려고 해. 진행 계획을 먼저 보여 줘. 범위: validateRequestInput, POST/GET /api/requests, GET/PATCH /api/requests/[id](요청자: 내용 수정·취소), /request/new(MonthCalendar pick2로 희망일·대체일 선택, ?topic= 으로 주제 미리 선택), /me(내 요청 목록·상태 배지), /me/requests/[id](상세·강사 답변·pending일 때만 수정·취소)."
- AI 결과:
  - 검증: `lib/validate.ts`의 `validateRequestInput`. 화면 1차 검사와 API 2차 검사가 같은 함수를 쓴다. 글자 수는 Postgres와 같게 코드 포인트로 센다.
  - 조회·API 도우미: `lib/data/requests.ts`, `lib/api.ts`(fail·dbFail·readJson), `lib/auth.ts`의 `getRole`
  - API: `POST`/`GET /api/requests`, `GET`/`PATCH /api/requests/[id]`
  - 컴포넌트: `components/StatusBadge.tsx`, `components/RequestForm.tsx`(새 요청과 수정이 같이 씀)
  - 화면: `/request/new`, `/me`, `/me/requests/[id]`(+ `PendingActions`, `CancelRequestButton`, `not-found`)
  - 정리: AI_LOG의 "커밋 후 기입"을 `3145565`로 채웠고, CLAUDE.md의 마감일을 12/18로 바꿨다.
- 문제·판단:
  - 잘된 점: 검증 함수를 화면에 붙이기 전에 node로 단독 실행해 18가지 사례를 확인했다. 정상, 지난 날짜, 없는 날짜(2026-02-30), 대체일=희망일, 장소 누락, 인원 0·1.5, 연락처 형식, 101자, 이모지 100자, 금지 칸(`status: accepted`, `admin_note`), `requester_id` 무시 등이 모두 예상대로 나왔다.
  - 로그인하지 않은 API 호출 7가지가 모두 401이었다. dev 서버에서 새 화면을 요청했을 때 `blocking-prerender` 오류는 0건이었다.
  - AI가 스스로 찾은 실수 2건:
    1. 접수일을 `created_at.slice(0, 10)`으로 잘라 UTC 날짜를 보여 주고 있었다. 한국 시간 오전 9시 전 접수는 하루 전으로 보인다. CLAUDE.md가 경고한 "하루 밀림"이라 `isoToKSTDate()`를 추가했고, UTC 15:00 경계에서 날짜가 바뀌는 것을 확인했다.
    2. 잘못된 id로 들어오면 로그인 후 `/me/requests/`라는 빈 경로로 돌아갔다. `/me`로 돌아가게 고쳤다.
  - 확인 못 한 것: 실제 로그인 세션으로 작성·수정·취소하는 흐름은 사람이 아직 확인하지 않았다(AI는 실제 세션을 만들 수 없음). 비로그인 상태에서는 로그인 확인이 먼저라, 깨진 JSON·잘못된 `status` 쿼리의 400은 curl로 확인하지 못했다.
- 수정: 위 2건은 AI가 고쳤고 build·lint 통과
- 근거: 커밋 `625e6e7`

### [2026-12-10] security-reviewer 3단계 검토: 숨긴 주제 id로도 요청 가능(중간) 외 5건
- 분류: 잘된 사례 (검토 역할 분리가 실제 결함을 찾음)
- 사용한 기능: 서브에이전트(security-reviewer), CLAUDE.md, 스킬(api-route)
- 프롬프트 요지: (CLAUDE.md 작업 방식 "기능 하나를 끝내면 security-reviewer에게 검토를 맡기고, 지적 사항을 사용자에게 보여 준 뒤 고친다")
- AI 결과: 높음 0건, 중간 1건, 낮음 5건(1건은 추측)
- 문제·판단 및 수정:

  | # | 심각도 | 지적 | 판단 | 처리 |
  |---|---|---|---|---|
  | 1 | 중간 | `topic_id`를 형식만 검사한다. 외래 키는 RLS를 거치지 않아 숨긴 주제 id로도 요청을 만들 수 있고, 없는 id는 FK 위반(23503)이 500으로 나간다 | 맞음 | AI가 고침. POST는 공개 주제인지 확인하고 아니면 400. PATCH는 지금 요청의 주제는 숨겨졌어도 허용. `toKoreanError`에 23503 → 400 추가 |
  | 2 | 낮음 | 이미 취소한 요청을 다시 취소하면 "강사가 검토를 시작한 요청은…"이 나온다 | 맞음 | AI가 고침. PATCH에서 기존 요청을 먼저 조회해 취소 건이면 409 "이미 취소한 요청입니다." 본인 요청인지도 이때 확인 |
  | 3 | 낮음 | 마감일 거부·대체일≠희망일·공백 제거는 API에만 있어, anon 키로 Data API를 직접 부르면 건너뛸 수 있다(권한 문제는 아니고 데이터 품질) | 맞음 | **사람이 "DB에도 추가"로 결정** → AI가 `schema.sql`에 `alt_date_differs` check 제약(기존 DB용 idempotent `do` 블록 포함)과 트리거 `BOOKED_DATE` 검사(INSERT, 요청자 UPDATE)를 넣었다. `lib/errors.ts`와 CLAUDE.md 변환표에 두 오류를 추가했다. 공백 제거는 DB에 넣지 않았다 |
  | 4 | 낮음 | 400 응답의 `fields`가 CLAUDE.md 규칙 5에 적혀 있지 않다 | 맞음(규칙 위반은 아님) | **사람이 "규칙 5에 추가"로 결정** → AI가 CLAUDE.md 규칙 5에 한 줄 추가 |
  | 5 | 낮음(추측) | `readJson`이 Content-Type을 보지 않는다(다른 사이트 form 제출) | 비용이 낮은 방어 | AI가 고침. `application/json`이 아니면 400 |
  | 6 | 낮음 | 강사 계정도 POST로 요청을 만들 수 있다(트리거가 강사에게는 날짜·5건 제한을 적용하지 않음) | 제품 판단 | **사람이 "강사는 요청 작성 막기"로 결정** → AI가 POST에서 강사면 403 "강사 계정으로는 강의를 요청할 수 없습니다."를 돌려주게 했고, `/request/new`에서도 강사에게 폼 대신 안내를 보여 준다 |

  - 확인: 고친 뒤 `npm run build`와 `npm run lint`가 통과했다. 새 오류 변환 4가지(BOOKED_DATE, alt_date_differs, 23503, DATE_IN_PAST)를 단독 실행해 표대로 나오는 것을 확인했다.
  - 3·4·6번은 DB, 규칙 문서, 제품 동작을 바꾸는 일이라 AI가 정하지 않고 사람에게 선택지를 보여 물었다. 사람은 세 건 모두 권장안을 골랐다. 서브에이전트가 CLAUDE.md 수정을 제안했지만, 사람이 정하기 전에는 규칙 파일을 고치지 않았다.
  - 남은 일: 바뀐 `schema.sql`을 Supabase SQL Editor에서 다시 실행하는 것은 사람이 해야 한다. 실행 전까지는 DB 쪽 새 검사가 적용되지 않는다(API 검사는 바로 적용).
- 근거: 커밋 `625e6e7` (파일: `lib/errors.ts`, `lib/api.ts`, `app/api/requests/route.ts`, `app/api/requests/[id]/route.ts`, `app/request/new/page.tsx`, `supabase/schema.sql`, `CLAUDE.md`)

### [2026-12-10] 사람이 직접 찾은 버그: 두 번째 요청서가 "보내는 중…"에서 멈추고 서버로 가지 않음
- 분류: 사람이 직접 고친 사례 (사람이 직접 찾은 버그. 원인 분석과 코드 수정은 AI)
- 사용한 기능: CLAUDE.md(AGENTS.md의 "Next.js 문서를 먼저 확인"), 스킬(ai-log)
- 프롬프트 요지: "요청서를 한 번 보내면 성공(POST /api/requests 201 → 상세로 이동)하는데, 그 뒤 [강의 요청서 쓰기]로 다시 /request/new에 와서 폼을 채우고 보내기를 누르면 버튼이 '보내는 중…'에서 멈추고 POST가 아예 서버로 안 가. … cacheComponents 환경에서 이전 화면 상태(보내는 중 상태)가 보존돼 남는 건지 원인을 찾아서 고치고 …"
- AI 결과:
  - `lib/use-reset-on-hide.ts`(새로 만듦): 성공 직후 `markReset()`을 부르면, 화면이 숨겨질 때 `useLayoutEffect` cleanup에서 상태를 한 번 초기화하는 hook
  - `components/RequestForm.tsx`: 새 요청 성공 시 `markReset()` → 입력값·오류·`pending` 초기화. 필드 id를 `useId` 기반으로 바꿈
  - `app/request/new/page.tsx`: 폼에 주제별 `key`를 줘서 다른 `?topic=`으로 들어오면 새 폼으로 시작
  - `app/login/LoginForm.tsx`, `app/admin/login/AdminLoginForm.tsx`: 로그인 성공 시 같은 방식으로 초기화
- 문제·판단:
  - 원인: 사람의 추측("cacheComponents에서 이전 화면 상태가 보존")이 맞았다. AI는 `node_modules/next/dist/docs/app/guides/preserving-ui-state.md`에서 확인했다. Next 16의 cacheComponents는 화면을 떠날 때 페이지를 없애지 않고 React `<Activity>`로 숨겨 두었다가, 돌아오면 상태를 그대로 되살린다(최근 3개 화면).
  - AI의 원래 코드는 새 요청에 성공하면 `router.push`만 하고 `pending`을 `true`로 남겨 두었다(수정·실패 경로에서는 `false`로 되돌렸지만 새 요청 성공 경로만 빠짐). 다시 들어오면 잠긴 버튼과 `if (pending) return;` 때문에 POST가 나가지 않았다. ②에서 dev 오류를 겪으며 cacheComponents의 렌더링 제약은 챙겼지만, "상태 보존"이라는 다른 동작은 고려하지 못했다.
  - AI가 같은 문서로 함께 찾은 문제 2건(사람이 재현한 것은 아님):
    1. 로그인 폼 두 개도 성공 시 `pending`을 남긴 채 이동한다. 로그아웃 후 다시 오면 같은 식으로 멈출 수 있다.
    2. 숨겨진 페이지도 DOM에 남으므로, 요청서와 수정 폼의 고정 id(`f-organization` 등)가 겹쳐 오류 칸 포커스가 숨겨진 화면의 칸을 잡을 수 있다(문서의 `useId` 권고).
  - 작성 중에 그냥 다른 화면으로 갔을 때는 초안을 보존한다(문서가 권한 "성공했을 때만 초기화").
- 수정: AI가 위와 같이 고쳤다.
  - 확인: `npm run build`와 `npm run lint`가 통과했다.
  - 실제 브라우저에서 "보내기 → 상세 → 다시 요청서 → 보내기"가 되는지는 사람이 아직 다시 확인하지 않았다(AI는 로그인 세션을 만들 수 없음).
  - 이번에 AI는 dev 서버를 띄우지 않았다. 앞서 쓴 테스트 포트(3123·3124)가 비어 있는 것을 확인했고, 3000번 서버는 사람이 cmd에서 띄운 `next dev`라 그대로 두었다.
- 근거: 커밋 `625e6e7` (파일: `lib/use-reset-on-hide.ts`, `components/RequestForm.tsx`, `app/request/new/page.tsx`, `app/login/LoginForm.tsx`, `app/admin/login/AdminLoginForm.tsx`)

### [2026-12-10] 3단계 수동 테스트 — 요청서 연속 제출·수정·취소·달력·거부 안내 모두 정상
- 분류: 잘된 사례
- 사용한 기능: CLAUDE.md(완료 기준), 스킬(ai-log)
- 프롬프트 요지: "③ 직접 테스트를 모두 마쳤어. 결과: 요청서 연속 제출(두 번째 보내기 버그 수정 확인, 다시 멈춘 적 없음), 상세·내 요청 목록, 수정(PATCH 200), 취소(취소 후 버튼 사라짐), 달력(…), 5건 제한 안내, 오프라인 장소 누락 안내 모두 정상."
- AI 결과: 3단계 화면·API 전체와 "두 번째 요청서 멈춤" 수정(`useResetOnHide`)
- 문제·판단: 사람이 실제 계정으로 확인했고 모두 정상이었다.
  - 요청서 연속 제출: 두 번째 보내기 버그가 고쳐졌고 다시 멈춘 적 없음
  - 상세 화면, 내 요청 목록
  - 수정(PATCH 200), 취소(취소 후 버튼이 사라짐)
  - 달력: 희망일·대체일 선택. 같은 날을 다시 누르면 해제되고 대체일이 희망일로 올라감. 24일(마감)과 지난 날짜는 선택 불가
  - 5건 제한 안내, 오프라인 장소 누락 안내
  - CLAUDE.md 완료 기준 중 "로그인 → 달력에서 날짜 선택 → 요청서 작성 → 내 요청 확인 → 수정 → 취소"가 사람 확인으로 충족됐다.
  - 확인 범위 밖(이번 결과에 포함되지 않음): 콘솔 `fetch`로 하는 API 거부 테스트, SQL로 `reviewing`을 만든 뒤의 수정 거부, 바뀐 `schema.sql`을 다시 실행했는지
- 수정: 없음
- 근거: 커밋 `625e6e7`

### [2026-12-10] 테스트용 dev 서버가 백그라운드에 남아 3000번 충돌과 보내기 멈춤이 생김 → 사람이 taskkill로 정리
- 분류: 기대와 달랐던 사례 (사람이 직접 해결)
- 사용한 기능: (Claude Code의 백그라운드 명령 실행)
- 프롬프트 요지: "또 기대와 달랐던 사례로 '테스트용 dev 서버가 백그라운드에 남아 3000번 충돌과 보내기 멈춤이 생겼고, 사람이 taskkill로 정리해 해결'을 적어 줘." 앞서 "테스트용으로 dev 서버를 켰으면 끝날 때 꼭 꺼 줘(오늘 백그라운드 서버가 남아서 3000번 충돌이 두 번 났어)"라고 요청함
- AI 결과: AI는 확인할 때마다 실행 서버(`next start`, `next dev`)를 3123·3124번 포트로 백그라운드에서 띄웠고, 확인이 끝나면 그 포트의 프로세스를 종료했다.
- 문제·판단:
  - 사람의 보고: 테스트 중 백그라운드에 남은 dev 서버 때문에 3000번 포트 충돌이 두 번 났고, 보내기 멈춤도 겪었다. 사람이 `taskkill`로 프로세스를 정리해 해결했다.
  - AI 쪽에서 확인한 사실: AI가 마지막으로 점검했을 때 3123·3124번은 비어 있었다. 3000번 서버는 명령 프롬프트(cmd)의 `npm run dev`에서 시작된 것이었다. 어느 시점에 어떤 프로세스가 충돌을 일으켰는지는 AI가 확인하지 못했다.
  - 보내기 멈춤에 대해 AI가 찾은 코드상의 원인은 cacheComponents의 상태 보존(위 항목)이고, 이를 고친 뒤 다시 멈추지 않았다. 남은 서버가 멈춤에 함께 영향을 줬는지는 확인하지 못했다.
  - 배운 점: 백그라운드로 띄운 서버는 끝날 때 끄는 것을 매번 확인해야 한다. 사람이 이 규칙을 명시한 뒤부터 AI는 작업을 마칠 때 3000·3123·3124번 포트와 이 프로젝트의 next 프로세스를 점검하고 보고한다.
- 수정: 사람이 `taskkill`로 남은 프로세스를 정리했다.
- 근거: 사람의 보고(로그 파일 없음)

### [2026-12-11] 4단계 계획 중 사람이 설계를 바꿈: "하루 한 건 마감" → "확정 시간 + 시간 겹침만 거부"
- 분류: 사람이 직접 고친 사례 (설계 방향은 사람이 정함, 구현은 AI)
- 사용한 기능: Plan 모드, CLAUDE.md, 스킬(ai-log; api-route는 SKILL.md를 읽고 그 순서를 따름)
- 프롬프트 요지: "④ 강사 관리 진행 계획을 먼저 보여 줘. 범위: PATCH /api/requests/[id] 강사 분기(…확정일이 이미 다른 수락 요청과 겹치면 거부), DELETE …, /admin, /admin/requests/[id], /admin/topics." AI가 "이중 확정을 어디서 막을까요?"라고 묻자 사람이 답함: "설계를 바꿔 줘. 강의는 하루에 오전·오후 여러 건 있을 수 있어. … 같은 날이라도 시간이 겹칠 때만 수락을 거부 … 달력은 '마감' 대신 '10:00~13:00'처럼 시간만 표시 … BOOKED_DATE 규칙은 없애 줘 … 마이그레이션 방법도 알려 줘." 작업 중에 추가 요청: "첫 화면 주제 카드 목록 맨 끝에 '원하는 주제가 없나요?…' 카드를 추가하고, [맞춤 강의 요청하기]를 누르면 요청서에서 '기타·맞춤 주제'가 미리 선택되게(?topic=custom, 비로그인이면 로그인 후 복귀)."
- AI 결과:
  - DB(`supabase/schema.sql`):
    - `confirmed_start`·`confirmed_end`(time) 칸
    - 제약 `confirmed_time_required`·`confirmed_time_order`
    - 겹침 금지 제외 제약 `no_overlapping_lectures`(`tsrange(날짜+시간, '[)')` + gist, 수락 건만)
    - 트리거에서 `BOOKED_DATE` 삭제
    - `list_booked_dates`를 날짜·시작·종료 시간으로 다시 만듦
    - 주제 FK를 `on delete restrict`로 바꿈
  - 새 파일 `supabase/migrate-confirmed-time.sql`: 트리거를 잠시 끄고, 시간 없이 수락된 기존 건에 10:00~12:00을 채움
  - 강사 API: `PATCH /api/requests/[id]` 강사 분기, `DELETE /api/requests/[id]`, `POST /api/topics`, `PATCH`·`DELETE /api/topics/[id]`. 공통 도우미 `requireAdminApi`, 검증 `validateAdminUpdate`·`validateTopicInput`, 겹침 확인 `hasAcceptedOverlap`
  - 화면: `/admin`(상태 필터 탭), `/admin/requests/[id]`(상태 선택, 달력 pick1, 희망일·대체일 빠른 선택, 시작·종료 시간, 답변, 삭제), `/admin/topics`(등록·수정·숨김·삭제)
  - 달력·첫 화면: `MonthCalendar`가 "마감" 대신 그날 강의 시간을 표시하고(모바일 두 줄), 달력 아래에 이 달 일정 목록을 보여 줌. 맞춤 강의 카드 `components/CustomTopicCard.tsx`
  - 문서: CLAUDE.md, IDEA.md, START.md를 새 설계에 맞춤
- 문제·판단:
  - AI의 원래 계획은 "같은 날 수락 1건"을 부분 유니크 인덱스로 막는 것이었다. 사람이 실제 강의 운영(하루 오전·오후)을 근거로 바꿨다. AI는 날짜·요일만 다뤘고, 하루에 강의가 여러 건일 수 있다는 실제 운영 방식은 사람이 알려 줘서 반영했다.
  - 함께 정한 제품 규칙(AI가 선택지를 보여 주고 사람이 권장안을 고름): 강사는 '취소' 외 상태를 자유롭게 바꾸고 취소된 건은 답변·삭제만 한다. 요청이 들어온 주제는 삭제를 막고 숨김을 안내한다.
  - 기존 12/24 수락 건은 시간이 없어 새 제약을 넣을 수 없다. 그래서 마이그레이션 파일을 따로 만들었다. 이 파일을 먼저 실행하지 않으면 schema.sql이 한국어 안내와 함께 멈추게 했다.
  - AI가 스스로 찾은 실수: 주제 수정 폼이 등록용 검증(빠진 칸은 기본값)을 써서 `is_active: true`가 함께 전송됐다. 숨긴 주제를 수정하면 다시 공개되는 문제였고, 빌드 전에 발견해 수정은 '보낸 칸만' 검증하도록 바꿨다. 첫 lint에서 서버 컴포넌트의 변수 재할당(`react-hooks/immutability`) 오류가 나서 `findIndex`로 고쳤다.
  - 확인:
    - 검증 함수를 node로 단독 실행했다(29가지 + '완료' 규칙 7가지).
    - `next start`(3123번)에 curl을 보냈다. 비로그인 강사 API 6개는 모두 401, `/admin*`은 `/admin/login`으로 이동했다. `/request/new?topic=custom`은 `/login?next=%2Frequest%2Fnew%3Ftopic%3Dcustom`으로 갔다. 서버 로그 오류는 0건이었다.
    - `npm run build`·`npm run lint` 통과
  - 확인 못 한 것:
    - AI는 DB에 접속할 수 없어 SQL(특히 tsrange 제외 제약)을 실행해 보지 못했다. → 이후 사람이 테스트용 Postgres에서 검증하고 Supabase에 적용했다(아래 "사람이 DB 변경을 미리 검증한 사례" 항목).
    - 실제 강사 세션으로 수락·겹침 409·주제 관리를 해 보는 것과 휴대폰 폭에서 달력 시간 표시를 보는 것은 사람이 해야 한다.
    - 실제 DB가 아직 예전 함수라 `/api/booked-dates`가 빈 목록을 돌려주는 것을 확인했다(마이그레이션 전이라 예상한 결과).
  - 훅: 막은 일 0건. AI가 Write/Edit 도구 대신 Bash에서 node 스크립트로 고친 파일이 많았는데, 이 파일들은 저장 시 키 검사 훅을 거치지 않았다(`edits.log`에 Write/Edit만 기록됨).
- 수정: 설계 변경은 사람이 정했고 코드는 AI가 고쳤다. 사람이 할 일은 `migrate-confirmed-time.sql`을 먼저 실행한 뒤 `schema.sql` 전체를 실행하는 것이다.
- 근거: 커밋 `37e35e0` (파일: `supabase/schema.sql`, `supabase/migrate-confirmed-time.sql`, `app/api/requests/[id]/route.ts`, `app/api/topics/[id]/route.ts`, `app/admin/**`, `components/MonthCalendar.tsx`, `components/CustomTopicCard.tsx`, `lib/validate.ts`)

### [2026-12-11] security-reviewer 4단계 검토: 중간 1건·낮음 7건, 2건은 사람이 DB·제품 규칙을 정함
- 분류: 잘된 사례 (검토 역할 분리가 실제 결함을 찾음)
- 사용한 기능: 서브에이전트(security-reviewer), CLAUDE.md
- 프롬프트 요지: (CLAUDE.md 작업 방식 "기능 하나를 끝내면 security-reviewer에게 검토를 맡기고, 지적 사항을 사용자에게 보여 준 뒤 고친다")
- AI 결과: 높음 0건. 키 노출 없음, 강사 전용 API 모두 401/403, 요청자 금지 칸(확정 시간 포함) 차단, 공개 화면은 날짜·시간만이라는 점이 확인됨.
- 문제·판단 및 수정:

  | # | 심각도 | 지적 | 처리 |
  |---|---|---|---|
  | 1 | 중간 | 같은 날 수락 건이 여러 개면 마이그레이션이 모두 10:00~12:00으로 채워 겹침 제약 추가가 실패하고, `do` 블록 전체(FK restrict 등)가 롤백됨(데이터에 따라 생기는 문제라 추측) | AI가 고침. 마이그레이션에 "같은 날 수락 2건 이상" 조회와 시간 나누는 예시를 넣고, schema.sql은 겹침이 있으면 한국어 안내로 멈춤 |
  | 2 | 낮음 | '취소' 관련 거부가 409·400·403으로 제각각 | AI가 고침. API는 두 경우 모두 409 |
  | 3 | 낮음 | 강사 PATCH에서 `admin_note`를 빠뜨리면 기존 답변이 지워짐(화면은 항상 보내서 영향 없음) | AI가 고침. 칸이 없으면 지금 답변 유지 |
  | 4 | 낮음 | 트리거의 강사 분기가 요청자 입력 칸 변경, 거절 건의 확정일을 막지 않음(권한 우회는 아님) | **사람이 "DB에도 추가"로 결정** → AI가 트리거에 요청자 칸 변경 금지를 넣고, check 제약 `confirmed_only_when_scheduled`를 추가 |
  | 5 | 낮음 | 미래 수락 건을 실수로 '완료'하면 달력에서 빠져 같은 시간 중복 수락이 가능. API로 접수 건을 바로 완료할 수도 있음 | **사람이 "수락 건만 완료, 날짜 고정"으로 결정** → AI가 검증·화면(완료 선택 비활성화)·트리거 3곳에 반영 |
  | 6 | 낮음 | START.md에 "마감" 표시 문구가 남음 | AI가 고침 |
  | 7 | 낮음(추측) | 서버 로그에 DB message 원문을 남겨 22P02 등에서 사용자 입력이 로그에 들어갈 수 있음 | AI가 고침. 제약·트리거 이름만 담기는 코드일 때만 message를 남김 |
  | 8 | 낮음 | 테스트 데이터의 수락 건 요청자가 강사 계정 | AI가 테스트 전용이라는 주석을 추가 |

  - 확인: 고친 뒤 `npm run build`·`npm run lint`가 통과했다. '완료' 규칙 7가지를 node로 실행해 확인했다(접수 → 완료 거부, 완료 시 다른 날짜를 보내도 지금 일정 유지 등).
  - 4·5번은 DB와 제품 동작을 바꾸는 일이라 AI가 정하지 않고 선택지를 보여 물었다.
  - 남은 일: 바뀐 schema.sql을 사람이 다시 실행해야 DB 쪽 보강이 적용된다. → 이후 사람이 실행해 적용했다(아래 항목).
- 근거: 커밋 `37e35e0` (파일: `supabase/schema.sql`, `supabase/migrate-confirmed-time.sql`, `app/api/requests/[id]/route.ts`, `lib/validate.ts`, `lib/errors.ts`, `app/admin/requests/[id]/AdminRequestEditor.tsx`, `START.md`, `supabase/seed-test.sql`)

### [2026-12-11] 테스트 서버를 멈춘 뒤에도 자식 프로세스가 3123번을 잡고 있었음 → AI가 확인 후 종료
- 분류: 기대와 달랐던 사례 (AI가 발견해 해결)
- 사용한 기능: (Claude Code의 백그라운드 명령 실행·중지)
- 프롬프트 요지: "테스트용 dev 서버를 켜면 끝날 때 꼭 꺼 줘."
- AI 결과: 확인용으로 `npx next start -p 3123`을 백그라운드에서 띄우고, curl 확인이 끝난 뒤 백그라운드 작업을 중지했다.
- 문제·판단: 작업은 "중지됨"으로 나왔지만, 포트를 다시 점검하니 3123번이 여전히 LISTEN이었다. `npx`가 띄운 자식 `node … next start -p 3123`(PID 33556)이 남아 있었다. 12/10에 사람이 겪은 "백그라운드 서버가 남아 3000번 충돌"과 같은 종류의 원인일 수 있다(그때의 프로세스는 확인하지 못해 추측). 작업 중지만 믿지 않고 포트를 다시 확인한 것이 효과가 있었다.
- 수정: AI가 그 프로세스의 명령줄을 보고 자신이 띄운 서버인지 확인했다. 그 PID만 종료했고, 3000·3123·3124번 포트와 이 프로젝트의 next 프로세스가 모두 비어 있는 것을 확인했다.
- 근거: 이번 작업의 PowerShell 출력(로그 파일 없음)

### [2026-12-11] 사람이 DB 변경을 테스트용 Postgres에서 미리 검증한 뒤 Supabase에 적용
- 분류: 잘된 사례 (사람이 DB 변경을 미리 검증한 사례)
- 사용한 기능: 스킬(ai-log), CLAUDE.md(권한은 DB가 최종 판단)
- 프롬프트 요지: "Supabase에서 migrate-confirmed-time.sql → schema.sql 순서로 실행했고, 트리거 보강이 들어간 최신 schema.sql도 다시 실행해서 모두 Success야. 실행 전에 테스트용 Postgres에서 같은 상태를 만들어 확인했어(…). 이 내용을 ai-log에 '사람이 DB 변경을 미리 검증한 사례'로 기록해 줘."
- AI 결과: 4단계에서 AI가 만든 `supabase/migrate-confirmed-time.sql`과 바뀐 `supabase/schema.sql`(확정 시간 칸, 겹침 금지 제외 제약, 시간·확정 일정 check 제약, 트리거 보강, 주제 FK restrict, `list_booked_dates` 재생성)
- 문제·판단: AI는 DB에 접속할 수 없어 SQL을 읽고 판단만 했고, 완료 보고에서 "tsrange 제외 제약은 실행해 보지 못했다"고 알렸다. 사람이 실제 Supabase에 넣기 전에 테스트용 Postgres에서 같은 상태(시간 없는 기존 수락 건)를 만들어 아래를 확인했고, 모두 의도대로였다.
  - 마이그레이션 없이 schema.sql을 실행하면 안내 오류로 멈춤
  - schema.sql을 두 번 실행해도 안전
  - 겹침: 10~12 vs 11~13 거부, 10~12 vs 12~14 허용
  - 시간 누락, 종료 < 시작 거부
  - 강사가 '취소'로 바꾸기, 취소 건 되살리기 거부
  - 강사의 요청자 입력 칸 변경 거부
  - 거절 상태에 확정일 남기기 거부
  - 접수 → 완료 거부, 완료 시 시간 변경 거부
  - 요청이 있는 주제 삭제 거부
  - 그 뒤 Supabase에서 `migrate-confirmed-time.sql` → `schema.sql` 순서로 실행했고, 트리거 보강이 들어간 최신 `schema.sql`도 다시 실행해 모두 Success였다.
  - 이 검증으로 AI가 확인하지 못한 부분(제외 제약이 실제로 만들어지는지, 반복 실행 안전성, 트리거·제약이 API 없이도 막는지)이 채워졌다. API를 거치지 않는 DB 단독 거부도 확인되어 "권한은 DB가 최종 판단" 규칙이 실제로 지켜지는 것을 사람이 보였다.
- 수정: 없음 (SQL 변경 없이 그대로 통과)
- 근거: 사람의 보고(테스트용 Postgres·Supabase SQL Editor 실행 결과, 저장소 밖). 파일: `supabase/migrate-confirmed-time.sql`, `supabase/schema.sql` (커밋 `37e35e0`)

### [2026-12-11] 4단계 수동 테스트 — 강사 처리·시간 겹침 거부·주제 관리·맞춤 카드 모두 정상
- 분류: 잘된 사례
- 사용한 기능: CLAUDE.md(완료 기준), 스킬(ai-log)
- 프롬프트 요지: "④ 직접 테스트를 모두 마쳤어. 결과: 맞춤 강의 카드 → 요청서에 '기타·맞춤 주제' 미리 선택, 달력 24일에 10:00~12:00 표시·선택 가능, … 수락 시 11:00~13:00은 겹침 거부 안내, 13:00~15:00은 수락 성공, … 요청 있는 주제 삭제는 숨김 안내로 거부."
- AI 결과: 4단계 화면·API 전체(`/admin`, `/admin/requests/[id]`, `/admin/topics`, 강사 API 5개, 시간 표시 달력, 맞춤 강의 카드)
- 문제·판단: 사람이 실제 계정으로 확인했고 모두 정상이었다.
  - 맞춤 강의 카드 → 요청서에 "기타·맞춤 주제"가 미리 선택됨
  - 달력 24일에 10:00~12:00이 표시되고, 그날도 선택 가능
  - 강사가 '검토 중'으로 바꾸면 요청자 화면에서 수정·취소 버튼이 사라짐
  - 수락 시 11:00~13:00은 겹침 거부 안내, 13:00~15:00은 수락 성공
  - 요청자 화면에 확정 일정과 답변이 보임
  - 첫 화면 달력 24일에 강의 시간 두 줄 표시
  - 주제 등록·수정·숨김·삭제 정상, 요청이 있는 주제 삭제는 숨김 안내와 함께 거부
  - 참고: 시간 입력칸(`<input type="time">`)은 브라우저 설정 때문에 "오후 01:00"처럼 12시간제로 보였지만, 저장·표시는 13:00~15:00으로 정확했다. 브라우저는 입력칸 표시만 지역 설정을 따르고 값은 24시간제 "HH:MM"으로 보내므로, 코드 변경은 하지 않았다.
  - CLAUDE.md 완료 기준 중 "강사 계정으로 주제 등록·수정·숨김·삭제, 요청 상태 변경·확정일과 시간·답변·삭제"와 "강사가 수락하면 요청자 화면에 상태와 답변이, 첫 화면에 확정 일정이 보인다"가 사람 확인으로 충족됐다(요청 삭제는 이번 결과 목록에 따로 적히지 않음).
- 수정: 없음
- 근거: 커밋 `37e35e0`

### [2026-12-12] 사람이 테스트하며 찾은 사용성 개선 — 확정 시간 입력을 24시간제 선택 상자로 변경
- 분류: 기대와 달랐던 사례 (사람이 테스트하며 찾은 사용성 개선, 코드는 AI가 수정)
- 사용한 기능: CLAUDE.md, 스킬(ai-log), 훅(저장 시 키 검사 — 막힌 일 없음)
- 프롬프트 요지: "시작·종료 시간 입력이 <input type="time">이라 브라우저 설정에 따라 '오후 01:00'처럼 12시간제로 보여. … 항상 24시간제로 보이도록 '시(00~23)'와 '분(00, 10, 20, 30, 40, 50)' 선택 상자 두 개로 바꿔 줘. 저장 값은 지금처럼 HH:MM 그대로, 기존 확정 시간이 10분 단위가 아니어도 그 값이 선택 상자에 보이게 해 줘."
- AI 결과: `TimeSelect.tsx`(시·분 선택 상자)를 새로 만들고 `AdminRequestEditor.tsx`의 시작·종료 시간 입력칸을 바꿨다. API·검증·DB는 바꾸지 않았다.
  - 저장된 분이 10분 단위가 아니면(예: 10:15) 그 분을 목록에 끼워 넣는다. 다른 분을 골랐다가도 저장 전에는 되돌릴 수 있다.
  - 시를 먼저 고르면 분은 00으로 채워진다. 분만 고르고 저장하면 기존 검증이 "시간을 다시 입력해 주세요."로 막는다. (이 두 가지는 AI가 정한 동작)
  - 휴대폰에서는 선택 상자가 좁아지지 않게 시작·종료를 위아래로 놓았다.
- 문제·판단: 12/11 수동 테스트에서 이미 보인 현상이지만, 그때는 저장 값이 정확해 "코드 변경 없음"으로 넘겼다. 다른 화면은 모두 13:00~15:00처럼 24시간제인데 입력칸만 달라서, 사람이 사용성 문제로 보고 고치기로 했다. 표시 방식은 브라우저가 정하므로 `<input type="time">`을 유지한 채로는 해결할 수 없었다.
- 수정: AI가 수정. `npm run lint`·`npm run build` 통과. node로 컴포넌트를 실행해 빈 값, 13:00, 10:15 표시와 선택 시 나오는 값(13:00, 14:15 등 HH:MM)을 확인했다. 강사 로그인이 필요한 실제 화면과 저장은 AI가 확인하지 못했다. → 이후 사람이 화면 표시를 확인했다(아래 항목).
- 근거: 커밋 `1daf251` (파일: `app/admin/requests/[id]/TimeSelect.tsx`, `app/admin/requests/[id]/AdminRequestEditor.tsx`)

### [2026-12-12] 24시간제 선택 상자와 휴대폰 폭(400px) 수동 확인 — 모두 정상
- 분류: 잘된 사례
- 사용한 기능: 스킬(ai-log)
- 프롬프트 요지: "직접 확인했어. 강사 요청 처리 화면의 시간이 13시·00분 / 15시·00분 선택 상자로 정상 표시되고 기존 값도 그대로 불러와. 휴대폰 폭(400px)에서도 … 잘리지 않고 잘 보였어."
- AI 결과: 위 항목의 `TimeSelect.tsx`와 요청 처리 화면 배치
- 문제·판단: AI가 확인하지 못한 실제 로그인 화면을 사람이 확인했고 모두 정상이었다.
  - 강사 요청 처리 화면: 13시·00분 / 15시·00분으로 표시되고, 기존 확정 시간을 그대로 불러옴
  - 휴대폰 폭(400px): 요청 처리 화면은 시작·종료가 위아래로 배치되고, 첫 화면 주제 카드와 달력 24일 칸(10:00 / ~12:00 두 줄)도 잘리지 않음
- 수정: 없음
- 근거: 사람의 보고. 커밋 `1daf251` `fix: 확정 시간 입력을 24시간제 선택 상자로 변경`

## 4. 느낀 점과 다음에 달리 할 점

도움이 된 점: 원하는 기능을 말로 설명하면 AI가 화면, 서버, DB까지 잘 만들어 주고, push만 하면 자동으로 배포까지 되어 작업이 훨씬 편해졌다. 특히 '강의가 오전·오후에 있을 수 있다'고 설계를 바꿨을 때 시간 표시, 겹침 검사, DB 규칙까지 한 번에 반영해 준 점이 인상적이었다.

기대와 달랐던 점: 처음에는 AI가 완벽하게 만들어 줄 거라 생각했는데, 실제로는 사람이 계속 테스트하면서 잘못된 점을 찾아 고치는 과정이 길고 시간이 많이 걸렸다(두 번째 보내기에서 멈추는 버그, 테스트 서버가 남아 생긴 충돌, 코드 길이 8자리/6자리 불일치). 버그는 결국 사용자가 직접 써 보면서 찾아낼 수밖에 없다는 것을 알게 됐다.

다음에 달리 할 점: 처음부터 더 완성도 있게 만들면 테스트 시간이 줄어들 것 같다. 다음에는 사람이 손으로 누르던 테스트 중 반복되는 것(로그인 → 요청서 보내기 → 다시 보내기 등)을 AI에게 자동 테스트로 함께 만들게 하겠다. 그러면 기능을 고칠 때마다 같은 확인을 다시 손으로 하지 않아도 되고, 이번처럼 두 번째 보내기에서 멈추는 버그도 더 빨리 찾을 수 있을 것이다.
