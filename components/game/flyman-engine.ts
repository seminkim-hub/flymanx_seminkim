import { BOSSES, createBoss, stepBoss, bossDamage, bossContains, explodeBossProjectile, HUNTER_LIFETIME, HUNTER_SPEED, type Boss } from "./bosses.ts";
export const WIDTH = 675;
export const HEIGHT = 1200;
export const BASE_SPEED = 112;
export const MAX_HEALTH = 5;
export const MAX_BOMBS = 5;
export const MAX_BULLETS = 8;
export const MAX_MISSILES = 6;
export const BOMB_DROP_CHANCE = 0.20;
export const MEDAL_CHANCE = 0.05;
export const BLAST_RADIUS = 95;
export const ENEMY_PROJECTILE_SCALE = 1.25;
export const STAGE_SECONDS = 90;
export const FREE_LEVEL_SECONDS = 60;
export const MAX_FREE_LEVEL = 10;
export const SUPER_SECONDS = 15;
export const SUPER_SPAWN_MULTIPLIER = 12;
export const POWER_SECONDS = 10;
export const ITEM_LIFETIME = 8;
export const SUPER_MOVE_MULTIPLIER = 1.3;
const SUPER_MAGNET_RADIUS = 200;
const SUPER_MAGNET_SPEED = 800;
export const SUPER_DROP_CHANCE = 0.008;
export const SUPER_COOLDOWN = 20;
export const SUPER_EXIT_INVULNERABILITY = 3;
export const STAGES = ["숲", "모래사막", "바닷가", "폭풍의 도시", "요정 숲", "마그마 지옥"] as const;

export function stageFactors(stage: number) {
  const round = clamp(stage - 1, 0, STAGES.length - 1);
  return { difficulty: 1.1 ** (round + 2), health: 1.37 ** round, damage: 1.25 ** round, items: 1.08 ** round };
}

export function freeModeScale(level: number) {
  return 1.1 ** (clamp(level, 1, MAX_FREE_LEVEL) - 1);
}

function freeScale(world: World) {
  return world.freeMode ? freeModeScale(world.freeLevel ?? 1) : 1;
}

export const ENEMIES = [
  { id: "bee", name: "호넷", species: "벌", color: "#ffd066", hp: 9, speed: BASE_SPEED, score: 100, detail: "직선 벌침 발사" },
  { id: "butterfly", name: "버터스타", species: "나비", color: "#bfa2ff", hp: 2, speed: BASE_SPEED, score: 50, detail: "8마리씩 8자 비행, 충돌 피해 1" },
  { id: "beetle", name: "비틀즈", species: "풍뎅이", color: "#70d7ad", hp: 50, speed: BASE_SPEED * 0.7 * 0.9, score: 300, detail: "정지 후 전방향 탄환 발사" },
  { id: "fly", name: "플라이어", species: "파리", color: "#79cbe4", hp: 7, speed: BASE_SPEED * 1.6, score: 80, detail: "불규칙 비행, 충돌 시 2초간 연사 감속" },
  { id: "mosquito", name: "하트스틸", species: "모기", color: "#f5a47a", hp: 5, speed: BASE_SPEED * 1.3, score: 50, detail: "충돌 피해 1, 처치 시 힐팩 등장" },
  { id: "spider", name: "스파이리", species: "거미", color: "#ed8795", hp: 10, speed: BASE_SPEED, score: 100, detail: "상단에서 독침을 발사하고 미니 스파이리 10마리 분리" },
  { id: "mini-spider", name: "미니 스파이리", species: "미니 거미", color: "#9bdcff", hp: 1.5, speed: BASE_SPEED * 1.1, score: 20, detail: "스파이리에서 분리" },
  { id: "deermon", name: "디어몬", species: "악마 벌레", color: "#e05a91", hp: 300, speed: BASE_SPEED * .45, score: 500, detail: "6초 동안 빠르게 연사하며 처치 시 파워 업 아이템을 떨어뜨릴 수 있습니다." },
] as const;

export type EnemyType = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type ItemKind = "medal" | "bullet" | "missile" | "shield" | "heart" | "bomb" | "super" | "power";
export type SoundEvent = "shot" | "enemyDie";
export type Enemy = {
  x: number; y: number; originX: number; originY: number; age: number; hp: number;
  type: EnemyType; phase: number; fire: number; drift: number; stop: number; grace: number;
  formationX: number; formationY: number; formationAge: number; volley: number; volleyDelay: number;
  rush?: { vx: number; vy: number; speed: number; departing?: boolean };
  bossSummon?: boolean;
};
type Point = { x: number; y: number };
type Shot = Point & { damage: number };
type PlayerBullet = Shot & { vx: number; vy: number; super?: boolean };
type EnemyBullet = Point & { vx: number; vy: number; kind: "sting" | "radial" | "poison" | "boss" | "hunter" | "dust" | "drill" | "slash"; hp?: number; damage?: number; life?: number; sizeScale?: number; bossAttack?: boolean; homingDelay?: number; turnRate?: number };
type Item = Point & { kind: ItemKind; age: number; phase: number; attracted?: boolean; vx?: number; vy?: number };
type Missile = Shot & { kind: "T" | "S"; vx: number; vy: number; straightFlight?: boolean };
type Burst = Point & { age: number; radius: number; hit?: boolean; pickup?: boolean };
type MiniSpiderLaunch = { x: number; y: number; delay: number; index: number; stage: number };
export type World = {
  training?: boolean;
  x: number; y: number; enemies: Enemy[]; bullets: PlayerBullet[]; enemyBullets: EnemyBullet[];
  items: Item[]; missiles: Missile[]; bursts: Burst[]; fire: number; spawn: number;
  queuedButterflies: number; groupX: number; elapsed: number; score: number;
  health: number; slow: number; bulletCount: number; tracking: number; splash: number;
  trackingFire: number; splashFire: number; shield: boolean;
  bombs: number; bombEffect: number; itemSpawn: number; stage: number;
  dropRates: { medal: number; bullet: number; missile: number; shield: number; bomb: number; power: number };
  soundEvents: SoundEvent[];
  miniSpiderQueue: MiniSpiderLaunch[]; poison: number; poisonTick: number;
  superTime: number; superCooldown: number; invulnerable: number; hitEffect: number; hitInvulnerable: number; bossContactCooldown: number;
  boss: Boss | null; stageStarted: number; victory: boolean; freeMode: boolean; freeLevel: number; jam: number; moveSlow: number; damageDebuff: number; powerTime: number; powerCooldown: number;
};

