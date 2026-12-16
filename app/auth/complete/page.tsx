"use client";

import { useEffect } from "react";

export default function AuthComplete() {
  useEffect(() => {
    if (window.opener) {
      window.opener.postMessage({ type: "flyman-auth-complete" }, window.location.origin);
      window.close();
    } else window.location.replace("/");
  }, []);
  return <main className="auth-screen"><p>로그인이 완료되었습니다. 창을 닫아 주세요.</p></main>;
}
