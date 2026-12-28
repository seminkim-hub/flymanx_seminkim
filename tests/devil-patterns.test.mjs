import test from "node:test";
import assert from "node:assert/strict";
import { freshWorld } from "../components/game/flyman-engine.ts";
import { chooseDevilImitation, createBoss, devilTailOrigin, stepBoss } from "../components/game/bosses.ts";

test("보스 레이저 예고만 중앙 경고 대상으로 표시한다", () => {
  for (const stage of [1, 2, 4, 6]) {
    const w = freshWorld();
    w.stage = stage;
    w.boss = createBoss(stage);
    Object.assign(w.boss, { y: 195, pattern: 1, source: stage, timer: 100, next: 0 });
    stepBoss(w, .01, () => .5, () => {}, () => {});
    assert.ok(w.boss.hazards.some(h => h.laser && h.warn > 0));
  }
  const w = freshWorld();
  w.stage = 2; w.boss = createBoss(2);
  Object.assign(w.boss, { y: 195, pattern: 2, timer: 100, next: 0 });
  stepBoss(w, .01, () => .5, () => {}, () => {});
  assert.ok(w.boss.hazards.every(h => !h.laser));
});

test("데빌몬 모방 탄환 피해는 1이고 고유 레이저는 즉사 판정을 유지한다", () => {
  const w = freshWorld();
  w.stage = 6;
  w.boss = createBoss(6);
  Object.assign(w.boss, { y: 195, source: 1, pattern: 0, timer: 100, elapsed: .4, next: 0 });
  stepBoss(w, .01, () => .5, () => {}, () => {});
  assert.ok(w.enemyBullets.length > 0 && w.enemyBullets.every(b => b.damage === 1));
  Object.assign(w.boss, { source: 6, pattern: 1, next: 0, elapsed: 0 });
  stepBoss(w, .01, () => .5, () => {}, () => {});
  assert.equal(w.boss.hazards.at(-1).damage, 5);
});

test("데빌몬은 자체 공격 패턴 3을 선택하지 않는다", () => {
  for (const roll of [0, .25, .5, .75, .999]) {
    const w = freshWorld();
    w.stage = 6;
    w.boss = createBoss(6);
    Object.assign(w.boss, { y: 195, timer: 0 });
    stepBoss(w, .01, () => roll, () => {}, () => {});
    assert.ok(w.boss.source !== 6 || w.boss.pattern === 1);
  }
});

test("데빌몬의 모방 선택은 모든 기술을 포함하고 직전 기술은 피한다", () => {
  const seen = new Set();
  const previous = { source: 3, pattern: 1 };
  for (let i = 0; i < 1000; i++) {
    const pick = chooseDevilImitation(() => (i + .5) / 1000, previous);
    seen.add(`${pick.source}:${pick.pattern}`);
  }
  assert.equal(seen.size, 14);
  assert.ok(!seen.has("3:1"));
});

test("데빌몬의 모방 탄막은 두 배로 분산된다", () => {
  const w = freshWorld();
  w.stage = 6;
  w.boss = createBoss(6);
  Object.assign(w.boss, { y: 195, source: 1, pattern: 0, timer: 100, elapsed: .4, next: 0 });
  stepBoss(w, .01, () => .7, () => {}, () => {});
  assert.equal(w.enemyBullets.length, 14);
  assert.notEqual(w.enemyBullets[0].vx, w.enemyBullets[1].vx);
});
test("데빌몬 레이저는 좌우 45도 범위에서 움직인다", () => {
  const w = freshWorld();
  w.stage = 6;
  w.boss = createBoss(6);
  Object.assign(w.boss, { y: 195, pattern: 1, timer: 100, next: 0 });
  const angles = [];
  for (let i = 0; i < 850; i++) {
    stepBoss(w, .01, () => .5, () => {}, () => {});
    if (w.boss.hazards[0]) angles.push(w.boss.hazards[0].angle);
  }
  assert.ok(angles.some(a => a > .6));
  assert.ok(angles.some(a => a < -.6));
  assert.ok(angles.every(a => Math.abs(a) <= Math.PI / 4));
});

test("데빌몬 레이저는 충전과 방사 중 꼬리 끝을 따라간다", () => {
  const w = freshWorld();
  w.stage = 6;
  w.boss = createBoss(6);
  Object.assign(w.boss, { y: 195, pattern: 1, timer: 100, next: 0 });
  stepBoss(w, .1, () => .5, () => {}, () => {});
  const beam = w.boss.hazards[0];
  assert.equal(beam.followDevilTail, true);
  for (let i = 0; i < 15; i++) {
    w.boss.x += 5;
    stepBoss(w, .1, () => .5, () => {}, () => {});
    const origin = devilTailOrigin(w.boss);
    assert.equal(beam.x, origin.x);
    assert.equal(beam.y, origin.y);
  }
});