const POISON_DART_SPEED = 340;
const WASPER_HORNET_SPEED = 320 * .95;

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function itemDelay(random: () => number) {
  return -18 * Math.log(1 - clamp(random(), 0, 0.999999));
}

export function freshWorld(random = Math.random): World {
  // 금메달은 4~6%, 최빈값 5%의 분포로 게임마다 설정합니다.
  const vary = (base: number) => base * (0.9 + random() * 0.2);
  const medalRoll = random();
  const medalMin = .04, medalMax = .06, medalRange = medalMax - medalMin;
  const medal = medalRoll < (MEDAL_CHANCE - medalMin) / medalRange
    ? medalMin + Math.sqrt(medalRoll * medalRange * (MEDAL_CHANCE - medalMin))
    : medalMax - Math.sqrt((1 - medalRoll) * medalRange * (medalMax - MEDAL_CHANCE));
  const powerRoll = random();
  const power = powerRoll < .4
    ? .008 + Math.sqrt(powerRoll * .005 * .002)
    : .013 - Math.sqrt((1 - powerRoll) * .005 * .003);
  const dropRates = {
    medal,
    bullet: vary(0.03 * 0.9 * 0.85),
    missile: vary(0.02 * 0.9),
    shield: vary(0.07 * 0.9 * 0.8 * 0.8 * 0.6) - .005,
    bomb: BOMB_DROP_CHANCE + (random() * 2 - 1) * 0.03,
    power,
  };
  return {
    x: WIDTH / 2, y: HEIGHT * 0.79, enemies: [], bullets: [], enemyBullets: [],
    items: [], missiles: [], bursts: [], fire: 0, spawn: (0.6 + random() * 1.2) / 0.9, queuedButterflies: 0,
    groupX: WIDTH / 2, elapsed: 0, score: 0, health: MAX_HEALTH, slow: 0,
    bulletCount: 1, tracking: 0, splash: 0, trackingFire: 0, splashFire: 0,
    shield: false, bombs: 3, bombEffect: 0, itemSpawn: itemDelay(random), dropRates, stage: 1,
    soundEvents: [], miniSpiderQueue: [], poison: 0, poisonTick: 0,
    superTime: 0, superCooldown: 0, invulnerable: 0, hitEffect: 0, hitInvulnerable: 0, bossContactCooldown: 0, boss: null, stageStarted: 0, victory: false, freeMode: false, freeLevel: 1, jam: 0, moveSlow: 0, damageDebuff: 0, powerTime: 0, powerCooldown: 0,
  };
}

export function createTrainingWorld(stage: number, multiplier: number, loadout: {
  bullet: number; tracking: number; splash: number; shield: boolean; bombs: number; health: number;
}): World {
  const world = freshWorld();
  const boss = createBoss(stage);
  boss.hp = boss.maxHp = Math.round(boss.maxHp * multiplier);
  boss.y = 195;
  return Object.assign(world, {
    training: true, stage, boss, spawn: Infinity, itemSpawn: Infinity,
    bulletCount: loadout.bullet, tracking: loadout.tracking, splash: loadout.splash,
    shield: loadout.shield, bombs: loadout.bombs, health: loadout.health,
  });
}

/** 벌 34%, 나비 30%, 파리 15%, 거미 13%, 풍뎅이와 모기 각각 4%. */
export function selectEnemy(random = Math.random, stage = 1): EnemyType {
  const r = random();
  const weights = [34, 30, 4 * 1.07 ** Math.max(0, stage - 1), 15, 4, 13];
  if (stage >= 3 && r < .08) return 7;
  const selection = stage >= 3 ? (r - .08) / .92 : r;
  const roll = selection * weights.reduce((sum, weight) => sum + weight, 0);
  let threshold = 0;
  for (let i = 0; i < weights.length; i++) {
    threshold += weights[i];
    if (roll < threshold) return i as EnemyType;
  }
  return 5;
}

export function createEnemy(type: EnemyType, x: number, random = Math.random, y = 145, stage = 1): Enemy {
  const healthScale = type === 7 ? 1.37 ** Math.max(0, stage - 3) : stageFactors(stage).health;
  return {
    type, x: clamp(x, 35, WIDTH - 35), originX: clamp(x, 35, WIDTH - 35),
    y, originY: y, age: 0, hp: ENEMIES[type].hp * healthScale, phase: random() * Math.PI * 2,
    fire: type === 0 || type === 2 || type === 5 || type === 7 ? 0 : Infinity,
    drift: random() < 0.5 ? -1 : 1, stop: 0, grace: 0,
    formationX: 0, formationY: 0, formationAge: 0, volley: 0, volleyDelay: 0,
  };
}

function createWorldEnemy(world: World, type: EnemyType, x: number, random: () => number, y = 145, stage = world.stage) {
  const enemy = createEnemy(type, x, random, y, stage);
  enemy.hp *= freeScale(world);
  return enemy;
}

function addItem(world: World, kind: ItemKind, x: number, y: number, random: () => number) {
  if (kind === "power" && (world.superTime > 0 || world.powerTime > 0 || world.powerCooldown > 0)) return;
  const itemX = clamp(x, 20, WIDTH - 20);
  const overlaps = (item: Item) => Math.hypot(item.x - itemX, item.y - y) < 48;
  if (world.items.some(overlaps)) {
    if (kind !== "super") return;
    // 희귀한 슈퍼모드 별은 같은 위치의 일반 아이템을 대신합니다.
    world.items = world.items.filter(item => !overlaps(item));
  }
  const wandering = kind === "missile" || kind === "bullet";
  world.items.push({ kind, x: itemX, y, age: 0, phase: random() < 0.5 ? 0 : 1,
    ...(wandering ? { vx: (random() < .5 ? -1 : 1) * (120 + random() * 100), vy: 100 + random() * 60 } : {}) });
}

