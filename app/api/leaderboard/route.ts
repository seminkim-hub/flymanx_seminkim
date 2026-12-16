import { createClient } from "@/lib/supabase/server";
import type { MyRecords, RankingEntry } from "@/lib/scores";

export async function GET() {
  const supabase = await createClient();
  const { data: ranking, error } = await supabase.rpc("flyman_leaderboard");
  if (error) return Response.json({ error: "랭킹을 불러오지 못했습니다." }, { status: 500 });
  const { data: { user } } = await supabase.auth.getUser();
  let records: MyRecords | null = null;
  let recordsError = false;
  if (user) {
    const result = await supabase.rpc("flyman_my_records");
    records = result.data as MyRecords | null;
    recordsError = !!result.error;
  }
  return Response.json({ ranking: ranking as RankingEntry[], records, recordsError }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
