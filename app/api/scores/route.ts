import { createClient } from "@/lib/supabase/server";
import { canSaveScore } from "@/lib/scores-auth";
import { validSubmission, type MyRecords } from "@/lib/scores";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !canSaveScore(user)) return Response.json({ error: "구글 로그인이 필요합니다." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!validSubmission(body)) return Response.json({ error: "점수 정보가 올바르지 않습니다." }, { status: 400 });
  const { error } = await supabase.rpc("save_flyman_score", {
    p_run_id: body.run_id, p_score: body.score, p_stage: body.stage,
    p_play_time_seconds: body.play_time_seconds,
  });
  if (error) {
    const status = error.code === "22023" ? 400 : error.code === "23505" ? 409 : 500;
    return Response.json({ error: "점수를 저장하지 못했습니다." }, { status });
  }
  const { data } = await supabase.rpc("flyman_my_records", { p_run_id: body.run_id });
  return Response.json({ ok: true, records: data as MyRecords | null });
}
