export type ScoreSubmission = {
  run_id: string;
  score: number;
  stage: number;
  play_time_seconds: number;
};

export type RankingEntry = {
  position: number;
  display_name: string | null;
  avatar_url: string | null;
  score: number;
  stage: number;
  created_at: string;
};

export type MyRecords = {
  position: number | null;
  best_score: number;
  best_stage: number;
  best_score_stage: number;
  total_plays: number;
  average_score: number;
  is_new_record: boolean;
  recent: { id: string; score: number; stage: number; play_time_seconds: number; created_at: string }[];
};

export function validSubmission(value: unknown): value is ScoreSubmission {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<ScoreSubmission>;
  return typeof s.run_id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s.run_id) &&
    typeof s.score === "number" && Number.isSafeInteger(s.score) && s.score >= 0 && s.score <= 100000000 &&
    typeof s.stage === "number" && Number.isSafeInteger(s.stage) && s.stage >= 1 && s.stage <= 6 &&
    typeof s.play_time_seconds === "number" && Number.isSafeInteger(s.play_time_seconds) &&
    s.play_time_seconds >= 1 && s.play_time_seconds <= 86400 &&
    s.score <= 20000 + 10000 * s.play_time_seconds &&
    s.stage <= Math.min(6, 1 + Math.floor(s.play_time_seconds / 90));
}

export const formatScore = (score: number) => score.toLocaleString("ko-KR");
