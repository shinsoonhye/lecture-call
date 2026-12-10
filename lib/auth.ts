import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export type Role = "member" | "admin";

export type SessionUser = {
  user: User;
  profile: { name: string; role: Role };
};

// 서버 전용. 로그인하지 않았으면 null.
export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("name, role")
    .eq("id", user.id)
    .maybeSingle();
  if (error) console.error("[getSessionUser] profiles 조회 실패", error);

  return {
    user,
    profile: {
      name: profile?.name ?? "요청자",
      role: profile?.role === "admin" ? "admin" : "member",
    },
  };
}

// 로그인한 요청자만 볼 수 있는 화면에서 호출한다.
export async function requireUser(nextPath: string): Promise<SessionUser> {
  const session = await getSessionUser();
  if (!session) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return session;
}

// 강사 화면에서 호출한다. 실제 데이터 접근 권한은 RLS가 최종 판단한다.
export async function requireAdmin(): Promise<SessionUser> {
  const session = await getSessionUser();
  if (!session) redirect("/admin/login");
  if (session.profile.role !== "admin") redirect("/admin/login?error=not_admin");
  return session;
}

// API용: 이미 만든 서버 클라이언트로 역할만 조회한다. 조회 실패·없음은 member로 취급(막는 쪽).
export async function getRole(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<Role> {
  const { data, error } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (error) console.error("[getRole] profiles 조회 실패", error.code);
  return data?.role === "admin" ? "admin" : "member";
}
