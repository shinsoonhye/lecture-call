# 시작 순서 (12/6 ~ 12/10)

## 0. 이 키트 넣기
create-next-app으로 만든 프로젝트 폴더(package.json이 있는 곳)에 이 압축의 내용을 그대로 복사한다.
`.claude` 폴더는 숨김 폴더라 탐색기에서 안 보일 수 있다 — "숨긴 항목" 표시를 켜고 확인.
`env.example`을 복사해 `.env.local`을 만들고 값을 채운다.

## 1. Supabase 기본 (사용자, 20분)
1. 새 프로젝트 생성 (리전 Seoul)
2. SQL Editor → `supabase/schema.sql` 전체 붙여 넣고 Run
3. Project Settings → API에서 URL, anon(publishable) 키를 `.env.local`에 입력
4. **강사 계정**: Authentication → Users → Add user → Create new user (과제용 이메일 + 비밀번호, Auto Confirm User 체크)
   → SQL Editor에서 `schema.sql` 맨 아래 주석의 update 문을 그 이메일로 바꿔 실행

## 2. 이메일 인증코드 (사용자, 20분)
Supabase 기본 메일 서버는 **프로젝트 팀원에게만, 시간당 2통**만 보낸다. 채점자·일반인에게 코드를 보내려면 메일 서버를 연결해야 한다. 가장 쉬운 방법은 Gmail이다.
1. Google 계정 → 보안 → 2단계 인증 켜기 → "앱 비밀번호" 만들기 (16자리. 이 값은 Supabase 화면에만 넣고 코드·채팅·저장소에 적지 않는다)
2. Supabase Authentication → Emails → SMTP Settings → Enable Custom SMTP
   - Host `smtp.gmail.com` / Port `465` / Username 내 Gmail 주소 / Password 앱 비밀번호 / Sender email 내 Gmail 주소 / Sender name `강의 요청`
3. Authentication → Emails → Templates에서 **Magic Link**와 **Confirm signup** 두 템플릿 본문을 아래처럼 바꾼다 (링크 대신 6자리 코드를 보내기 위해)
   ```html
   <h2>강의 요청 로그인 코드</h2>
   <p>아래 6자리 코드를 화면에 입력해 주세요. (1시간 동안 유효)</p>
   <p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
   ```
4. Authentication → Rate Limits에서 이메일 발송 한도가 30/시간 이상인지 확인

## 3. 카카오 로그인 (사용자, 30분)
1. developers.kakao.com → 내 애플리케이션 → 애플리케이션 추가
2. 앱 키의 **REST API 키** = Client ID. 보안 메뉴에서 **Client Secret 생성·활성화** = Client Secret
3. 카카오 로그인 → 활성화 ON, Redirect URI에 `https://<Supabase 프로젝트 주소>.supabase.co/auth/v1/callback` 등록
4. 카카오 로그인 → 동의항목 → **닉네임(profile_nickname)** 만 동의로 설정 (이메일은 개인 앱에서 설정 불가 — 넣으면 KOE205 오류)
5. 플랫폼 → Web 사이트 도메인에 `http://localhost:3000`과 Vercel 주소 등록
6. Supabase Authentication → Sign In / Providers → Kakao: Enable, Client ID·Secret 입력, **Allow users without an email 켜기**
7. Supabase Authentication → URL Configuration → Redirect URLs에 `http://localhost:3000/**` 추가 (배포 후 Vercel 주소도)
8. `.env.local`과 Vercel 환경변수에 `NEXT_PUBLIC_KAKAO_ENABLED=true`를 넣고 서버를 다시 켜거나 다시 배포 (이 값이 없으면 카카오 버튼이 숨겨진다)

## 4. Claude Code 첫 지시 (그대로 입력)
> IDEA.md와 CLAUDE.md, supabase/schema.sql을 읽고 Plan 모드로 강의 요청 앱 MVP 구현 계획을 제시해 줘. 순서는 ① Supabase 클라이언트·middleware·요청자 로그인(이메일 코드+카카오)·`/auth/callback`·강사 로그인 ② 주제 목록·상세 API, MonthCalendar 컴포넌트, 첫 화면 ③ 요청서 작성(달력으로 날짜 선택)과 내 요청(목록·상세·수정·취소) ④ 강사 관리(요청 처리·주제 관리). API는 api-route 스킬을 따르고, 단계마다 npm run build로 확인해 줘. 승인하면 ①부터 시작해.

## 5. 일정
| 날짜 | 할 일 | push |
|---|---|---|
| 12/6(일) 오늘 | 키트 넣기, 1~3 설정, 로그인 3종 + 주제 목록. **빈 화면이라도 Vercel 첫 배포** | 1회차 `chore: 프로젝트 설정과 CLAUDE.md, DB 스키마 추가` |
| 12/7(월) | 달력, 요청서 작성, 내 요청 목록·상세·수정·취소 → security-reviewer 검토 | 2회차 `feat: 달력 날짜 선택과 강의 요청서 작성` |
| 12/8(화) | 강사 화면(요청 상태 변경·확정일·답변·삭제, 주제 관리), 모바일 확인 | 3회차 `feat: 강사용 요청 처리와 주제 관리` |
| 12/9(수) | 배포 환경에서 이메일 코드·카카오 로그인 포함 전체 시연, 오류 수정, README·AI_LOG 정리, 답안지 초안 | 4회차 `docs: README와 AI 활용 기록 정리` |
| 12/10(목) | 시크릿 창에서 최종 점검 후 제출 | |

카카오 설정이 막히면 이메일 코드 로그인만으로 먼저 끝까지 완성하고, 카카오는 마지막에 붙인다.

## 6. Vercel 배포 (사용자)
- GitHub 저장소 Import → Environment Variables에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` 등록 → Deploy
- 배포 후 Supabase URL Configuration: Site URL = Vercel 주소, Redirect URLs에 `https://<vercel주소>/**` 추가
- 카카오 개발자 사이트 Web 도메인에 Vercel 주소 추가

## 7. 채점자용 안내 (답안지 0-1)
- 요청자 기능: 채점자가 **본인 이메일로 코드 로그인**하면 된다고 적는다(이번 제출은 카카오를 끔) (테스트 계정 불필요)
- 강사 기능: 과제용으로 만든 강사 계정 이메일·비밀번호를 적는다 (실제 쓰는 비밀번호 금지)
- 미리 주제 3~4개, 요청 2~3건(접수 1건, 수락·답변 1건)을 만들어 두면 상태 흐름과 달력의 강의 시간 표시(예: 10:00~12:00)를 바로 볼 수 있다. 연락처는 010-0000-0000 같은 가짜 값을 쓴다.
