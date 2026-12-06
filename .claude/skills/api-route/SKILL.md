---
name: api-route
description: 강의 요청 앱에 새 API Route(app/api/**/route.ts)를 만들거나 기존 API를 고칠 때 사용. 인증·권한 확인, 입력 검증, 오류 응답 형식을 프로젝트 규칙대로 맞춘다.
---

# API Route 만들기 (강의 요청 앱 규칙)

모든 API는 아래 순서와 형식을 그대로 따른다. 화면 코드에서 DB를 직접 바꾸지 않고 반드시 이 API를 거친다.

## 순서
1. **위치**: `app/api/<자원>/route.ts`, 개별 항목은 `app/api/<자원>/[id]/route.ts`. 최신 Next.js에서는 `params`가 Promise이므로 `const { id } = await params;`.
2. **클라이언트**: `import { createClient } from "@/lib/supabase/server";` → `const supabase = await createClient();` (사용자 쿠키 기반. service_role 금지)
3. **인증** (로그인이 필요한 API):
   ```ts
   const { data: { user } } = await supabase.auth.getUser();
   if (!user) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
   ```
4. **권한** (강사 전용 API): `profiles`에서 본인 role을 조회해 `admin`이 아니면 403 `"강사만 사용할 수 있습니다."`
5. **입력 검증**: `await req.json()`을 try/catch로 감싸 실패 시 400. 값은 `lib/validate.ts`의 함수로 검사하고, 실패하면 400과 어떤 칸이 왜 틀렸는지 한국어로 알려 준다. 길이 제한은 `supabase/schema.sql`의 check 조건과 같아야 한다. 클라이언트가 보낸 `requester_id`, `role`은 쓰지 않고 서버에서 `user.id`로 채운다. 요청자(강사 아님)가 보낸 `admin_note`, `confirmed_date`, pending/canceled 외의 `status`는 400으로 거부한다.
6. **DB 호출**: 결과의 `error`를 확인해 `lib/errors.ts`의 `toKoreanError(error)`로 바꾼다.
   - 변환표는 CLAUDE.md의 "DB 오류 코드 → 응답" 표를 그대로 따른다. 표에 없는 오류는 500 "잠시 후 다시 시도해 주세요."
   - update/delete는 `.select()`를 붙여 결과가 0행이면 404로 처리한다(RLS는 오류 없이 0행을 돌려준다).
7. **응답**: 성공은 `NextResponse.json(data, { status: 200 또는 201 })`, 실패는 항상 `{ error: string }`. DB 원문 메시지를 그대로 내보내지 않는다(서버 로그에는 `console.error`로 남긴다).

## 끝낸 뒤
- `CLAUDE.md`의 API 목록 표에 새 API가 없으면 추가한다.
- `npm run build` 통과를 확인한다.
- 사용자에게 수동 테스트 방법(어느 화면에서 무엇을 누르면 되는지, 실패 경우 1개 포함)을 알려 준다.
