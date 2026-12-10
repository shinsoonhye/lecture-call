"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { authErrorMessage } from "@/lib/auth-errors";
import { useResetOnHide } from "@/lib/use-reset-on-hide";

// 로그인하지 않은 상태에서만 보인다. 강사 아닌 계정으로 로그인된 경우는 NonAdminNotice가 맡는다.
export default function AdminLoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  // 로그인 성공 뒤 화면이 숨겨지면 초기화(다시 왔을 때 "로그인 중…"으로 잠기지 않게)
  const markReset = useResetOnHide(() => {
    setEmail("");
    setPassword("");
    setPending(false);
    setError("");
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("이메일과 비밀번호를 입력해 주세요.");
      return;
    }
    setPending(true);
    setError("");
    const { error } = await createClient().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setPending(false);
      setError(authErrorMessage(error, "로그인하지 못했습니다. 잠시 후 다시 시도해 주세요."));
      return;
    }
    // 강사 여부는 /admin 화면(서버)이 확인하고, 아니면 이 화면으로 돌려보낸다.
    markReset();
    router.replace("/admin");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      <div>
        <label htmlFor="admin-email" className="label">
          이메일
        </label>
        <input
          id="admin-email"
          type="email"
          autoComplete="username"
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="admin-password" className="label">
          비밀번호
        </label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          className="input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "로그인 중…" : "로그인"}
      </button>
    </form>
  );
}
