import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('점수 저장, 중복 방지, 본인 조회 및 공개 순위', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
      create table auth.identities(user_id uuid, provider text);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
    `);
    for (const file of ['202612160001_flyman_users_scores.sql','202612160002_scores_ranking.sql','202612160003_google_scores_only.sql']) {
      await db.exec(await readFile(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8'));
    }
    const a = '11111111-1111-4111-8111-111111111111';
    const b = '22222222-2222-4222-8222-222222222222';
    const r1 = '33333333-3333-4333-8333-333333333333';
    const r2 = '44444444-4444-4444-8444-444444444444';
    await db.exec(`insert into auth.users values ('${a}','a@example.test','{"full_name":"가"}'), ('${b}','b@example.test','{"full_name":"나"}');
      insert into auth.identities values ('${a}','google'), ('${b}','google');
      set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);
      select public.save_flyman_score('${r1}',1000,1,10);
      select public.save_flyman_score('${r1}',1000,1,10);`);
    await assert.rejects(db.exec(`select public.save_flyman_score('${r1}',1001,1,10)`));
    await db.exec(`select set_config('request.jwt.claim.sub','55555555-5555-4555-8555-555555555555',false)`);
    await assert.rejects(db.exec(`select public.save_flyman_score('${r2}',1000,1,10)`));
    await db.exec(`select set_config('request.jwt.claim.sub','${a}',false)`);
    await assert.rejects(db.exec(`select public.save_flyman_score('${r2}',-1,1,10)`));
    await assert.rejects(db.exec(`insert into public.scores(user_id,score,run_id) values ('${a}',100,'${r2}')`));
    await db.exec(`select set_config('request.jwt.claim.sub','${b}',false);
      select public.save_flyman_score('${r2}',2000,1,20);`);
    const own = (await db.query('select * from public.scores')).rows;
    assert.equal(own.length,1);
    assert.equal(own[0].user_id,b);
    const mine = (await db.query('select public.flyman_my_records() as data')).rows[0].data;
    assert.equal(mine.position,1);
    assert.equal(mine.total_plays,1);
    await db.exec('reset role; set role anon;');
    const rank = (await db.query('select * from public.flyman_leaderboard()')).rows;
    assert.equal(rank.length,2);
    assert.equal(rank[0].score,2000);
    assert.deepEqual(Object.keys(rank[0]).sort(), ['position','display_name','avatar_url','score','stage','created_at'].sort());
    assert.equal((await db.query('select * from public.scores')).rows.length,0);
    await assert.rejects(db.exec('select public.flyman_my_records()'));
    await assert.rejects(db.exec(`select public.save_flyman_score('${r1}',1000,1,10)`));
    await db.exec('reset role');
    assert.equal((await db.query('select * from public.scores')).rows.length,2);
  } finally { await db.close(); }
});
