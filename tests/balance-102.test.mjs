import test from "node:test";
import assert from "node:assert/strict";
import { freshWorld, stepWorld, ITEM_LIFETIME } from "../components/game/flyman-engine.ts";
import { createBoss, stepBoss, explodeBossProjectile } from "../components/game/bosses.ts";

function bossWorld(stage, pattern) {
  const w = freshWorld(() => .99);
  w.stage = stage;
  w.boss = createBoss(stage);
  Object.assign(w.boss, { y: 195, pattern, timer: 100, elapsed: 0, next: 0 });
  return w;
}
function advance(w, seconds, roll = .2) {
  for (let i = 0; i < Math.round(seconds * 100); i++)
    stepBoss(w, .01, () => roll, () => {}, () => {});
}
test("드라고 드릴과 폭발 반경", () => {
  const w = bossWorld(4, 0);
  advance(w, 3);
  assert.equal(w.enemyBullets.length, 10);
  assert.ok(Math.abs(Math.hypot(w.enemyBullets[0].vx, w.enemyBullets[0].vy) - 345) < 1e-8);
  explodeBossProjectile(w, 100, 100);
  assert.equal(w.boss.hazards[0].width, 110 * 1.05);
});
test("드라고 레이저는 매번 다른 시작 각도를 예고한다", () => {
  const a = bossWorld(4, 1), b = bossWorld(4, 1);
  advance(a, .01, .1); advance(b, .01, .7);
  assert.equal(a.boss.hazards.length, 5);
  assert.notEqual(a.boss.hazards[0].angle, b.boss.hazards[0].angle);
});
test("팅커맨 검기와 요정가루 수량", () => {
  const a = bossWorld(5, 0), b = bossWorld(5, 2);
  advance(a, 5.5); advance(b, 4);
  assert.equal(a.enemyBullets.length, 60);
  assert.equal(b.enemyBullets.length, 120);
  assert.equal(b.enemyBullets[0].sizeScale, 1.15);
  assert.ok(Math.abs(Math.hypot(a.enemyBullets[0].vx, a.enemyBullets[0].vy) - 572) < 1e-8);
  assert.ok(Math.abs(a.enemyBullets[0].vx - a.enemyBullets[1].vx) < 1e-8);
  assert.ok(Math.abs(a.enemyBullets[1].vx - a.enemyBullets[2].vx) < 1e-8);
});
test("팅커맨 어둠 공격은 탄환 24개를 발사한다", () => {
  const w = bossWorld(5, 1);
  advance(w, 3.9);
  assert.equal(w.enemyBullets.length, 24);
  assert.equal(w.boss.hazards[0].kind, "dark");
});
test("모든 아이템은 8초 후 획득 전에 소멸한다", () => {
  const w = freshWorld(() => .99);
  w.spawn = w.fire = w.itemSpawn = Infinity;
  w.items.push({ kind: "medal", x: w.x, y: w.y, age: ITEM_LIFETIME - .1, phase: 0 });
  stepWorld(w, .1, { dx: 0, dy: 0 }, () => .99);
  assert.equal(w.items.length, 0);
  assert.equal(w.score, 0);
});
test("트릴로보 물폭탄은 20개이며 예고와 폭발에 같은 반경을 쓴다", () => {
  const w = bossWorld(3, 2);
  advance(w, 2.4);
  assert.equal(w.boss.next, 20);
  assert.ok(w.boss.hazards.length > 0);
  for (const h of w.boss.hazards) {
    assert.equal(h.kind, "circle");
    assert.ok(Math.abs(h.width - 65 * 1.2 * 1.05) < 1e-8);
  }
});
