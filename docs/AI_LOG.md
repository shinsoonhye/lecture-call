# AI 활용 기록 — 강의 요청(LectureCall)

> 답안지 6장 근거 문서. 작업 기록은 `ai-log` 스킬로 추가한다.

## 1. 선택한 AI 기능과 이유

| 기능 | 파일 | 왜 골랐나 (이 프로젝트와의 연결) |
|---|---|---|
| CLAUDE.md | `CLAUDE.md` | 요청자/강사 두 역할, API 10개, 상태 흐름·수정 가능 조건처럼 "매번 지켜야 하는 규칙"이 많다. 대화마다 다시 설명하지 않도록 스택·폴더·권한 표·오류 형식·커밋 규칙을 고정했다. (작성 후 소감을 3~5줄로 보완) |
| 스킬 | `.claude/skills/api-route`, `.claude/skills/ai-log` | API를 10개 만들어야 하고, 모두 같은 순서(인증→권한→검증→DB→오류 변환)를 따라야 한다. 반복 작업이라 스킬로 묶었다. AI 기록도 매번 같은 형식이 필요해 스킬로 만들었다. |
| 서브에이전트 | `.claude/agents/security-reviewer.md` | 요청서에는 기관명·연락처가 들어가므로 "남의 요청을 볼 수 없음", "요청자는 스스로 수락 처리를 못 함"이 핵심이다. 만든 AI가 스스로 검토하면 놓치기 쉬워 검토 역할을 분리하고, 도구를 Read/Grep/Glob으로 제한해 코드를 못 고치게 했다. |
| 훅 | `.claude/settings.json`, `.claude/hooks/check-secrets.mjs` | 키 노출은 -5점이고 한 번 push되면 되돌리기 어렵다. 사람이 매번 확인하는 대신 저장할 때마다 자동 검사·기록되게 했다. |

### 선택하지 않은 기능
- 플러그인: 혼자 쓰는 한 프로젝트라 스킬·에이전트·훅을 다른 곳에 배포할 일이 없다.
- 멀티에이전트: 앱 규모(화면 9개, 테이블 3개)가 작아 역할을 여러 에이전트로 나누면 조율 비용이 더 크다. 검토 하나만 분리하면 충분했다.

## 2. 기능별 사용 횟수
| 기능 | 횟수 | 비고 |
|---|---|---|
| api-route 스킬 | 0 | |
| ai-log 스킬 | 3 | 1단계 기록, 자동 로그아웃 → 버튼 방식 결정, 수동 테스트·코드 길이·dev 오류 |
| security-reviewer | 1 | 1단계 로그인 검토(낮음 3건) |
| 훅이 막은 횟수 | 0 | `.claude/logs/edits.log` 참고 |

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
- 근거: 커밋 후 기입 (파일: `proxy.ts`, `app/admin/login/page.tsx`, `app/admin/login/AdminLoginForm.tsx`, `app/login/LoginForm.tsx`)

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
- 근거: 커밋 후 기입 (파일: `app/admin/login/NonAdminNotice.tsx`, `app/admin/login/page.tsx`, `app/admin/login/AdminLoginForm.tsx`)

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
- 근거: 커밋 후 기입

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
- 근거: 커밋 후 기입 (파일: `lib/supabase/server.ts`)

## 4. 느낀 점과 다음에 달리 할 점
(마지막 날 5줄 내외로 작성)
