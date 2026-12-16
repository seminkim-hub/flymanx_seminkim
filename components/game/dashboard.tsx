"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/supabase/auth-context";
import { formatScore, type MyRecords, type RankingEntry } from "@/lib/scores";

export function TrophyIcon() {
  return <svg viewBox="0 0 24 24" width="24" height="24" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#75401d" d="M5 2h14v3h4v7h-4v3h-5v3h4v4H6v-4h4v-3H5v-3H1V5h4z" />
    <path fill="#f5b83f" d="M6 3h12v8h-2v3H8v-3H6zM2 6h3v2H4v2h2v2H3v-2H2zm17 0h3v4h-1v2h-3v-2h2V8h-1zM11 14h2v5h3v2H8v-2h3z" />
    <path fill="#ffe393" d="M8 4h3v2H9v4H8zM9 19h4v1H9z" />
  </svg>;
}

function Avatar({ url, name }: { url: string | null; name: string | null }) {
  const [failed, setFailed] = useState(false);
  return <span className="rank-avatar">
    {url && !failed ? <Image src={url} alt="" width={44} height={44} unoptimized referrerPolicy="no-referrer"
      onError={() => setFailed(true)} /> : <span>{(name || "플").slice(0, 1).toUpperCase()}</span>}
  </span>;
}

const dateLabel = (date: string) => new Date(date).toLocaleDateString("ko-KR");

export function Dashboard() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<"ranking" | "mine">("ranking");
  const [data, setData] = useState<{ ranking: RankingEntry[]; records: MyRecords | null; recordsError: boolean } | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();
    void fetch("/api/leaderboard", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("조회 실패");
        const result = await response.json();
        setData(result);
        setStatus("ready");
      }).catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => controller.abort();
  }, [authLoading, attempt, user?.id]);

  const retry = () => { setStatus("loading"); setAttempt(n => n + 1); };
  const records = data?.records;
  const ranking = data?.ranking ?? [];
  const ownName = String(user?.user_metadata?.full_name || "플레이어");
  const ownAvatar = typeof user?.user_metadata?.avatar_url === "string" ? user.user_metadata.avatar_url : null;

  return <div className="dashboard-body">
    <nav className="guide-sections dashboard-tabs" aria-label="대시보드 항목">
      <button type="button" aria-pressed={tab === "ranking"} onClick={() => setTab("ranking")}>전체 랭킹</button>
      <button type="button" aria-pressed={tab === "mine"} onClick={() => setTab("mine")}>내 기록</button>
    </nav>
    <div className="dashboard-scroll" tabIndex={0}>
      {status === "loading" && <p className="dot-loading" role="status">불러오는 중<span aria-hidden="true"> ● ● ●</span></p>}
      {status === "error" && <div role="alert"><p>대시보드를 불러오지 못했습니다.</p><button onClick={retry}>다시 불러오기</button></div>}
      {status === "ready" && tab === "ranking" && <>
        {ranking.length === 0 ? <p>아직 등록된 점수 기록이 없습니다.</p> : <>
          <div className="rank-podium">
            {[2, 1, 3].map(position => {
              const entry = ranking.find(r => r.position === position);
              return <div key={position} className={`podium-place podium-${position} ${records?.position === position ? "is-mine" : ""}`}>
                <span className="pixel-medal" aria-label={`${position}위`}>{position}</span>
                {entry ? <>
                  <Avatar url={entry.avatar_url} name={entry.display_name} />
                  <strong>{entry.display_name || "플레이어"}</strong>
                  <span className="rank-number">{formatScore(entry.score)}</span>
                </> : <span>기록 없음</span>}
              </div>;
            })}
          </div>
          <div className="rank-list">
            {ranking.filter(r => r.position >= 4).map(entry => <RankRow key={entry.position} entry={entry} mine={records?.position === entry.position} />)}
            {records?.position && records.position > 50 && <RankRow mine entry={{
              position: records.position, display_name: ownName, avatar_url: ownAvatar,
              score: records.best_score, stage: records.best_score_stage, created_at: "",
            }} />}
          </div>
        </>}
        {data?.recordsError && <p role="alert">내 순위를 불러오지 못했습니다. <button onClick={retry}>다시 시도</button></p>}
      </>}
      {status === "ready" && tab === "mine" && (!user ? <div className="dashboard-empty">
        <p>로그인하면 내 기록을 확인할 수 있어요.</p><Link className="google-login-button" href="/auth">구글 로그인하기</Link>
      </div> : data?.recordsError ? <p role="alert">내 기록을 불러오지 못했습니다. <button onClick={retry}>다시 시도</button></p>
        : records && <>
          <div className="record-stats">
            {[["최고 점수", formatScore(records.best_score)], ["최고 스테이지", String(records.best_stage)],
              ["총 플레이", formatScore(records.total_plays)], ["평균 점수", formatScore(records.average_score)]].map(([label, value]) =>
              <div key={label}><span>{label}</span><strong className="rank-number">{value}</strong></div>)}
          </div>
          {records.recent.length === 0 ? <p>아직 저장된 플레이 기록이 없습니다.</p> : <>
            <h3>최근 10판 점수</h3>
            <div className="record-chart" aria-label="최근 점수 막대그래프">
              {[...records.recent].reverse().map((r, i) => <div key={r.id} className="chart-column" title={`${i + 1}판 ${formatScore(r.score)}점`}>
                <span style={{ height: `${Math.max(3, r.score / Math.max(1, ...records.recent.map(x => x.score)) * 100)}%` }} />
              </div>)}
            </div>
            <div className="recent-list">{records.recent.map(r => <div key={r.id}>
              <span>{dateLabel(r.created_at)}</span><span>스테이지 {r.stage}</span><strong className="rank-number">{formatScore(r.score)}</strong>
            </div>)}</div>
          </>}
        </>)}
    </div>
  </div>;
}

function RankRow({ entry, mine }: { entry: RankingEntry; mine: boolean }) {
  return <div className={`rank-row ${mine ? "is-mine" : ""}`}>
    <strong className="rank-number">{entry.position}</strong>
    <Avatar url={entry.avatar_url} name={entry.display_name} />
    <span className="rank-name">{entry.display_name || "플레이어"}{mine && " · 나"}</span>
    <span className="rank-number">{formatScore(entry.score)}</span><small>ST {entry.stage}</small>
  </div>;
}