function splitSpider(world: World, enemy: Enemy, random: () => number, collided = false) {
  for (let i = 0; i < 10; i++) {
    const sideIndex = i < 5 ? i : i - 5;
    const offsets = [[-28, -22], [-40, -8], [-34, 8], [-20, 23], [-4, 35]];
    const [sideX, sideY] = offsets[sideIndex];
    const side = i < 5 ? -1 : 1;
    world.miniSpiderQueue.push({
      x: clamp(enemy.x + (collided ? side * 12 : 0), 35, WIDTH - 35),
      y: clamp(enemy.y - (collided ? 42 : 0), 145, HEIGHT - 40),
      delay: i * 0.11, index: i, stage: world.stage,
    });
    // 좌우에서 한 마리씩 순서대로 이어져 반쪽 하트 궤적을 만듭니다.
    void sideX; void sideY;
  }
}

function awardScore(world: World, points: number) {
  world.score += points * (world.superTime > 0 ? 2 : 1);
}

function damageEnemy(world: World, enemy: Enemy, random: () => number, damage = 1) {
  if (enemy.hp <= 0) return;
  enemy.hp = Math.max(0, enemy.hp - damage);
  world.bursts.push({ x: enemy.x, y: enemy.y, age: 0, radius: 17, hit: true });
  if (enemy.hp > 0) return;
  awardScore(world, ENEMIES[enemy.type].score);
  world.soundEvents.push("enemyDie");
  world.bursts.push({ x: enemy.x, y: enemy.y, age: 0, radius: 45 });
  if (enemy.type === 5) splitSpider(world, enemy, random);
  if (enemy.type === 7) {
    if (world.superTime > 0 || random() >= .4) return;
    const positions = [[enemy.x, enemy.y], [enemy.x + 60, enemy.y], [enemy.x - 60, enemy.y], [enemy.x, enemy.y + 60]];
    const spot = positions.find(([x, y]) => x >= 20 && x <= WIDTH - 20 &&
      !world.items.some(item => Math.hypot(item.x - x, item.y - y) < 48));
    if (spot) addItem(world, "power", spot[0], spot[1], random);
    else {
      // 겹친 일반 아이템은 보존하고 가장 가까운 위치로 밀어냅니다.
      const x = clamp(enemy.x, 20, WIDTH - 20);
      for (const item of world.items) if (Math.hypot(item.x - x, item.y - enemy.y) < 48) item.x = x < WIDTH / 2 ? x + 52 : x - 52;
      addItem(world, "power", x, enemy.y, random);
    }
    return;
  }
  if (!world.boss && world.superTime <= 0 && world.superCooldown <= 0 && random() < SUPER_DROP_CHANCE) {
    addItem(world, "super", enemy.x, enemy.y, random);
    return;
  }
  if (enemy.type === 4) { addItem(world, "heart", enemy.x, enemy.y, random); return; }
  if (enemy.type === 2 && random() < world.dropRates.bomb) {
    addItem(world, "bomb", enemy.x, enemy.y, random);
    return;
  }
  const drop = random();
  const rates = world.dropRates;
  const scale = stageFactors(world.stage).items;
  const kind = drop < rates.medal * scale ? "medal"
    : drop < (rates.medal + rates.bullet) * scale ? "bullet"
    : drop < (rates.medal + rates.bullet + rates.missile) * scale ? "missile"
    : drop < (rates.medal + rates.bullet + rates.missile + rates.shield) * scale ? "shield"
    : drop < (rates.medal + rates.bullet + rates.missile + rates.shield) * scale + rates.power ? "power" : null;
  if (kind) addItem(world, kind, enemy.x, enemy.y, random);
}

export const HIT_EFFECT_SECONDS = .32;
export const HIT_INVULNERABILITY_SECONDS = 1.5;

function takeHit(world: World, damage = freeScale(world), lethal = false) {
  if (world.superTime > 0 || world.invulnerable > 0 || world.hitInvulnerable > 0) return false;
  world.hitEffect = HIT_EFFECT_SECONDS;
  if (world.shield) {
    world.shield = false;
  } else {
    const previousHealth = world.health;
    world.health = lethal ? 0 : Math.max(0, world.health - damage);
    if (world.health < previousHealth) world.hitInvulnerable = HIT_INVULNERABILITY_SECONDS;
  }
  world.bursts.push({ x: world.x, y: world.y, age: 0, radius: 40 });
  return true;
}

export const MISSILE_SWITCH_SECONDS = 2;

export function itemLetter(item: Pick<Item, "age" | "phase">): "T" | "H" {
  return (Math.floor(item.age / MISSILE_SWITCH_SECONDS) + item.phase) % 2 === 0 ? "T" : "H";
}

function collectItem(world: World, item: Item) {
  if (world.superTime > 0) {
    const points: Record<ItemKind, number> = {
      medal: 1500, bullet: 700, missile: 400, shield: 200, heart: 500, bomb: 200, super: 0, power: 400,
    };
    awardScore(world, points[item.kind]);
    world.bursts.push({ x: world.x, y: world.y, age: 0, radius: 48, pickup: true });
    return;
  }
  switch (item.kind) {
    case "medal": awardScore(world, 1500); break;
    case "bullet":
      if (world.bulletCount >= MAX_BULLETS) awardScore(world, 700);
      else world.bulletCount++;
      break;
    case "missile":
      if (itemLetter(item) === "T") {
        if (world.tracking >= MAX_MISSILES) awardScore(world, 400);
        else {
          world.tracking++;
          world.trackingFire = Math.min(world.trackingFire, missileCooldown("T", world.tracking));
        }
      } else {
        if (world.splash >= MAX_MISSILES) awardScore(world, 400);
        else {
          world.splash++;
          world.splashFire = Math.min(world.splashFire, missileCooldown("S", world.splash));
        }
      }
      break;
    case "shield":
      if (world.shield) awardScore(world, 200);
      else world.shield = true;
      break;
    case "heart":
      awardScore(world, world.health >= MAX_HEALTH ? 500 : 200);
      world.health = Math.min(MAX_HEALTH, world.health + 1);
      break;
    case "bomb": world.bombs = Math.min(MAX_BOMBS, world.bombs + 1); break;
    case "power":
      if (world.powerTime <= 0 && world.powerCooldown <= 0) {
        world.powerTime = POWER_SECONDS;
        world.items = world.items.filter(existing => existing.kind !== "power");
      }
      break;
    case "super":
      for (const enemy of world.enemies) {
        if (enemy.hp > 0) world.bursts.push({ x: enemy.x, y: enemy.y, age: 0, radius: enemy.type === 7 ? 65 : 45 });
      }
      world.enemies = [];
      world.miniSpiderQueue = [];
      world.queuedButterflies = 0;
      world.superTime = SUPER_SECONDS;
      world.superCooldown = 0;
      world.invulnerable = 0;
      world.items = world.items.filter(existing => existing.kind !== "super" && existing.kind !== "power");
      world.health = MAX_HEALTH;
      world.poison = 0;
      world.poisonTick = 0;
      world.slow = 0;
      world.fire = 0;
      break;
  }
  world.bursts.push({ x: world.x, y: world.y, age: 0, radius: 48, pickup: true });
}

