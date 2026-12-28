import test from "node:test";
import assert from "node:assert/strict";
import { createTrainingWorld, stepWorld } from "../components/game/flyman-engine.ts";
import { BOSSES } from "../components/game/bosses.ts";
import { TRAINING_PRESETS, TRAINING_DIFFICULTIES, formatTrainingTime } from "../components/game/training-config.ts";

test("모든 보스와 난이도의 체력 및 장비를 반영한다", () => {
  for (let stage = 1; stage <= 6; stage++) for (const difficulty of TRAINING_DIFFICULTIES) {
    const w = createTrainingWorld(stage, difficulty.multiplier, TRAINING_PRESETS.max);
    assert.equal(w.boss.hp, Math.round(BOSSES[stage - 1].hp * difficulty.multiplier));
    assert.equal(w.boss.maxHp, w.boss.hp);
    assert.equal(w.bulletCount, 8);
    assert.equal(w.tracking, 6);
    assert.equal(w.splash, 6);
    assert.equal(w.bombs, 5);
    assert.equal(w.shield, true);
  }
});
test("연습 보스 처치 후 다음 스테이지로 넘어가지 않는다", () => {
  const w = createTrainingWorld(2, 1, TRAINING_PRESETS.basic);
  w.boss.hp = 0;
  stepWorld(w, 1 / 60, { dx: 0, dy: 0 });
  assert.equal(w.victory, true);
  assert.equal(w.stage, 2);
  assert.equal(w.boss, null);
  const elapsed = w.elapsed;
  stepWorld(w, 1, { dx: 0, dy: 0 });
  assert.equal(w.elapsed, elapsed);
});
test("연습 시간은 백분의 일 초까지 표시한다", () => {
  assert.equal(formatTrainingTime(75432), "01:15.43");
});
test("연습 모드에서도 보스 피격 시 아이템을 떨어뜨린다", () => {
  const w = createTrainingWorld(1, 1, TRAINING_PRESETS.basic);
  w.fire = 100;
  w.bullets.push({ x: w.boss.x, y: w.boss.y, vx: 0, vy: 0, damage: 1 });
  stepWorld(w, 0.001, { dx: 0, dy: 0 }, () => 0);
  assert.equal(w.items[0]?.kind, "bomb");
  assert.equal(w.boss.dropCooldown, 1);
});
