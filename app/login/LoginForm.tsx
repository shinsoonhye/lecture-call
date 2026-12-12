"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { KAKAO_ENABLED } from "@/lib/supabase/env";
import { safeNext } from "@/lib/safe-next";
import { authErrorMessage } from "@/lib/auth-errors";
import { useResetOnHide } from "@/lib/use-reset-on-hide";

const RESEND_SECONDS = 60;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const callbackFailed = searchParams.get("error") === "callback";

  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(
    callbackFailed
      ? KAKAO_ENABLED
        ? "카카오 로그인을 마치지 못했습니다. 다시 시도해 주세요."
        : "로그인을 마치지 못했습니다. 이메일 코드로 다시 시도해 주세요."
      : "",
  );
  const [info, setInfo] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // 로그인에 성공한 뒤 이 화면이 숨겨지면(cacheComponents의 Activity) 처음 상태로 되돌린다.
  // 그대로 두면 로그아웃 후 다시 왔을 때 "확인 중…"으로 잠긴 코드 입력 단계가 되살아난다.
  const markReset = useResetOnHide(() => {
    setStep("email");
    setEmail("");
    setCode("");
    setPending(false);
    setError("");
    setInfo("");
    setCooldown(0);
  });

  // 재전송 대기 시간 카운트다운
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function sendCode() {
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmed) || trimmed.length > 254) {
      setError("올바른 이메일 주소를 입력해 주세요.");
      return false;
    }
    setPending(true);
    setError("");
    setInfo("");
    const { error } = await createClient().auth.signInWithOtp({
      email: trimmed,
      options: { shouldCreateUser: true },
    });
    setPending(false);
    if (error) {
      setError(authErrorMessage(error, "코드를 보내지 못했습니다. 잠시 후 다시 시도해 주세요."));
      return false;
    }
    setEmail(trimmed);
    setCooldown(RESEND_SECONDS);
    setInfo(`${trimmed}(으)로 6자리 코드를 보냈습니다. 메일함(스팸함 포함)을 확인해 주세요.`);
    return true;
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    if (await sendCode()) {
      setCode("");
      setStep("code");
    }
  }

  async function handleCodeSubmit(e: FormEvent) {
    e.preventDefault();
    const token = code.trim();
    if (!/^\d{6}$/.test(token)) {
      setError("메일로 받은 6자리 숫자 코드를 입력해 주세요.");
      return;
    }
    setPending(true);
    setError("");
    const { error } = await createClient().auth.verifyOtp({ email, token, type: "email" });
    if (error) {
      setPending(false);
      setError(authErrorMessage(error, "로그인하지 못했습니다. 코드를 다시 확인해 주세요."));
      return;
    }
    markReset();
    router.replace(next);
    router.refresh();
  }

  async function handleKakao() {
    setPending(true);
    setError("");
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "kakao",
      options: { redirectTo, scopes: "profile_nickname", skipBrowserRedirect: true },
    });
    if (error || !data?.url) {
      setPending(false);
      setError(authErrorMessage(error, "카카오 로그인을 사용할 수 없습니다. 이메일 코드로 로그인해 주세요."));
      return;
    }
    // 카카오가 아직 켜져 있지 않으면 Supabase가 영어 JSON 오류 화면을 보여 주므로 미리 확인한다.
    try {
      const res = await fetch(data.url, { redirect: "manual" });
      if (res.type !== "opaqueredirect" && !res.ok) {
        setPending(false);
        setError("카카오 로그인을 사용할 수 없습니다. 이메일 코드로 로그인해 주세요.");
        return;
      }
    } catch {
      // 확인 요청이 막혀도(네트워크·CORS) 실제 이동은 시도한다
    }
    window.location.assign(data.url);
  }

  return (
    <div className="space-y-5">
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {info && <p className="alert-info">{info}</p>}

      {step === "email" ? (
        <form onSubmit={handleEmailSubmit} className="space-y-3" noValidate>
          <div>
            <label htmlFor="email" className="label">
              이메일
            </label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              required
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={pending}>
            {pending ? "보내는 중…" : "인증 코드 받기"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleCodeSubmit} className="space-y-3" noValidate>
          <div>
            <label htmlFor="code" className="label">
              인증 코드 (6자리)
            </label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              className="input text-center text-2xl tracking-[0.4em]"
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              autoFocus
              required
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={pending}>
            {pending ? "확인 중…" : "로그인"}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary flex-1"
              disabled={pending || cooldown > 0}
              onClick={sendCode}
            >
              {cooldown > 0 ? `코드 다시 받기 (${cooldown}초)` : "코드 다시 받기"}
            </button>
            <button
              type="button"
              className="btn-secondary flex-1"
              disabled={pending}
              onClick={() => {
                setStep("email");
                setError("");
                setInfo("");
              }}
            >
              이메일 다시 입력
            </button>
          </div>
        </form>
      )}

      {KAKAO_ENABLED && (
        <>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            또는
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <button type="button" className="btn-kakao w-full" onClick={handleKakao} disabled={pending}>
            카카오로 로그인
          </button>
        </>
      )}
    </div>
  );
}