export const BOMB_EFFECT_SECONDS = 1.8;

/** 화면에 있는 적과 적 탄환을 정리하고 폭발 연출을 시작합니다. */
export function activateBomb(world: World) {
  if (world.health <= 0 || world.bombs <= 0 || world.bombEffect > 0) return false;
  world.bombs--;
  world.bombEffect = BOMB_EFFECT_SECONDS;
  world.invulnerable = Math.max(world.invulnerable ?? 0, 1);
  return true;
}

function detonateBomb(world: World, random: () => number) {
  // 스파이리가 분리되어 만든 미니 개체까지 함께 정리합니다.
  for (let i = 0; i < world.enemies.length; i++) {
    const enemy = world.enemies[i];
    if (enemy.hp > 0) damageEnemy(world, enemy, random, enemy.hp);
  }
  world.enemies = [];
  world.miniSpiderQueue = [];
  world.enemyBullets = [];
  if (world.boss) {
    world.boss.dashing = false; world.boss.y = 195; world.boss.pattern = -1; world.boss.timer = 2.5;
    world.boss.waitingForClear = true;
    if (world.boss.raid) {
      world.boss.x = world.boss.raid.homeX;
      world.boss.raid = undefined;
      world.boss.hazards = world.boss.hazards.filter(h => !h.aerial);
    }
    bossDamage(world, world.boss.maxHp * 0.07, world.boss.x, world.boss.y);
  }
}

function fireEnemy(world: World, enemy: Enemy) {
  const firstBullet = world.enemyBullets.length;
  if (enemy.type === 0) {
    world.enemyBullets.push({ x: enemy.x, y: enemy.y + 24, vx: 0, vy: 436.8, kind: "sting" });
    enemy.fire = 2.5;
  } else if (enemy.type === 2) {
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI * 2 / 12;
      world.enemyBullets.push({ x: enemy.x, y: enemy.y, vx: Math.cos(angle) * 280,
        vy: Math.sin(angle) * 280, kind: "radial" });
    }
    enemy.stop = 0.9;
  } else if (enemy.type === 5) {
    const angle = Math.PI / 2;
    for (const offset of [-Math.PI / 6, 0, Math.PI / 6]) {
      world.enemyBullets.push({ x: enemy.x, y: enemy.y + 25,
        vx: Math.cos(angle + offset) * POISON_DART_SPEED,
        vy: Math.sin(angle + offset) * POISON_DART_SPEED, kind: "poison" });
    }
    enemy.fire = 3;
  }
  if (enemy.bossSummon) {
    for (let i = firstBullet; i < world.enemyBullets.length; i++) world.enemyBullets[i].bossAttack = true;
  }
}

function launchMissiles(world: World, kind: "T" | "S", count: number) {
  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) / 2) * 18;
    const damage = count * (kind === "S" ? 2.5 : 1.5) * stageFactors(world.stage).damage * freeScale(world) * (world.damageDebuff > 0 ? .8 : 1) * (world.powerTime > 0 ? 2 : 1);
    world.missiles.push({ x: world.x + offset, y: world.y - 28, kind, vx: 0, vy: -1, damage });
  }
}

export function missileCooldown(kind: "T" | "S", level: number) {
  const upgrade = clamp(level, 0, MAX_MISSILES);
  const firstFour = Math.min(upgrade, 4);
  const extra = Math.max(0, upgrade - 4) * 0.1;
  return (kind === "T" ? 1.1 - firstFour * 0.1 : 1.5 - firstFour * 0.15) - extra;
}

function firePlayerBullets(world: World, damageFactor: number) {
  const level = world.bulletCount;
  const add = (offset: number, degrees: number) => {
    const angle = degrees * Math.PI / 180;
    world.bullets.push({ x: world.x + offset, y: world.y - 27,
      vx: Math.sin(angle) * 1280, vy: -Math.cos(angle) * 1280, damage: (1.5 + (level - 1) * .9) * damageFactor });
  };
  if (level <= 4) {
    for (let i = 0; i < level; i++) add((i - (level - 1) / 2) * 16, 0);
  } else if (level < 8) {
    for (let i = 0; i < level; i++) add(0, (i / (level - 1) * 2 - 1) * (level - 4) * 8);
  } else {
    for (const angle of [-24, -8, 8, 24]) {
      add(-5, angle);
      add(5, angle);
    }
    add(0, 0);
  }
}

function fireSuperBullets(world: World) {
  for (const degrees of [-70, -56, -42, -28, -14, 0, 14, 28, 42, 56, 70]) {
    const angle = degrees * Math.PI / 180;
    world.bullets.push({ x: world.x, y: world.y - 30, vx: Math.sin(angle) * 1550,
      vy: -Math.cos(angle) * 1550, damage: 9999, super: true });
  }
}

