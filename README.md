# 강의 요청 (LectureCall)

> 기관·회사·모임 담당자가 IT 강사에게 강의를 요청하고, 강사가 검토해 수락·거절하고 답변하는 웹앱

**배포 URL: https://lecture-call.vercel.app**

## 해결하려는 문제

지금은 강의 요청이 전화·카톡·이메일로 흩어져 들어온다. 강사는 날짜·인원·장소를 다시 묻고 진행 상황도 따로 관리해야 한다. 요청한 쪽은 답이 올 때까지 상태를 알 수 없다.

강의 요청(LectureCall)은 요청에 필요한 정보를 한 양식으로 받고, 접수부터 완료까지의 상태와 답변을 한곳에 모은다.

| 사용자 | 하는 일 |
|---|---|
| **요청자** — IT 강의가 필요한 기관·회사·모임 담당자 | 주제와 날짜를 골라 강의를 요청하고, 진행 상태와 답변을 확인한다 |
| **강사** — 강의를 제공하는 IT 강사 | 요청을 검토해 일정을 확정하거나 거절하고, 강의 주제를 관리한다 |

## 주요 기능

### 요청자
- 회원가입 없이 이메일 6자리 인증코드로 로그인
- 강의 주제 목록·상세 보기, 원하는 주제가 없으면 맞춤 강의 요청 (보기는 로그인 없이 가능)
- 달력에서 이미 확정된 강의 시간을 확인하고 희망일·대체일 선택 (지난 날짜는 선택 불가)
- 내 요청의 상태와 강사 답변 확인
- 강사가 검토를 시작하기 전(접수 상태)까지 요청 수정·취소

