"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { useAuth } from "@/lib/supabase/auth-context";
import { signInWithGoogle } from "@/lib/supabase/google";

export default function AccountMenu() {
  const { user, loading, signOut } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = String(user?.user_metadata?.full_name || user?.email || "플레이어");
  const avatar = typeof user?.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : "";
  const profileContents = <>
    {avatar ? <Image src={avatar} alt="" width={32} height={32} unoptimized referrerPolicy="no-referrer" />
      : <span className="profile-initial" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>}
    <span>{name}</span>
  </>;

  async function logOut() {
    setBusy(true);
    setError("");
    try {
      await signOut();
      dialog.current?.close();
    } catch {
      setError("로그아웃하지 못했습니다. 다시 시도해 주세요.");
    } finally { setBusy(false); }
  }

  async function switchAccount() {
    setBusy(true);
    setError("");
    try {
      if (user) await signOut();
      await signInWithGoogle(true);
    } catch {
      setError("계정 전환을 시작하지 못했습니다. 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  return <>
    {user ? <button className="profile-trigger" type="button" aria-haspopup="dialog" onClick={() => {
      setError("");
      dialog.current?.showModal();
    }}>
      {profileContents}
    </button> : <Link className="google-login-button" href="/auth" aria-disabled={loading}
      onClick={event => { if (loading) event.preventDefault(); }}>
      <Image src="/google_logo.png" alt="" width={20} height={20} unoptimized /> 구글 로그인하기
    </Link>}
    <dialog ref={dialog} className="account-dialog" aria-labelledby="account-dialog-title"
      onCancel={event => { if (busy) event.preventDefault(); }}
      onClick={event => { if (event.target === event.currentTarget && !busy) dialog.current?.close(); }}>
      <section className="account-dialog-content">
        <button className="account-dialog-close" type="button" disabled={busy} aria-label="프로필 창 닫기"
          onClick={() => dialog.current?.close()}>×</button>
        <Image className="auth-title-image" src="/game/pixel/title.png" alt="FLYMAN X" width={196} height={44} unoptimized />
        <h2 id="account-dialog-title">계정 관리</h2>
        {user && <div className="profile-trigger profile-summary">{profileContents}</div>}
        <button className="account-dialog-action" type="button" disabled={busy} onClick={() => void switchAccount()}>
          {busy ? "처리 중…" : "구글 계정 전환"}
        </button>
        {user && <button className="account-dialog-action" type="button" disabled={busy} onClick={() => void logOut()}>로그아웃</button>}
        {error && <p role="alert">{error}</p>}
      </section>
    </dialog>
  </>;
}
