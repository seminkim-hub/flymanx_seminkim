import test from 'node:test';
import assert from 'node:assert/strict';
import { freshWorld, stepWorld, createEnemy, itemLetter, activateBomb } from '../components/game/flyman-engine.ts';
import { BOSSES, createBoss, bossDamage, stepBoss } from '../components/game/bosses.ts';

const idle = { dx: 0, dy: 0 };
const noDrop = () => .99;

test('드라고 폭격은 24회 예고 후 복귀한다', () => {
  const w = freshWorld(noDrop);
  w.stage = 4;
  const b = w.boss = createBoss(4);
  Object.assign(b, { y: 195, pattern: -1, timer: 0 });
  stepBoss(w, 0, () => 0, () => {}, () => {});
  assert.ok(b.raid);
  let waves = 0;
  for (let i = 0; i < 140; i++) {
    if (b.raid) waves = Math.max(waves, b.raid.waves);
    stepBoss(w, .1, noDrop, () => {}, () => {});
  }
  assert.equal(waves, 24);
  assert.equal(b.raid, undefined);
  assert.equal(b.y, 195);
});

test('트릴로보 구르기는 이동 경로에서 플레이어와 충돌한다', () => {
  const w = freshWorld(noDrop);
  const b = w.boss = createBoss(3);
  Object.assign(b, { y: 400, x: 200, shield: true, bounce: {
    phase: 'bounce', vx: 650, vy: 0, hits: 0, remaining: 0,
    startX: 200, startY: 400, homeX: 200, homeY: 400, shake: 0
  } });
  w.x = 350; w.y = 400;
  let hits = 0;
  stepBoss(w, .4, noDrop, () => {}, () => { hits++; });
  assert.equal(hits, 1);
  b.bounce.phase = 'groggy'; b.bounce.remaining = 4;
  stepBoss(w, .1, noDrop, () => {}, () => { hits++; });
  assert.equal(hits, 1);
});

test('보스 크기와 공격 영역 배율이 적용된다', () => {
  const w = freshWorld(noDrop);
  w.boss = createBoss(1);
  Object.assign(w.boss, { y: 195, pattern: 1, next: 0, timer: 2 });
  stepBoss(w, 0, noDrop, () => {}, () => {});
  const line = w.boss.hazards[0];
  assert.ok(Math.abs(line.width - 58 * 1.05) < 1e-9);
  assert.ok(Math.abs(line.length - 1250 * 1.05) < 1e-9);
});

test('보스 처치 시 체력이 낮으면 회복한다', () => {
  const w = freshWorld(noDrop);
  w.health = 3; w.boss = createBoss(1); w.boss.hp = 0;
  w.spawn = w.fire = Infinity;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.health, 4);
  assert.equal(w.score, 10000);
});

test('폭탄은 보스 최대 체력의 15%를 깎고 트릴로보 방어막은 피해를 25% 줄인다', () => {
  const w = freshWorld(noDrop);
  w.boss = createBoss(3); w.spawn = w.fire = Infinity;
  w.boss.y = 195;
  assert.equal(activateBomb(w), true);
  stepWorld(w, .71, idle, noDrop);
  assert.equal(w.boss.hp, 28050);
  w.boss.shield = true; w.x = 0; w.y = 900;
  bossDamage(w, 1000, w.boss.x, w.boss.y);
  assert.equal(w.boss.hp, 27300);
});

test('90초 후 보스가 나타나고 처치해야 다음 스테이지가 시작된다', () => {
  const w = freshWorld(noDrop);
  w.spawn = w.fire = Infinity;
  w.elapsed = 90;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.stage, 1);
  assert.equal(w.boss.hp, 11000);
  w.elapsed = 200;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.stage, 1);
  bossDamage(w, 11000, w.x, w.y);
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.stage, 2);
  assert.equal(w.score, 15000);
  assert.equal(w.stageStarted, 200);
  w.elapsed = 289;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.boss, null);
  w.elapsed = 290;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.boss.hp, 22000);
});

