"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatScore, type MyRecords, type ScoreSubmission } from "@/lib/scores";

export type RunResult = Omit<ScoreSubmission, "run_id">;
export type SaveStatus = "idle" | "saving" | "saved" | "error" | "session-error";

function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const animate = (now: number) => {
      const progress = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(1, (now - start) / 850);
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span aria-label={`${formatScore(value)}점`}>{formatScore(shown)}</span>;
}

export function GameResult({ result, signedIn, status, records, retry, restart, home, endedEarly = false, victory = false }: {
  result: RunResult; signedIn: boolean; status: SaveStatus; records: MyRecords | null;
  retry: () => void; restart: () => void; home: () => void; endedEarly?: boolean; victory?: boolean;
}) {
  return <div className="over-overlay">
    <section className="over-card result-card" aria-labelledby="result-title">
      <h2 id="result-title">{victory ? "최종 승리" : endedEarly ? "플레이 종료" : "게임 오버"}</h2>
      <div className="result-score"><span>최종 점수</span><strong><CountUp value={result.score} /></strong></div>
      <div className="result-stats">
        <div><span>도달 스테이지</span><strong>{result.stage}</strong></div>
        {signedIn && records && <>
          <div><span>내 최고 기록</span><strong>{formatScore(records.best_score)}</strong></div>
          <div><span>전체 순위</span><strong>{records.position ? `${records.position}위` : "기록 없음"}</strong></div>
        </>}
      </div>
      {signedIn && records?.is_new_record && <p className="new-record">NEW RECORD!</p>}
      {signedIn ? <>
        {status === "saving" && <p role="status">저장 중</p>}
        {status === "saved" && <p role="status">저장 완료</p>}
        {(status === "error" || status === "session-error") && <p role="alert">저장 실패 {status === "error" &&
          <button type="button" className="result-retry" onClick={retry}>다시 저장</button>}</p>}
      </> : <div className="result-guest">
        <p>로그인하면 기록이 저장되고 랭킹에 참여할 수 있어요.</p>
        <Link href="/auth" className="google-login-button">구글 로그인하기</Link>
      </div>}
      <div className="over-actions">
        {!endedEarly && <button className="start-button" onClick={restart}>다시 시작</button>}
        <button className="home-button" onClick={home}
          disabled={endedEarly && signedIn && (status === "idle" || status === "saving")}>메인화면</button>
      </div>
    </section>
  </div>;
}
