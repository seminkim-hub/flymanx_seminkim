import { createClient } from "@/lib/supabase/server";
import { canSaveScore } from "@/lib/scores-auth";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return Response.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !canSaveScore(user))
    return Response.json({ error: "구글 로그인이 필요합니다." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.run_id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.run_id) ||
    !Number.isInteger(body.boss_stage) || body.boss_stage < 1 || body.boss_stage > 6 ||
    !["easy", "normal", "hard"].includes(body.difficulty) ||
    !Number.isSafeInteger(body.clear_time_ms) || body.clear_time_ms < 1 || body.clear_time_ms > 86400000)
    return Response.json({ error: "연습 기록이 올바르지 않습니다." }, { status: 400 });
  const { error } = await supabase.rpc("save_boss_training", {
    p_run_id: body.run_id, p_boss_stage: body.boss_stage,
    p_difficulty: body.difficulty, p_clear_time_ms: body.clear_time_ms,
  });
  if (error) return Response.json({ error: "연습 시간을 저장하지 못했습니다." }, {
    status: error.code === "23505" ? 409 : error.code === "22023" ? 400 : 500,
  });
  return Response.json({ ok: true });
}
