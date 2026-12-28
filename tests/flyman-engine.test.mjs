import test from "node:test";
import assert from "node:assert/strict";
import {
  BASE_SPEED, BLAST_RADIUS, ENEMIES, HEIGHT, MEDAL_CHANCE, MAX_HEALTH, MAX_BOMBS, MAX_BULLETS, createEnemy,
  freshWorld, itemLetter, missileCooldown, selectEnemy, stepWorld, activateBomb,
} from "../components/game/flyman-engine.ts";

const idle = { dx: 0, dy: 0 };
const noDrop = () => 0.99;
function world() {
  const w = freshWorld(noDrop);
  w.spawn = w.fire = Infinity;
  return w;
}
function enemy(type, x = 300, y = 300) {
  return createEnemy(type, x, noDrop, y);
}
function collect(w, kind, age = 0, phase = 0) {
  w.items.push({ kind, x: w.x, y: w.y, age, phase });
  stepWorld(w, 0, idle, noDrop);
}

test("피격 후 1초 동안 추가 공격 피해를 막습니다", () => {
  const w = world();
  const shoot = () => w.enemyBullets.push({ x: w.x, y: w.y, vx: 0, vy: 0, kind: "sting" });
  shoot(); shoot();
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.health, MAX_HEALTH - 1);
  assert.equal(w.hitInvulnerable, 1);
  shoot();
  stepWorld(w, .5, idle, noDrop);
  assert.equal(w.health, MAX_HEALTH - 1);
  stepWorld(w, .5, idle, noDrop);
  shoot();
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.health, MAX_HEALTH - 2);
});

test("네온 쉴드 소모만으로는 피격 무적이 시작되지 않습니다", () => {
  const w = world();
  w.shield = true;
  const shoot = () => w.enemyBullets.push({ x: w.x, y: w.y, vx: 0, vy: 0, kind: "sting" });
  shoot();
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.shield, false);
  assert.equal(w.health, MAX_HEALTH);
  assert.equal(w.hitInvulnerable, 0);
  shoot();
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.health, MAX_HEALTH - 1);
  assert.equal(w.hitInvulnerable, 1);
});

test("적별 체력과 점수, 이동속도", () => {
  assert.deepEqual(ENEMIES.map(e => e.hp), [9, 2, 30, 7, 5, 10, 1.5, 300]);
  assert.deepEqual(ENEMIES.map(e => e.score), [100, 50, 300, 80, 50, 100, 20, 500]);
  assert.equal(ENEMIES[2].speed, BASE_SPEED * 0.7 * 0.9);
});

test("적 무작위 가중치", () => {
  const counts = Array(6).fill(0);
  for (let i = 0; i < 10000; i++) counts[selectEnemy(() => (i + 0.5) / 10000)]++;
  assert.deepEqual(counts, [3400, 3000, 400, 1500, 400, 1300]);
});

test("디어몬은 3단계부터 8% 확률로 등장하고 공격력 아이템을 남긴다", () => {
  assert.notEqual(selectEnemy(() => .04, 2), 7);
  assert.equal(selectEnemy(() => .079, 3), 7);
  assert.notEqual(selectEnemy(() => .08, 3), 7);
  const w = world();
  const deer = createEnemy(7, 300, noDrop, 300, 1);
  assert.equal(deer.hp, 300);
  w.enemies.push(deer);
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.enemyBullets.length, 3);
  assert.equal(deer.fire, .09 / .85 / .8);
  deer.hp = 1;
  w.bullets.push({ x: deer.x, y: deer.y, vx: 0, vy: 0, damage: 2 });
  stepWorld(w, 0, idle, noDrop);
  assert.ok(w.items.some(item => item.kind === "power"));
});

test("화면 밖 적은 피해와 점수를 발생시키지 않음", () => {
  const w = world();
  w.enemies.push(enemy(0, 200, HEIGHT + 41));
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.health, MAX_HEALTH);
  assert.equal(w.score, 0);
  assert.equal(w.enemies.length, 0);
});

test("기본 탄환 수와 획득 상한", () => {
  const w = world();
  w.fire = 0;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.bullets.length, 1);
  for (let i = 0; i < 10; i++) collect(w, "bullet");
  assert.equal(w.bulletCount, MAX_BULLETS);
  w.fire = 0;
  w.bullets = [];
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.bullets.length, MAX_BULLETS + 1);
});