> 카카오 로그인도 코드로 구현했지만, 이번 배포에서는 꺼 두어 버튼이 보이지 않는다. 켜는 방법은 [로컬 실행 방법](#로컬-실행-방법) 아래에 있다.

### 강사
- 이메일·비밀번호 로그인, 강사 전용 관리 화면
- 전체 요청을 상태별(접수·검토 중·수락·거절·취소·완료)로 조회
- 상태 변경, 날짜와 시작·종료 시간 확정, 답변 작성, 요청 삭제
- 이미 확정된 강의와 시간이 겹치면 수락 거부 (같은 날 오전·오후처럼 겹치지 않으면 가능)
- 강의 주제 등록·수정·숨김·삭제

### 요청의 상태 흐름

```mermaid
flowchart LR
  A[접수] --> B[검토 중]
  B --> C[수락]
  B --> D[거절]
  C --> E[완료]
  A -->|요청자만| F[취소]
```

대표적인 흐름이다. 강사는 검토 중을 거치지 않고 바로 수락·거절할 수도 있다. 완료는 수락한 요청만 가능하다.

## 화면

### 1. 첫 화면 — 강의 주제와 맞춤 강의 카드
![첫 화면의 강의 주제 목록과 맞춤 강의 요청 카드](docs/screenshots/01-home.png)

### 2. 예약 현황 달력 — 확정된 강의는 시간만 공개
![12월 24일 칸에 10:00~12:00이 표시된 예약 현황 달력](docs/screenshots/02-calendar.png)

### 3. 강의 요청서 — 달력에서 희망일·대체일 선택
![주제 선택 상자와 희망 날짜 달력이 있는 요청서 작성 화면](docs/screenshots/03-request-form.png)

### 4. 내 요청 — 확정 일정과 강사 답변
![수락된 요청의 확정 일정과 강사 답변이 보이는 내 요청 상세 화면](docs/screenshots/04-my-request.png)

### 5. 강사: 요청 목록 — 상태별 필터
![상태 필터와 요청 3건이 보이는 강사용 요청 목록](docs/screenshots/05-admin-list.png)

### 6. 강사: 요청 처리 — 날짜와 24시간제 시간 확정
![달력에서 확정 날짜를, 선택 상자에서 시작·종료 시간을 고르는 요청 처리 화면](docs/screenshots/06-admin-edit.png)

## 사용 기술

| 구분 | 기술 |
|---|---|
| 프런트엔드·서버 | Next.js 16 (App Router, Route Handlers), React 19, TypeScript (strict) |
| 스타일 | Tailwind CSS 4 (달력도 추가 패키지 없이 직접 구현) |
| 인증 | Supabase Auth (이메일 인증코드, 비밀번호) |
| 데이터베이스 | Supabase Postgres, RLS(행 단위 보안) |
| 배포 | Vercel (main 브랜치에 push하면 자동 배포) |

## 데이터베이스 구조

전체 정의는 [`supabase/schema.sql`](supabase/schema.sql)에 있다.

```mermaid
erDiagram
  profiles ||--o{ lecture_requests : "요청한다"
  topics |o--o{ lecture_requests : "주제로 쓰인다"
  profiles {
    uuid id PK
    text name
    text role
  }
  topics {
    uuid id PK
    text title
    int duration_hours
    boolean is_active
  }
  lecture_requests {
    uuid id PK
    uuid requester_id FK
    uuid topic_id FK
    text organization
    date preferred_date
    text status
    date confirmed_date
    time confirmed_start
    time confirmed_end
    text admin_note
  }
```

(주요 칸만 표시)

- `profiles` — 회원과 역할(`member` 요청자 / `admin` 강사). 처음 로그인할 때 자동으로 만들어진다.
- `topics` — 강사가 관리하는 강의 주제.
- `lecture_requests` — 강의 요청. 요청자 한 명이 여러 건을 요청할 수 있고, 맞춤 강의는 `topic_id`를 비워 둔다.

### 주요 규칙

API에서 확인하는 권한과 규칙을 **DB에서도 한 번 더 막는다.**

| 방법 | 막는 것 |
|---|---|
| **RLS** | 요청자는 자기 요청만 조회·수정할 수 있다. 요청 삭제와 주제 관리는 강사만 할 수 있다. 비로그인 사용자는 요청 테이블에 접근할 수 없다 |
| **트리거** (`guard_lecture_request`) | 요청자가 상태·확정 일정·답변을 정하는 것, 검토가 시작된 요청의 수정·취소, 지난 날짜 요청, 처리 중인 요청이 5건인데 더 요청하는 것, 강사가 요청자의 입력 내용을 바꾸는 것 |
| **시간 겹침 제약** (`no_overlapping_lectures`) | 수락된 강의끼리 시간이 겹치는 것. 10:00~12:00과 12:00~14:00은 겹치지 않는 것으로 본다 |
| **check 제약** | 글자 수·인원 범위, 오프라인·혼합 강의의 장소 누락, 날짜·시간 없는 수락, 시작보다 빠른 종료 시간 |
| **공개 함수** (`list_booked_dates`) | 공개 달력에는 확정된 날짜와 시간만 내보낸다. 기관명·연락처는 나가지 않는다 |

## API 목록

| 메서드 | 경로 | 하는 일 | 권한 |
|---|---|---|---|
| GET | `/api/topics` | 공개 주제 목록 (`?all=1`은 숨김 포함, 강사만) | 누구나 |
| POST | `/api/topics` | 주제 등록 | 강사 |
| PATCH | `/api/topics/[id]` | 주제 수정·숨김 | 강사 |
| DELETE | `/api/topics/[id]` | 주제 삭제 (요청이 있는 주제는 거부) | 강사 |
| GET | `/api/booked-dates` | 확정된 강의의 날짜·시간 | 누구나 |
| POST | `/api/requests` | 강의 요청 작성 | 로그인 |
| GET | `/api/requests` | 요청 목록 (요청자는 내 것, 강사는 전체) | 로그인 |
| GET | `/api/requests/[id]` | 요청 상세 | 본인·강사 |
| PATCH | `/api/requests/[id]` | 요청자: 내용 수정·취소 / 강사: 상태·확정 일정·답변 | 본인·강사 |
| DELETE | `/api/requests/[id]` | 요청 삭제 | 강사 |

오류는 `{ "error": "한국어 메시지" }`와 상태 코드(400·401·403·404·409·429·500)로 응답한다.

## 로컬 실행 방법

Node.js 20.9 이상과 Supabase 프로젝트가 필요하다.

1. 저장소를 받고 패키지를 설치한다.

   ```bash
   git clone https://github.com/shinsoonhye/lecture-call.git
   cd lecture-call
   npm install
   ```

2. `env.example`을 `.env.local`로 복사하고 Supabase 프로젝트의 URL과 anon(publishable) 키를 넣는다. `.env.local`은 커밋하지 않는다.

   ```bash
   cp env.example .env.local
   ```

   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   ```

3. Supabase SQL Editor에 [`supabase/schema.sql`](supabase/schema.sql) 전체를 붙여 넣고 실행한다.

4. 개발 서버를 켜고 http://localhost:3000 을 연다.

   ```bash
   npm run dev
   ```

이메일 코드를 받으려면 Supabase에서 메일 템플릿과 6자리 코드 길이를 설정해야 한다. 메일 설정과 강사 계정 만드는 방법은 [START.md](START.md)에 있다.

**카카오 로그인(선택):** 카카오를 켜려면 [START.md](START.md) 3단계 설정 후 환경변수 `NEXT_PUBLIC_KAKAO_ENABLED`를 `true`로 바꾼다. 로컬은 `.env.local`을 고친 뒤 서버를 다시 켜고, Vercel은 환경변수를 추가한 뒤 다시 배포해야 적용된다. 값이 없으면 로그인 화면에 카카오 버튼이 나오지 않는다.

## AI 활용

이 프로젝트는 Claude Code로 만들었다. 사람이 기획과 설계 결정, 실제 계정 테스트를 맡았고, AI가 구현과 코드 검토를 맡았다.

| 기능 | 파일 | 쓰임 |
|---|---|---|
| CLAUDE.md | [`CLAUDE.md`](CLAUDE.md) | 기술 스택, 권한, 오류 형식처럼 매번 지킬 규칙을 고정 |
| 스킬 `api-route` | [`.claude/skills/api-route/SKILL.md`](.claude/skills/api-route/SKILL.md) | API를 같은 순서(인증 → 권한 → 검증 → DB → 오류 변환)로 작성 |
| 스킬 `ai-log` | [`.claude/skills/ai-log/SKILL.md`](.claude/skills/ai-log/SKILL.md) | AI와 한 작업을 같은 형식으로 기록 |
| 서브에이전트 `security-reviewer` | [`.claude/agents/security-reviewer.md`](.claude/agents/security-reviewer.md) | 단계가 끝날 때마다 보안·권한 검토 (읽기 전용이라 코드는 못 고침) |
| 훅 | [`.claude/settings.json`](.claude/settings.json), [`.claude/hooks/check-secrets.mjs`](.claude/hooks/check-secrets.mjs) | Claude가 파일을 저장할 때마다 비밀키 노출 검사 |

**[AI 활용 기록 (docs/AI_LOG.md)](docs/AI_LOG.md)** — 잘된 사례, 기대와 달랐던 사례, 사람이 고친 사례, 느낀 점