test('최종 보스 처치 후 우주 자유 모드에서 계속 플레이한다', () => {
  assert.deepEqual(BOSSES.map(b => b.hp), [11000, 22000, 33000, 49500, 82500, 220000]);
  assert.deepEqual(BOSSES.map(b => b.score), [10000, 25000, 50000, 100000, 200000, 500000]);
  const w = freshWorld(noDrop);
  w.stage = 6; w.boss = createBoss(6); w.boss.hp = 0;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.victory, false);
  assert.equal(w.freeMode, true);
  assert.equal(w.score, 505000);
  stepWorld(w, 1, idle, noDrop);
  assert.equal(w.score, 505000);
  assert.equal(w.boss, null);
  w.elapsed = 10000;
  stepWorld(w, 1, idle, noDrop);
  assert.equal(w.boss, null);
  assert.ok(w.enemies.length > 0);
});

test('슈퍼모드가 끝날 때까지 보스 등장을 미룬다', () => {
  const w = freshWorld(noDrop);
  w.elapsed = 90; w.superTime = 2; w.spawn = w.fire = Infinity;
  stepWorld(w, 1, idle, noDrop);
  assert.equal(w.boss, null);
  stepWorld(w, 1, idle, noDrop);
  assert.equal(w.boss, null);
  stepWorld(w, 0, idle, noDrop);
  assert.ok(w.boss);
});

test('스테이지 후반에 기존 난이도 기준보다 적 생성 간격이 짧아진다', () => {
  const early = freshWorld(noDrop), late = freshWorld(noDrop);
  early.spawn = late.spawn = 0;
  late.elapsed = 80;
  stepWorld(early, 0, idle, noDrop);
  stepWorld(late, 0, idle, noDrop);
  assert.ok(late.spawn < early.spawn);
});

test('보스전에는 슈퍼스타가 떨어지지 않는다', () => {
  const w = freshWorld(noDrop);
  w.boss = createBoss(1); w.spawn = w.fire = Infinity;
  const e = createEnemy(0, 300, noDrop, 300);
  e.hp = 1;
  w.enemies.push(e);
  w.bullets.push({ x: 300, y: 300, vx: 0, vy: 0, damage: 1 });
  stepWorld(w, 0, idle, () => 0);
  assert.ok(w.items.every(i => i.kind !== 'super'));
});

test('보스별 세 패턴이 예고와 발사 상태를 생성한다', () => {
  for (let stage = 1; stage <= 6; stage++) {
    for (const roll of [.1, .45, .8]) {
      const w = freshWorld(noDrop);
      w.stage = stage; w.boss = createBoss(stage); w.boss.y = 195;
      w.boss.timer = 0;
      let spawned = 0;
      for (let i = 0; i < 20; i++) stepBoss(w, .05, () => roll, () => spawned++, () => {});
      assert.ok(w.boss.pattern >= 0);
      assert.ok(w.enemyBullets.length || w.boss.hazards.length || w.boss.shield || w.boss.dashing || spawned,
        '패턴 효과가 있어야 합니다');
    }
  }
});

test('비틀즈 연속 발사, 스파이리 3방향 및 미사일 상자 표기', () => {
  const w = freshWorld(noDrop);
  w.spawn = w.fire = Infinity;
  w.enemies.push(createEnemy(2, 337, noDrop, 600));
  for (let i = 0; i < 10; i++) stepWorld(w, .1, idle, noDrop);
  assert.equal(w.enemyBullets.length, 60);
  const s = freshWorld(noDrop);
  s.spawn = s.fire = Infinity;
  s.enemies.push(createEnemy(5, 300, noDrop, 245));
  stepWorld(s, 0, idle, noDrop);
  assert.equal(s.enemyBullets.length, 3);
  assert.equal(itemLetter({ age: 3, phase: 0 }), 'H');
});