test("풍뎅이는 다섯 번 연속 발사하고 정지한 뒤 이동", () => {
  const w = world();
  const beetle = enemy(2, 337, 600);
  w.enemies.push(beetle);
  for (let i = 0; i < 100; i++) stepWorld(w, .01, idle, noDrop);
  assert.equal(w.enemyBullets.length, 60);
  assert.equal(beetle.volley, 0);
  assert.equal(beetle.y, 600);
  for (let i = 0; i < 100; i++) stepWorld(w, .01, idle, noDrop);
  assert.ok(beetle.y > 600);
});

test("벌침 발사, 보호막과 파리 충돌", () => {
  const w = world();
  const bee = enemy(0);
  w.enemies.push(bee);
  bee.fire = 0;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.enemyBullets[0].kind, "sting");
  assert.equal(bee.fire, 2.5);
  collect(w, "shield");
  w.enemyBullets.push({ x: w.x, y: w.y, vx: 0, vy: 0, kind: "sting" });
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.shield, false);
  assert.equal(w.health, MAX_HEALTH);
  stepWorld(w, 1, idle, noDrop);
  w.enemies.push(enemy(3, w.x, w.y));
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.slow, 2);
  assert.equal(w.health, MAX_HEALTH);
});

test("금메달 확률과 보상, 모기 하트, 거미 분리", () => {
  const w = world();
  const bee = enemy(0);
  bee.hp = 1;
  w.enemies.push(bee);
  w.bullets.push({ x: bee.x, y: bee.y, vx: 0, vy: 0, damage: 1 });
  let rolls = 0;
  stepWorld(w, 0, idle, () => ++rolls === 1 ? .99 : w.dropRates.medal / 2);
  assert.equal(w.score, 100);
  assert.equal(w.items[0].kind, "medal");
  w.items = [];
  collect(w, "medal");
  assert.equal(w.score, 1600);
  const mosquito = enemy(4, 400, 300);
  const spider = enemy(5, 500, 300);
  mosquito.hp = spider.hp = 1;
  w.enemies.push(mosquito, spider);
  w.bullets.push({ x: 400, y: 300, vx: 0, vy: 0, damage: 1 }, { x: 500, y: 300, vx: 0, vy: 0, damage: 1 });
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.items[0].kind, "heart");
  for (let i = 0; i < 110; i++) stepWorld(w, .01, idle, noDrop);
  assert.equal(w.enemies.filter(e => e.type === 6).length, 10);
  w.health = 2;
  w.items = [];
  collect(w, "heart");
  assert.equal(w.health, 3);
  assert.equal(w.score, 1950);
});

test("미사일 상자 글자 전환과 장비 상한", () => {
  assert.equal(itemLetter({ age: 2.99, phase: 0 }), "T");
  assert.equal(itemLetter({ age: 3, phase: 0 }), "H");
  assert.equal(itemLetter({ age: 6, phase: 0 }), "T");
  const w = world();
  for (let i = 0; i < 7; i++) collect(w, "missile", 0);
  for (let i = 0; i < 7; i++) collect(w, "missile", 3);
  assert.equal(w.tracking, 6);
  assert.equal(w.splash, 6);
  w.missiles = [];
  w.trackingFire = w.splashFire = 0;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.missiles.filter(m => m.kind === "T").length, 6);
  assert.equal(w.missiles.filter(m => m.kind === "S").length, 6);
  assert.ok(Math.abs(w.trackingFire - .5) < 1e-9);
  assert.ok(Math.abs(w.splashFire - .7) < 1e-9);
});

test("미사일 5·6단계는 발사 간격이 0.1초씩 감소한다", () => {
  for (const [level, tracking, splash] of [[4, .7, .9], [5, .6, .8], [6, .5, .7]]) {
    assert.ok(Math.abs(missileCooldown("T", level) - tracking) < 1e-9);
    assert.ok(Math.abs(missileCooldown("S", level) - splash) < 1e-9);
  }
});

test("유도 미사일은 한 적, 범위 미사일은 반경 내 적에 1 피해", () => {
  const w = world();
  const a = enemy(0, 300, 300);
  const b = enemy(0, 300 + BLAST_RADIUS - 5, 300);
  const c = enemy(0, 300 + BLAST_RADIUS + 5, 300);
  w.enemies.push(a, b, c);
  w.missiles.push({ x: 300, y: 300, kind: "T", vx: 0, vy: -1, damage: 1 });
  stepWorld(w, 0, idle, noDrop);
  assert.deepEqual([a.hp, b.hp, c.hp], [8, 9, 9]);
  w.missiles.push({ x: 300, y: 300, kind: "S", vx: 0, vy: -1, damage: 2 });
  stepWorld(w, 0, idle, noDrop);
  assert.deepEqual([a.hp, b.hp, c.hp], [6, 7, 9]);
});

