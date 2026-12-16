import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd());
try {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const response = await fetch(url + '/rest/v1/rpc/flyman_leaderboard', {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
    body: '{}', signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  console.log(JSON.stringify({ status: response.status, rows: Array.isArray(data) ? data.length : null,
    fields: Array.isArray(data) && data.length ? Object.keys(data[0]) : [], error: response.ok ? undefined : data.code }));
  if (!response.ok) process.exitCode = 1;
} catch {
  console.error('공개 랭킹 연결을 확인하지 못했습니다.');
  process.exitCode = 1;
}