/** 게임 상태를 한 프레임 진행합니다. 화면 밖으로 나간 적과 아이템은 조용히 제거합니다. */
export function stepWorld(world: World, dt: number, input: { dx: number; dy: number }, random = Math.random) {
  // 개발 중 Fast Refresh가 보존한 이전 게임 상태에도 새 효과음 큐를 준비합니다.
  world.soundEvents ??= [];
  world.superTime ??= 0;
  world.superCooldown ??= 0;
  world.invulnerable ??= 0;
  if (world.health <= 0 || world.victory) return;
  world.elapsed += dt;
  world.stageStarted ??= 0;
  world.victory ??= false;
  world.jam = Math.max(0, (world.jam ?? 0) - dt);
  world.moveSlow = Math.max(0, (world.moveSlow ?? 0) - dt);
  world.damageDebuff = Math.max(0, (world.damageDebuff ?? 0) - dt);
  world.powerCooldown = Math.max(0, (world.powerCooldown ?? 0) - dt);
  const previousPowerTime = world.powerTime ?? 0;
  world.powerTime = Math.max(0, previousPowerTime - dt);
  if (previousPowerTime > 0 && world.powerTime === 0) {
    world.powerCooldown = Math.max(0, 10 - Math.max(0, dt - previousPowerTime));
  }
  if (world.boss && world.boss.hp <= 0) {
    if (world.training) {
      world.bursts.push({ x: world.boss.x, y: world.boss.y, age: 0, radius: 150 });
      world.boss = null;
      world.enemyBullets = [];
      world.enemies = [];
      world.victory = true;
      return;
    }
    awardScore(world, BOSSES[world.stage - 1].score);
    if (world.health >= MAX_HEALTH) awardScore(world, 5000);
    else world.health = Math.min(MAX_HEALTH, world.health + 1);
    world.bursts.push({ x: world.boss.x, y: world.boss.y, age: 0, radius: 150 });
    world.boss = null;
    world.enemyBullets = [];
    world.enemies = [];
    world.miniSpiderQueue = [];
    if (world.stage === STAGES.length) {
      world.freeMode = true;
      world.freeLevel = 1;
      world.stageStarted = world.elapsed;
      world.spawn = 1;
      world.queuedButterflies = 0;
    } else {
      world.stage++;
      world.stageStarted = world.elapsed;
      world.spawn = 1;
    }
  }
  if (!world.freeMode && !world.boss && world.superTime <= 0 && world.elapsed - world.stageStarted >= STAGE_SECONDS) {
    world.boss = createBoss(world.stage);
    world.items = world.items.filter(item => item.kind !== "super");
    world.enemies = [];
    world.enemyBullets = [];
    world.miniSpiderQueue = [];
    world.queuedButterflies = 0;
  }
  const factors = stageFactors(world.stage);
  if (world.freeMode) {
    const level = Math.min(MAX_FREE_LEVEL, 1 + Math.floor((world.elapsed - world.stageStarted) / FREE_LEVEL_SECONDS));
    const previous = world.freeLevel ?? 1;
    if (level > previous) {
      const ratio = freeModeScale(level) / freeModeScale(previous);
      for (const enemy of world.enemies) enemy.hp *= ratio;
      world.freeLevel = level;
    }
  }
  const freeMultiplier = freeScale(world);
  // 각 스테이지의 기존 출현 빈도를 기준으로 보스 직전까지 점진적으로 증가합니다.
  const spawnRamp = 1.15 * (world.freeMode ? 1.5 : 1 + 0.5 * clamp((world.elapsed - world.stageStarted) / STAGE_SECONDS, 0, 1));
  const damageFactor = factors.damage * freeMultiplier * (world.damageDebuff > 0 ? .8 : 1) * (world.powerTime > 0 ? 2 : 1);
  const previousBombEffect = world.bombEffect;
  world.bombEffect = Math.max(0, world.bombEffect - dt);
  if (previousBombEffect > 1.1 && world.bombEffect <= 1.1) detonateBomb(world, random);
  const attackDt = dt * (world.slow > 0 ? 0.5 : 1);
  const superActive = world.superTime > 0;
  world.superCooldown = Math.max(0, world.superCooldown - dt);
  world.invulnerable = Math.max(0, world.invulnerable - dt);
  world.hitInvulnerable = Math.max(0, (world.hitInvulnerable ?? 0) - dt);
  world.bossContactCooldown = Math.max(0, (world.bossContactCooldown ?? 0) - dt);
  world.hitEffect = Math.max(0, (world.hitEffect ?? 0) - dt);
  world.slow = Math.max(0, world.slow - dt);
  const length = Math.hypot(input.dx, input.dy) || 1;
  const moveMultiplier = (superActive ? SUPER_MOVE_MULTIPLIER : 1) * (world.moveSlow > 0 ? 0.8 : 1);
  world.x = clamp(world.x + input.dx / length * 220 * moveMultiplier * dt, 38, WIDTH - 38);
  world.y = clamp(world.y + input.dy / length * 680 * moveMultiplier * dt, 145, HEIGHT - 48);

  // 공격 불가 상태에서는 발사 시간을 누적하지 않습니다.
  const canFire = world.jam <= 0;
  if (!canFire) world.fire = Math.max(0, world.fire);
  else world.fire -= attackDt;
  if (world.fire <= 0 && canFire) {
    if (superActive) fireSuperBullets(world);
    else firePlayerBullets(world, damageFactor);
    world.soundEvents.push("shot");
    world.fire = Math.max(0, world.fire + (superActive ? 0.0375 : 0.19 / (1 + world.bulletCount * 0.1)));
  }
  if (!canFire) {
    world.trackingFire = Math.max(0, world.trackingFire);
    world.splashFire = Math.max(0, world.splashFire);
  }
  if (!superActive && canFire && world.tracking > 0) {
    world.trackingFire -= attackDt;
    if (world.trackingFire <= 0) {
      launchMissiles(world, "T", world.tracking);
      world.trackingFire = missileCooldown("T", world.tracking);
    }
  }
  if (!superActive && canFire && world.splash > 0) {
    world.splashFire -= attackDt;
    if (world.splashFire <= 0) {
      launchMissiles(world, "S", world.splash);
      world.splashFire = missileCooldown("S", world.splash);
    }
  }

  world.spawn -= dt * (superActive ? SUPER_SPAWN_MULTIPLIER : 1);
  if (!world.boss && world.spawn <= 0) {
    if (world.queuedButterflies > 0) {
      const index = 8 - world.queuedButterflies;
      world.enemies.push(createWorldEnemy(world, 1, world.groupX + (index - 3.5) * 13, random, 145, world.stage));
      world.queuedButterflies--;
      world.spawn = (world.queuedButterflies ? 0.16 + random() * 0.16 : (0.6 + random() * 1.2) / 0.9) / factors.difficulty / spawnRamp / freeMultiplier;
    } else {
      const type = selectEnemy(random, world.stage);
      const x = 90 + random() * (WIDTH - 180);
      if (type === 1) {
        world.groupX = x;
        world.queuedButterflies = 8;
        world.spawn = 0;
      } else {
        world.enemies.push(createWorldEnemy(world, type, x, random, 145, world.stage));
        world.spawn = (0.6 + random() * 1.2) / 0.9 / factors.difficulty / spawnRamp / freeMultiplier;
      }
      if (world.stage > 1 && random() < Math.min(0.65, (factors.difficulty - 1) * 0.7)) {
        world.enemies.push(createWorldEnemy(world, type === 1 ? 0 : type, WIDTH - x, random, 145, world.stage));
      }
    }
  }

  for (const launch of world.miniSpiderQueue) launch.delay -= dt;
  const readyMini = world.miniSpiderQueue.filter((launch) => launch.delay <= 0);
  world.miniSpiderQueue = world.miniSpiderQueue.filter((launch) => launch.delay > 0);
  for (const launch of readyMini) {
    const mini = createWorldEnemy(world, 6, launch.x, random, launch.y, launch.stage);
    const formation = [[-28, -22], [-40, -8], [-34, 8], [-20, 23], [-4, 35]] as const;
    const [offsetX, offsetY] = formation[launch.index < 5 ? launch.index : launch.index - 5];
    mini.formationX = offsetX * (launch.index < 5 ? -1 : 1);
    mini.formationY = offsetY;
    mini.grace = 0.35;
    world.enemies.push(mini);
  }

  world.itemSpawn -= dt;
  if (world.itemSpawn <= 0) {
    const roll = random();
    const kind: ItemKind | null = roll < .068 ? "bullet" : roll < .218 ? "missile" : roll < .308 ? "shield" : null;
    if (kind) addItem(world, kind, 45 + random() * (WIDTH - 90), 145, random);
    world.itemSpawn = itemDelay(random) / factors.items;
  }

  for (const bullet of world.bullets) { bullet.x += bullet.vx * dt; bullet.y += bullet.vy * dt; }
  for (const enemy of world.enemies) {
    enemy.age += dt;
    enemy.grace = Math.max(0, enemy.grace - dt);
    if (enemy.rush) {
      if (enemy.age < 2) {
        const dx = world.x - enemy.x, dy = world.y - enemy.y;
        const distance = Math.hypot(dx, dy) || 1;
        const desiredX = dx / distance * enemy.rush.speed, desiredY = dy / distance * enemy.rush.speed;
        const turn = Math.min(1, dt * 7);
        enemy.rush.vx += (desiredX - enemy.rush.vx) * turn;
        enemy.rush.vy += (desiredY - enemy.rush.vy) * turn;
      } else if (!enemy.rush.departing) {
        // 추적이 끝나면 현재 방향으로 속도를 유지하며 화면 밖으로 나갑니다.
        const speed = Math.hypot(enemy.rush.vx, enemy.rush.vy);
        if (speed > 1) {
          enemy.rush.vx = enemy.rush.vx / speed * enemy.rush.speed;
          enemy.rush.vy = enemy.rush.vy / speed * enemy.rush.speed;
        } else {
          enemy.rush.vx = 0;
          enemy.rush.vy = enemy.y < HEIGHT / 2 ? -enemy.rush.speed : enemy.rush.speed;
        }
        enemy.rush.departing = true;
      }
      enemy.x += enemy.rush.vx * dt;
      enemy.y += enemy.rush.vy * dt;
      continue;
    }
    if (enemy.type === 2) {
      if (enemy.fire <= 0 && enemy.y <= HEIGHT && enemy.volley === 0) {
        enemy.volley = 5; enemy.volleyDelay = 0; enemy.fire = 5;
      }
      if (enemy.volley > 0) {
        enemy.volleyDelay -= dt;
        if (enemy.volleyDelay <= 0) {
          fireEnemy(world, enemy); enemy.volley--; enemy.volleyDelay += .24;
        }
      }
      if (enemy.stop > 0) enemy.stop = Math.max(0, enemy.stop - dt);
      else enemy.y += ENEMIES[enemy.type].speed * dt;
      enemy.fire -= dt;
    } else if (enemy.type === 7) {
      enemy.y += ENEMIES[7].speed * dt;
      enemy.x = clamp(enemy.originX + Math.sin(enemy.age * 1.2 + enemy.phase) * 40, 40, WIDTH - 40);
      enemy.fire -= dt;
      if (enemy.age % 9 < 6 && enemy.y < HEIGHT && enemy.fire <= 0) {
        for (const offset of [-.12, 0, .12]) world.enemyBullets.push({ x: enemy.x, y: enemy.y + 28,
          vx: Math.sin(offset) * 520, vy: Math.cos(offset) * 520, kind: "radial" });
        enemy.fire = .09 / .85 / .8;
      }
    } else if (enemy.type === 5) {
      if (enemy.y < 245) enemy.y = Math.min(245, enemy.y + 34 * dt);
      else enemy.x = clamp(enemy.originX + Math.sin(enemy.age * 0.8 + enemy.phase) * 24, 40, WIDTH - 40);
      enemy.fire -= dt;
      if (enemy.fire <= 0) fireEnemy(world, enemy);
    } else {
      if (enemy.type !== 6) enemy.y += ENEMIES[enemy.type].speed * dt;
      enemy.fire -= dt;
      if (enemy.type === 0 && enemy.fire <= 0 && enemy.y <= HEIGHT) fireEnemy(world, enemy);
    }
    if (enemy.type === 1) {
      const t = enemy.age * 1.9 + enemy.phase;
      enemy.x = clamp(enemy.originX + Math.sin(t) * 45 * 1.3, 34, WIDTH - 34);
      enemy.y = enemy.originY + enemy.age * BASE_SPEED + 38 * (Math.sin(t * 2) - Math.sin(enemy.phase * 2));
    } else if (enemy.type === 3) {
      enemy.x = clamp(enemy.x + Math.sin(enemy.age * 4 + enemy.phase) * 145 * dt, 34, WIDTH - 34);
    } else if (enemy.type === 6) {
      enemy.formationAge += dt;
      const formationFade = Math.max(0, 1 - enemy.formationAge / 1.4);
      const dx = world.x + enemy.formationX * formationFade - enemy.x + Math.sin(enemy.age * 3 + enemy.phase) * 22;
      const dy = world.y + enemy.formationY * formationFade - enemy.y + Math.cos(enemy.age * 2.3 + enemy.phase) * 18;
      const distance = Math.hypot(dx, dy) || 1;
      const ramp = Math.min(1, enemy.formationAge / 2);
      const speed = BASE_SPEED * 2 * (1 + ramp * 0.2);
      enemy.x = clamp(enemy.x + dx / distance * speed * dt, 24, WIDTH - 24);
      enemy.y = clamp(enemy.y + dy / distance * speed * dt, 145, HEIGHT - 35);
    } else if (enemy.type === 4) {
      const sway = Math.sin(enemy.age * 3 + enemy.phase) * 55;
      enemy.x = clamp(enemy.x + sway * dt, 34, WIDTH - 34);
    }
  }

  if (world.boss) stepBoss(world, dt, random,
    (x, y, rush) => {
      if (world.training && !rush) return;
      const enemy = createEnemy(0, x, random, y, world.stage);
      enemy.bossSummon = true;
      if (rush) {
        enemy.x = x;
        const dx = world.x - enemy.x, dy = world.y - enemy.y;
        const distance = Math.hypot(dx, dy) || 1;
        enemy.fire = Infinity;
        const speed = WASPER_HORNET_SPEED * .85;
        enemy.rush = { vx: dx / distance * speed, vy: dy / distance * speed, speed };
      }
      world.enemies.push(enemy);
    },
    (damage, lethal, contact) => {
      if (contact && world.bossContactCooldown > 0) return;
      const shielded = world.shield;
      if (takeHit(world, damage, lethal) && contact && shielded && !world.shield) {
        // 한 번 막은 몸통 접촉이 바로 체력 피해로 이어지지 않게 합니다.
        world.bossContactCooldown = HIT_INVULNERABILITY_SECONDS;
      }
    });

  const hitBoss = (damage: number, x: number, y: number) => {
    if (!world.boss || !bossDamage(world, damage, x, y)) return;
    world.bursts.push({ x, y, age: 0, radius: 20, hit: true });
    if (world.boss.dropCooldown <= 0) {
      const roll = random();
      const dropChance = .012 * (world.stage === 6 ? 1.15 : 1);
      if (roll < dropChance) {
        const kinds: ItemKind[] = ["bomb", "heart", "shield", "bullet", "missile", "power"];
        addItem(world, kinds[Math.floor(random() * kinds.length)], x, y, random);
        world.boss.dropCooldown = 1;
      }
    }
  };

  for (const bullet of world.bullets) {
    const target = world.enemies.find((enemy) => enemy.hp > 0 && enemy.grace <= 0 && bullet.y > 0 &&
      Math.abs(bullet.x - enemy.x) < (enemy.type === 7 ? 34 : (enemy.type === 6 ? 14 : 25) * .85) + (bullet.super ? 15 : 0) &&
      Math.abs(bullet.y - enemy.y) < (enemy.type === 7 ? 36 : (enemy.type === 6 ? 16 : 27) * .85) + (bullet.super ? 15 : 0));
    if (target) {
      bullet.y = -100;
      damageEnemy(world, target, random, bullet.damage);
    } else if (world.boss && world.boss.hp > 0 && bossContains(world.boss, bullet.x, bullet.y)) {
      hitBoss(bullet.damage, bullet.x, bullet.y); bullet.y = -100;
    } else {
      const hunter = world.enemyBullets.find(h => h.kind === "hunter" && (h.hp ?? 0) > 0 &&
        Math.hypot(h.x - bullet.x, h.y - bullet.y) < 18);
      if (hunter) {
        hunter.hp = (hunter.hp ?? 150) - bullet.damage; bullet.y = -100;
        world.bursts.push({ x: hunter.x, y: hunter.y, age: 0, radius: 20, hit: true });
      }
    }
  }

  for (const missile of world.missiles) {
    if (missile.kind === "T" && !missile.straightFlight) {
      let nearest: Enemy | undefined;
      let distance = Infinity;
      for (const enemy of world.enemies) {
        const d = Math.hypot(enemy.x - missile.x, enemy.y - missile.y);
        if (enemy.hp > 0 && enemy.grace <= 0 && d < distance) { nearest = enemy; distance = d; }
      }
      if (nearest && distance > 0) {
        missile.vx = (nearest.x - missile.x) / distance;
        missile.vy = (nearest.y - missile.y) / distance;
      } else if (!nearest) {
        // 추적 대상이 없으면 마지막 비행 방향을 유지하고 재탐색하지 않습니다.
        missile.straightFlight = true;
      }
    }
    const speed = missile.kind === "T" ? 729 : 924;
    missile.x += missile.vx * speed * dt;
    missile.y += missile.vy * speed * dt;
    const target = world.enemies.find((enemy) => enemy.hp > 0 && enemy.grace <= 0 &&
      Math.hypot(enemy.x - missile.x, enemy.y - missile.y) < (enemy.type === 7 ? 38 : (enemy.type === 6 ? 19 : 29) * .85));
    if (target) {
      if (missile.kind === "S") {
        const x = target.x;
        const y = target.y;
        const affected = world.enemies.filter((enemy) => enemy.hp > 0 && enemy.grace <= 0 && Math.hypot(enemy.x - x, enemy.y - y) <= BLAST_RADIUS);
        for (const enemy of affected) damageEnemy(world, enemy, random, missile.damage);
        world.bursts.push({ x, y, age: 0, radius: BLAST_RADIUS });
      } else damageEnemy(world, target, random, missile.damage);
      if (world.boss && missile.kind === "S" && Math.hypot(world.boss.x - target.x, world.boss.y - target.y) < BLAST_RADIUS + 80)
        hitBoss(missile.damage, missile.x, missile.y);
      missile.y = HEIGHT + 100;
    } else if (world.boss && world.boss.hp > 0 && bossContains(world.boss, missile.x, missile.y)) {
      hitBoss(missile.damage, missile.x, missile.y); missile.y = HEIGHT + 100;
    }
  }

  for (const enemy of [...world.enemies]) {
    if (enemy.hp <= 0 || enemy.grace > 0 || Math.hypot(enemy.x - world.x, enemy.y - world.y) >= (enemy.type === 7 ? 42 : 38 * .85)) continue;
    if (superActive) { damageEnemy(world, enemy, random, enemy.hp); continue; }
    enemy.hp = 0;
    if (enemy.rush) world.bursts.push({ x: enemy.x, y: enemy.y, age: 0, radius: 55 });
    if (enemy.type === 3) {
      if (world.invulnerable <= 0 && world.hitInvulnerable <= 0) {
        world.slow = 2; world.hitEffect = HIT_EFFECT_SECONDS;
      }
      world.bursts.push({ x: enemy.x, y: enemy.y, age: 0, radius: 45 });
    } else {
      takeHit(world);
      if (enemy.type === 5) splitSpider(world, enemy, random, true);
    }
  }

  for (const bullet of world.enemyBullets) {
    if (bullet.kind === "drill") {
      bullet.life = (bullet.life ?? 0) - dt;
      if (bullet.life <= 0) {
        explodeBossProjectile(world, bullet.x, bullet.y); bullet.x = -100; continue;
      }
    }
    if (bullet.kind === "hunter") {
      if ((bullet.hp ?? 0) <= 0) { bullet.x = -100; continue; }
      bullet.life = (bullet.life ?? HUNTER_LIFETIME) - dt;
      if (bullet.life <= 0) { bullet.x = -100; continue; }
      const dx = world.x - bullet.x, dy = world.y - bullet.y;
      const d = Math.hypot(dx, dy) || 1;
      if ((bullet.homingDelay ?? 0) > 0) {
        bullet.homingDelay = Math.max(0, (bullet.homingDelay ?? 0) - dt);
      } else if (bullet.turnRate) {
        const current = Math.atan2(bullet.vy, bullet.vx);
        const target = Math.atan2(dy, dx);
        const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
        const angle = current + Math.max(-bullet.turnRate * dt, Math.min(bullet.turnRate * dt, difference));
        bullet.vx = Math.cos(angle) * HUNTER_SPEED; bullet.vy = Math.sin(angle) * HUNTER_SPEED;
      } else {
        bullet.vx = dx / d * HUNTER_SPEED; bullet.vy = dy / d * HUNTER_SPEED;
      }
    }
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    const regularProjectile = bullet.kind === "sting" || bullet.kind === "poison" || bullet.kind === "radial";
    const projectilePadding = regularProjectile ? 8 * (ENEMY_PROJECTILE_SCALE - 1) : 8 * ((bullet.sizeScale ?? 1) - 1);
    if (Math.hypot(bullet.x - world.x, bullet.y - world.y) < 23 * .85 + projectilePadding) {
      if (superActive || world.invulnerable > 0 || world.hitInvulnerable > 0) { bullet.x = -100; continue; }
      if (bullet.kind === "dust") {
        if (!world.shield) { if (takeHit(world, 0)) { world.jam = 2; world.moveSlow = 1; } }
        else takeHit(world);
      } else if (bullet.kind === "poison") {
        if (world.shield) takeHit(world);
        else if (takeHit(world, 0)) { world.poison = 4; world.poisonTick = 0; }
      } else {
        const wasShielded = world.shield;
        const accepted = takeHit(world, bullet.kind === "boss" ? (bullet.damage ?? 1) : freeScale(world));
        if (bullet.kind === "hunter" && accepted && !wasShielded) {
          world.slow = 2; world.damageDebuff = 2;
        }
      }
      bullet.x = -100;
    }
  }

  world.enemyBullets = world.enemyBullets.filter(b => b.kind !== "hunter" || (b.hp ?? 0) > 0);
  if (world.poison > 0 && !superActive) {
    world.poisonTick += dt;
    while (world.poisonTick >= 1 && world.poison > 0) {
      if (world.invulnerable <= 0 && world.hitInvulnerable <= 0) {
        world.health = Math.max(0, world.health - 0.5 * freeMultiplier);
        world.hitInvulnerable = HIT_INVULNERABILITY_SECONDS;
        world.hitEffect = HIT_EFFECT_SECONDS;
      }
      world.poison -= 1;
      world.poisonTick -= 1;
    }
  }

  world.items = world.items.filter(item => item.age + dt < ITEM_LIFETIME);
  for (const item of world.items) {
    item.age += dt;
    const dx = world.x - item.x;
    const dy = world.y - item.y;
    const distance = Math.hypot(dx, dy);
    if (world.superTime > 0 && distance <= SUPER_MAGNET_RADIUS) item.attracted = true;
    if (world.superTime > 0 && item.attracted) {
      const travel = Math.min(distance, SUPER_MAGNET_SPEED * dt);
      if (distance > 0) { item.x += dx / distance * travel; item.y += dy / distance * travel; }
    } else if (item.kind === "missile" || item.kind === "bullet") {
      item.vx ??= item.phase ? 160 : -160;
      item.vy ??= 130;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      const margin = 20;
      if (item.x <= margin || item.x >= WIDTH - margin) {
        const left = item.x <= margin;
        item.x = clamp(item.x, margin, WIDTH - margin);
        item.vx = (left ? 1 : -1) * (120 + random() * 100);
        item.vy = -45 + random() * 205;
      }
      if (item.y <= margin && item.vy < 0) {
        item.y = margin;
        item.vy = 100 + random() * 60;
        item.vx = (random() < .5 ? -1 : 1) * (120 + random() * 100);
      }
    } else item.y += 160 * dt;
    if (world.health > 0 && Math.hypot(item.x - world.x, item.y - world.y) < 35) {
      collectItem(world, item);
      item.y = HEIGHT + 100;
    }
  }

  world.enemies = world.enemies.filter((enemy) => enemy.hp > 0 && (enemy.rush
    ? enemy.x >= -150 && enemy.x <= WIDTH + 150 && enemy.y >= -150 && enemy.y <= HEIGHT + 150
    : enemy.y <= HEIGHT + 40));
  world.bullets = world.bullets.filter((bullet) => bullet.y > -20 && bullet.x > -20 && bullet.x < WIDTH + 20);
  world.enemyBullets = world.enemyBullets.filter((b) =>
    b.x > -15 && b.x < WIDTH + 15 && b.y > -15 && b.y < HEIGHT + 15);
  world.missiles = world.missiles.filter((m) =>
    m.x > -20 && m.x < WIDTH + 20 && m.y > -20 && m.y < HEIGHT + 20);
  world.items = world.items.filter((item) => item.y < HEIGHT + 20);
  world.bursts = world.bursts.filter((burst) => (burst.age += dt) < (burst.hit ? 0.16 : 0.42));
  if (superActive) {
    world.superTime = Math.max(0, world.superTime - dt);
    if (world.superTime === 0) {
      world.superCooldown = SUPER_COOLDOWN;
      world.invulnerable = SUPER_EXIT_INVULNERABILITY;
      world.items = [];
      world.fire = 0;
    }
  }
}