test("아이템은 적 처치 시 확률에 따라 등장", () => {
  for (const kind of ["bullet", "missile", "shield", null]) {
    const w = world();
    const r = w.dropRates;
    const roll = kind === "bullet" ? r.medal + r.bullet / 2
      : kind === "missile" ? r.medal + r.bullet + r.missile / 2
      : kind === "shield" ? r.medal + r.bullet + r.missile + r.shield / 2 : 0.99;
    stepWorld(w, 1, idle, () => roll);
    assert.equal(w.items.length, 0);
    const bee = enemy(0);
    bee.hp = 1;
    w.enemies.push(bee);
    w.bullets.push({ x: bee.x, y: bee.y, vx: 0, vy: 0, damage: 1 });
    let rolls = 0;
    stepWorld(w, 0, idle, () => ++rolls === 1 ? .99 : roll);
    assert.equal(w.items[0]?.kind ?? null, kind);
  }
});

test("게임별 보상 확률은 새로 설정되고 조정 범위 안에 있음", () => {
  const low = freshWorld(() => 0).dropRates;
  const high = freshWorld(() => 1).dropRates;
  for (const key of ["medal", "bullet", "missile", "shield", "bomb"]) {
    assert.ok(low[key] < high[key]);
  }
  assert.equal(MEDAL_CHANCE, .05);
  assert.equal(low.medal, .04);
  assert.equal(high.medal, .08);
  assert.ok(Math.abs(low.shield - (0.07 * 0.9 * 0.8 * 0.8 * 0.6 * 0.9 - .005)) < 1e-9);
  assert.ok(Math.abs(low.bomb - 0.17) < 1e-9);
  assert.ok(Math.abs(high.bomb - 0.23) < 1e-9);
});

test("맵 자연 아이템 확률은 탄환 6.8%, 미사일 15%, 보호막 9%", () => {
  for (const [roll, expected] of [[.067, "bullet"], [.068, "missile"], [.217, "missile"], [.218, "shield"], [.307, "shield"], [.308, null]]) {
    const w = world(); w.itemSpawn = 0;
    let calls = 0;
    stepWorld(w, 0, idle, () => ++calls === 1 ? roll : .99);
    assert.equal(w.items[0]?.kind ?? null, expected);
  }
});

test("스파이리에서 분리된 미니 스파이리는 같은 탄환 무리에 즉시 사라지지 않음", () => {
  const w = world();
  const spider = enemy(5);
  spider.hp = 1;
  w.enemies.push(spider);
  w.bullets.push(...Array.from({ length: 8 }, () => ({ x: spider.x, y: spider.y, vx: 0, vy: 0, damage: 1 })));
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.miniSpiderQueue.length, 10);
  stepWorld(w, .01, idle, noDrop);
  assert.equal(w.enemies.filter(e => e.type === 6).length, 1);
  assert.ok(w.enemies.every(e => e.grace > 0));
  assert.equal(w.miniSpiderQueue.length, 9);
});

test("최대 체력과 최대 장비의 중복 획득 점수", () => {
  const w = world();
  w.bulletCount = MAX_BULLETS;
  w.tracking = w.splash = 6;
  w.shield = true;
  collect(w, "heart");
  collect(w, "bullet");
  collect(w, "missile", 0);
  collect(w, "missile", 3);
  collect(w, "shield");
  assert.equal(w.score, 500 + 700 + 400 + 400 + 200);
  assert.equal(w.health, MAX_HEALTH);
});

test("폭탄은 제한 수량과 지연 폭발을 적용", () => {
  const w = world();
  assert.equal(w.bombs, 3);
  const spider = enemy(5);
  w.enemies.push(spider);
  w.enemyBullets.push({ x: 100, y: 100, vx: 0, vy: 0, kind: "sting" });
  assert.equal(activateBomb(w), true);
  assert.equal(activateBomb(w), false);
  assert.equal(w.bombs, 2);
  stepWorld(w, 0.71, idle, noDrop);
  assert.equal(w.enemies.length, 0);
  assert.equal(w.enemyBullets.length, 0);
  assert.equal(w.score, 100);
  w.bombEffect = 0;
  w.bombs = MAX_BOMBS;
  const beetle = enemy(2);
  beetle.hp = 1;
  w.enemies.push(beetle);
  w.bullets.push({ x: beetle.x, y: beetle.y, damage: 1 });
  let rolls = 0;
  stepWorld(w, 0, idle, () => ++rolls === 1 ? .99 : 0);
  assert.equal(w.bombs, MAX_BOMBS);
});

