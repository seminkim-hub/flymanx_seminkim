"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { signInWithGoogle } from "@/lib/supabase/google";

export default function AuthPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("error")) {
      queueMicrotask(() => setError("로그인을 완료하지 못했습니다. 다시 시도해 주세요."));
    }
  }, []);

  async function signIn() {
    setBusy(true);
    setError("");
    try {
      await signInWithGoogle();
    } catch {
      setError("구글 로그인을 시작하지 못했습니다. 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  const close = () => {
    if (window.opener) window.close();
    else window.location.replace("/");
  };

  return <main className="auth-screen">
    <section className="auth-panel" aria-labelledby="auth-title">
      <button className="auth-close" type="button" onClick={close} aria-label="로그인 창 닫기">×</button>
      <Image className="auth-title-image" src="/game/pixel/title.png" alt="FLYMAN X" width={196} height={44} unoptimized />
      <h1 id="auth-title">로그인</h1>
      <p>구글 계정으로 플라이맨 X에 접속하세요.</p>
      <button className="auth-google" type="button" disabled={busy} onClick={signIn}>
        <Image src="/google_logo.png" alt="" width={20} height={20} unoptimized />
        {busy ? "로그인 중…" : "구글로 계속하기"}
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  </main>;
}