test("강화 단계별 기본 탄환과 T/S 미사일 각각의 피해", () => {
  for (const level of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const w = world();
    w.bulletCount = level;
    w.fire = 0;
    stepWorld(w, 0, idle, noDrop);
    assert.equal(w.bullets.length, level === 8 ? 9 : level);
    assert.ok(w.bullets.every(b => b.damage === level * 1.5));
    const target = enemy(2);
    w.enemies.push(target);
    w.bullets = [{ ...w.bullets[0], x: target.x, y: target.y }];
    stepWorld(w, 0, idle, noDrop);
    assert.equal(target.hp, 30 - level * 1.5);
    assert.ok(w.bursts.some(b => b.hit));

    if (level > 6) continue;
    for (const kind of ["T", "S"]) {
      const m = world();
      if (kind === "T") m.tracking = level;
      else m.splash = level;
      stepWorld(m, 0, idle, noDrop);
      assert.equal(m.missiles.length, level);
      const damage = level * (kind === "S" ? 2.5 : 1.5);
      assert.ok(m.missiles.every(shot => shot.damage === damage));
      const a = enemy(2);
      const b = enemy(2, 350, 300);
      m.enemies.push(a, b);
      m.missiles = [{ ...m.missiles[0], x: a.x, y: a.y }];
      stepWorld(m, 0, idle, noDrop);
      assert.equal(a.hp, 30 - damage);
      assert.equal(b.hp, kind === "S" ? 30 - damage : 30);
      assert.ok(m.bursts.some(burst => burst.hit));
    }
  }
});

test("90초 후 보스를 처치해야 스테이지 배율이 변경됨", () => {
  const w = world();
  w.elapsed = 89.9;
  stepWorld(w, .2, idle, noDrop);
  assert.equal(w.stage, 1);
  assert.ok(w.boss);
  w.boss.hp = 0;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.stage, 2);
  w.bulletCount = 1;
  w.tracking = w.splash = 1;
  w.fire = w.trackingFire = w.splashFire = 0;
  w.bullets = []; w.missiles = [];
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.bullets[0].damage, 1.875);
  assert.equal(w.missiles.find(m => m.kind === "T").damage, 1.875);
  assert.equal(w.missiles.find(m => m.kind === "S").damage, 3.125);
});

test("스테이지별 새 적 체력 배율은 37%씩 증가", () => {
  assert.equal(createEnemy(2, 300, noDrop, 300, 1).hp, 30);
  assert.ok(Math.abs(createEnemy(2, 300, noDrop, 300, 2).hp - 41.1) < 1e-9);
  assert.ok(Math.abs(createEnemy(2, 300, noDrop, 300, 3).hp - 56.307) < 1e-9);
  assert.ok(Math.abs(createEnemy(6, 300, noDrop, 300, 2).hp - 2.055) < 1e-9);
});

test("공격력 증폭은 10초간 일반 탄환과 미사일에 적용되고 슈퍼 탄환은 고정", () => {
  const w = world();
  collect(w, "power");
  assert.equal(w.powerTime, 10);
  w.fire = 0; w.tracking = w.splash = 1;
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.bullets[0].damage, 3);
  assert.equal(w.missiles.find(m => m.kind === "T").damage, 3);
  assert.equal(w.missiles.find(m => m.kind === "S").damage, 5);
  w.powerTime = .1; w.fire = Infinity;
  stepWorld(w, .2, idle, noDrop);
  assert.equal(w.powerTime, 0);
  w.superTime = 1; w.fire = 0; w.bullets = [];
  stepWorld(w, 0, idle, noDrop);
  assert.equal(w.bullets.length, 11);
  assert.ok(w.bullets.every(b => b.damage === 9999));
});

test("슈퍼모드에서는 디어몬도 공격력 증폭 아이템을 떨어뜨리지 않는다", () => {
  const w = world();
  w.superTime = 5;
  const deer = createEnemy(7, 300, noDrop, 300);
  deer.hp = 1; w.enemies.push(deer);
  w.bullets.push({ x: deer.x, y: deer.y, vx: 0, vy: 0, damage: 2 });
  stepWorld(w, 0, idle, noDrop);
  assert.ok(!w.items.some(item => item.kind === "power"));
  const entering = world();
  entering.items.push({ kind: "power", x: 100, y: 300, age: 0, phase: 0 });
  collect(entering, "super");
  assert.ok(!entering.items.some(item => item.kind === "power"));
});
