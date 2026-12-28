import type { World } from "./flyman-engine";

export const BOSSES = [
  { name: "와스퍼", hp: 16500, score: 10000 },
  { name: "엠퍼러", hp: 33000, score: 25000 },
  { name: "트릴로보", hp: 45000 * 1.65, score: 50000 },
  { name: "드라고", hp: 70000 * 1.65, score: 100000 },
  { name: "팅커맨", hp: 123750, score: 200000 },
  { name: "데빌몬", hp: 330000, score: 500000 },
] as const;
export const BOSS_SCALE = 1.2 * 1.1;
export const BOSS_ATTACK_RANGE_SCALE = 1.05;
export const HUNTER_LIFETIME = 4;
export const HUNTER_SPEED = 480 * .9;
export const EMPEROR_TAIL_ROOT_Y = -30;
export const EMPEROR_TAIL_IDLE_LENGTH = 78;
export const EMPEROR_STAB_DURATION = .36 / .85;
export const EMPEROR_STAB_TIP_RADIUS = 18;
export const DRAGO_RAID_WAVES = 24;
export const DRAGO_RAID_RETURN = 1.65 + (DRAGO_RAID_WAVES - 1) * .43 + 1.16;

type Hazard = {
  kind: "line" | "circle" | "ring" | "arc" | "dark" | "dust" | "dash";
  x: number; y: number; angle: number; width: number; length: number;
  warn: number; time: number; tick: number; damage: number; spin: number;
  sweep?: { duration: number; baseLength: number; radii: number[] };
  stab?: { targetX: number; targetY: number; announce: boolean };
  followWasperMouth?: boolean;
  clawOffsetX?: number;
  clawSweep?: { baseAngle: number; duration: number };
  oscillation?: { duration: number; amplitude: number; angularSpeed: number };
  aerial?: boolean;
  devilFace?: boolean;
  followDevilTail?: boolean;
  devilStaff?: boolean;
  laser?: boolean;
};

// 꼬리 그림과 충돌 판정이 같은 끝점 좌표를 사용합니다.
export function emperorTailPose(h: Hazard) {
  const idleAngle = Math.PI;
  let angle = h.angle, length = h.length, curl = 0;
  const angleDelta = Math.atan2(Math.sin(h.angle - idleAngle), Math.cos(h.angle - idleAngle));
  if (h.warn > 0) {
    const t = Math.max(0, Math.min(1, (.3 - h.warn) / .3));
    const ease = t * t * (3 - 2 * t);
    angle = idleAngle + angleDelta * ease;
    length = EMPEROR_TAIL_IDLE_LENGTH;
    curl = 1 - ease;
  } else {
    const t = Math.max(0, Math.min(1, 1 - h.time / EMPEROR_STAB_DURATION));
    const reach = Math.min(1, t / .35, (1 - t) / .35);
    const ease = reach * reach * (3 - 2 * reach);
    length = EMPEROR_TAIL_IDLE_LENGTH + (h.length - EMPEROR_TAIL_IDLE_LENGTH) * ease;
    if (t > .65) {
      const back = Math.min(1, (t - .65) / .35);
      curl = back * back * (3 - 2 * back);
      angle = h.angle - angleDelta * curl;
    }
  }
  return { angle, length, curl, tipX: h.x + Math.sin(angle) * length + Math.cos(angle) * 16 * curl,
    tipY: h.y + Math.cos(angle) * length - Math.sin(angle) * 16 * curl };
}

export function devilStaffRoot(b: Pick<Boss, "x" | "y">) {
  return { x: b.x + (130 / 160 * 300 - 150) * BOSS_SCALE,
    y: b.y + (58 / 100 * 188 - 94) * BOSS_SCALE };
}

export function devilStaffPose(h: Hazard) {
  const idleAngle = -Math.PI, idleLength = 110;
  const delta = Math.atan2(Math.sin(h.angle - idleAngle), Math.cos(h.angle - idleAngle));
  if (h.warn > 0) {
    const t = Math.max(0, Math.min(1, (.4 - h.warn) / .4));
    const ease = t * t * (3 - 2 * t);
    return { angle: idleAngle + delta * ease, length: idleLength };
  }
  const t = Math.max(0, Math.min(1, 1 - h.time / EMPEROR_STAB_DURATION));
  const reach = Math.min(1, t / .35, (1 - t) / .35);
  const ease = reach * reach * (3 - 2 * reach);
  const back = Math.max(0, Math.min(1, (t - .65) / .35));
  const turn = back * back * (3 - 2 * back);
  return { angle: h.angle - delta * turn, length: idleLength + (h.length - idleLength) * ease };
}

export function emperorTailPoint(length: number, curl: number, t: number) {
  const u = 1 - t;
  return {
    x: 3 * u * u * t * (-60 * curl) + 3 * u * t * t * (-65 * curl) + t * t * t * 16 * curl,
    y: 3 * u * u * t * length * (1 / 3 + .62 * curl) +
      3 * u * t * t * length * (2 / 3 + .88 * curl) + t * t * t * length,
  };
}

function emperorTailContains(h: Hazard, x: number, y: number) {
  const pose = emperorTailPose(h);
  const dx = x - h.x, dy = y - h.y;
  const localX = Math.cos(pose.angle) * dx - Math.sin(pose.angle) * dy;
  const localY = Math.sin(pose.angle) * dx + Math.cos(pose.angle) * dy;
  let previous = emperorTailPoint(pose.length, pose.curl, 0);
  for (let i = 1; i <= 32; i++) {
    const t = i / 32;
    const next = emperorTailPoint(pose.length, pose.curl, t);
    const sx = next.x - previous.x, sy = next.y - previous.y;
    const along = Math.max(0, Math.min(1, ((localX - previous.x) * sx +
      (localY - previous.y) * sy) / (sx * sx + sy * sy || 1)));
    const radius = i === 32 ? EMPEROR_STAB_TIP_RADIUS : 17 - 6 * t;
    if (Math.hypot(localX - previous.x - sx * along, localY - previous.y - sy * along) < radius) return true;
    previous = next;
  }
  return false;
}

function devilStaffContains(h: Hazard, x: number, y: number) {
  const pose = devilStaffPose(h);
  const dx = x - h.x, dy = y - h.y;
  const along = dx * Math.sin(pose.angle) + dy * Math.cos(pose.angle);
  const across = dx * Math.cos(pose.angle) - dy * Math.sin(pose.angle);
  return along >= 0 && along <= pose.length + 12 && Math.abs(across) <= (along > pose.length - 18 ? 19 : 10);
}
export type Boss = {
  x: number; y: number; hp: number; maxHp: number; age: number; stage: number;
  pattern: number; source: number; timer: number; elapsed: number; next: number;
  shield: boolean; hazards: Hazard[]; dropCooldown: number; dashing: boolean; dashHit: boolean;
  waitingForClear?: boolean;
  hornetShield?: boolean;
  raid?: { elapsed: number; homeX: number; homeY: number; waves: number };
  lastImitation?: { source: number; pattern: number };
  playerMotion?: { x: number; y: number; vx: number; vy: number };
  bounce?: { phase: "bounce" | "return" | "groggy"; vx: number; vy: number; hits: number;
    remaining: number; startX: number; startY: number; homeX: number; homeY: number; shake: number };
};

// 160×100 원화에서 꼬리 끝은 (80, 96)입니다.
export function devilTailOrigin(b: Pick<Boss, "x" | "y">) {
  return { x: b.x, y: b.y + (96 * 188 / 100 - 94) * BOSS_SCALE };
}

function stepTriloboBounce(b: Boss, dt: number, random: () => number, w: World,
  hit: (damage: number, lethal?: boolean, contact?: boolean) => void) {
  const state = b.bounce;
  if (!state) return false;
  state.shake = Math.max(0, state.shake - dt);
  if (state.phase === "bounce") {
    const previousX = b.x, previousY = b.y;
    b.x += state.vx * dt; b.y += state.vy * dt;
    const left = 145, right = 530, top = 200, bottom = 950;
    const hitX = b.x <= left || b.x >= right, hitY = b.y <= top || b.y >= bottom;
    if (hitX || hitY) {
      b.x = Math.max(left, Math.min(right, b.x));
      b.y = Math.max(top, Math.min(bottom, b.y));
      if (hitX) state.vx = b.x <= left ? Math.abs(state.vx) : -Math.abs(state.vx);
      if (hitY) state.vy = b.y <= top ? Math.abs(state.vy) : -Math.abs(state.vy);
      state.hits++; state.shake = .2;
      if (state.hits >= 8) {
        b.shield = false;
        state.phase = "return"; state.remaining = .9;
        state.startX = b.x; state.startY = b.y;
      } else {
        const angle = Math.atan2(state.vy, state.vx) + (random() - .5) * .6;
        state.vx = Math.cos(angle) * 650; state.vy = Math.sin(angle) * 650;
        if (hitX) state.vx = b.x <= left ? Math.abs(state.vx) : -Math.abs(state.vx);
        if (hitY) state.vy = b.y <= top ? Math.abs(state.vy) : -Math.abs(state.vy);
      }
    }
    // 빠르게 이동해도 몸통과 보호막이 지나간 구간의 충돌을 검사합니다.
    const distance = Math.hypot(b.x - previousX, b.y - previousY);
    const steps = Math.max(1, Math.ceil(distance / 20));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = previousX + (b.x - previousX) * t;
      const cy = previousY + (b.y - previousY) * t;
      const rx = 29 * 300 / 160 * BOSS_SCALE + 18;
      const ry = 44 * 188 / 100 * BOSS_SCALE + 18;
      const bodyY = cy + (48 * 188 / 100 - 94) * BOSS_SCALE;
      const lowerY = cy + (78 * 188 / 100 - 94) * BOSS_SCALE;
      const lowerRx = 31 * 300 / 160 * BOSS_SCALE + 18;
      const lowerRy = 14 * 188 / 100 * BOSS_SCALE + 18;
      if (((w.x - cx) / rx) ** 2 + ((w.y - bodyY) / ry) ** 2 <= 1 ||
          ((w.x - cx) / lowerRx) ** 2 + ((w.y - lowerY) / lowerRy) ** 2 <= 1) {
        hit(1, false, true);
        break;
      }
    }
  } else if (state.phase === "return") {
    state.remaining = Math.max(0, state.remaining - dt);
    const t = 1 - state.remaining / .9, ease = t * t * (3 - 2 * t);
    b.x = state.startX + (state.homeX - state.startX) * ease;
    b.y = state.startY + (state.homeY - state.startY) * ease;
    if (state.remaining <= 0) { state.phase = "groggy"; state.remaining = 4; }
  } else {
    state.remaining -= dt;
    if (state.remaining <= 0) {
      b.bounce = undefined; b.pattern = -1; b.timer = 2.5; b.shield = false;
      b.waitingForClear = true;
    }
  }
  return true;
}

export function createBoss(stage: number): Boss {
  const hp = BOSSES[stage - 1].hp;
  return { x: 337.5, y: -150, hp, maxHp: hp, age: 0, stage, pattern: -1, source: stage,
    timer: 2, elapsed: 0, next: 0, shield: false, hazards: [], dropCooldown: 0, dashing: false, dashHit: false };
}

type SpawnBee = (x: number, y: number, rush?: boolean) => void;

// 데빌몬의 첫 패턴은 보스별 기술을 가중 무작위로 선택합니다.
export function chooseDevilImitation(random: () => number, previous?: Boss["lastImitation"]) {
  const weights = [
    [3, 2, 2], [2, 3, 2], [2, 2, 3], [3, 2, 2], [2, 2, 3],
  ];
  const choices = weights.flatMap((patterns, index) => patterns.map((weight, pattern) => ({
    source: index + 1, pattern,
    weight: previous?.source === index + 1
      ? (previous.pattern === pattern ? 0 : weight * .5) : weight,
  })));
  let roll = random() * choices.reduce((sum, choice) => sum + choice.weight, 0);
  for (const choice of choices) {
    roll -= choice.weight;
    if (roll < 0) return { source: choice.source, pattern: choice.pattern };
  }
  return { source: 5, pattern: 2 };
}
function hazard(b: Boss, kind: Hazard["kind"], x: number, y: number, angle: number,
  width: number, length: number, warn: number, time: number, damage: number, spin = 0) {
  b.hazards.push({ kind, x, y, angle, width: width * BOSS_ATTACK_RANGE_SCALE,
    length: length * BOSS_ATTACK_RANGE_SCALE, warn, time, damage, spin, tick: 0 });
}

function laserHazard(b: Boss, x: number, y: number, angle: number, width: number,
  length: number, warn: number, time: number, damage: number, spin = 0) {
  hazard(b, "line", x, y, angle, width, length, warn, time, damage, spin);
  b.hazards[b.hazards.length - 1].laser = true;
}

function emitRadial(w: World, x: number, y: number, angle: number, speed: number, kind: "boss" | "hunter" | "dust" | "drill" | "slash" = "boss", sizeScale = 1) {
  w.enemyBullets.push({ x, y, vx: Math.sin(angle) * speed, vy: Math.cos(angle) * speed,
    kind, sizeScale, bossAttack: true, damage: 1, hp: kind === "hunter" ? 150 : undefined,
    life: kind === "drill" ? 1.2 : kind === "hunter" ? HUNTER_LIFETIME : undefined });
}

export function explodeBossProjectile(w: World, x: number, y: number) {
  if (w.boss) hazard(w.boss, "circle", x, y, 0, 110, 0, 0, .3, 1);
}

function dragoBodyContains(b: Boss, x: number, y: number) {
  const px = ((x - b.x) / BOSS_SCALE + 150) * 160 / 300;
  const py = ((y - b.y) / BOSS_SCALE + 94) * 100 / 188;
  return ((px - 80) / 18) ** 2 + ((py - 55) / 29) ** 2 <= 1;
}

/** 보스의 패턴 시계와 예고 영역을 진행합니다. */
export function stepBoss(w: World, dt: number, random: () => number, spawnBee: SpawnBee,
  hit: (damage: number, lethal?: boolean, contact?: boolean) => void) {
  const b = w.boss;
  if (!b) return;
  if (b.hornetShield && (b.source !== 1 || b.pattern !== 2 || b.next >= 30) &&
      !w.enemies.some(enemy => enemy.bossSummon && enemy.rush && enemy.hp > 0)) {
    b.hornetShield = false;
  }
  if (!b.playerMotion) b.playerMotion = { x: w.x, y: w.y, vx: 0, vy: 0 };
  if (dt > 0) {
    const motion = b.playerMotion;
    const vx = Math.max(-680, Math.min(680, (w.x - motion.x) / dt));
    const vy = Math.max(-680, Math.min(680, (w.y - motion.y) / dt));
    const blend = Math.min(1, dt * 12);
    motion.vx += (vx - motion.vx) * blend;
    motion.vy += (vy - motion.vy) * blend;
    motion.x = w.x; motion.y = w.y;
  }
  const radial = (world: World, x: number, y: number, angle: number, speed: number,
    kind: "boss" | "hunter" | "dust" | "drill" | "slash" = "boss", sizeScale = 1) => {
    if (world.stage === 6 && b.source !== 6) {
      // 데빌몬의 모방 탄막은 원래 방향 주변으로 두 발씩 흩뿌립니다.
      emitRadial(world, x, y, angle - .12 + (random() - .5) * .4, speed, kind, sizeScale);
      emitRadial(world, x, y, angle + .12 + (random() - .5) * .4, speed, kind, sizeScale);
    } else emitRadial(world, x, y, angle, speed, kind, sizeScale);
  };
  b.age += dt;
  b.dropCooldown = Math.max(0, b.dropCooldown - dt);
  if (b.y < 195 && !b.dashing) { b.y = Math.min(195, b.y + dt * 100); return; }
  if (stepTriloboBounce(b, dt, random, w, hit)) return;
  if (!b.raid && !b.dashing && b.pattern !== 1) {
    const targetX = 337.5 + Math.sin(b.age * .65) * 100;
    b.x += (targetX - b.x) * Math.min(1, dt * 4);
  }
  if (b.source === 4 && b.pattern === 1) {
    b.x += (337.5 - b.x) * Math.min(1, dt * 4);
  }
  if (b.pattern === -1 && b.y > 195) b.y = Math.max(195, b.y - dt * 220);
  if (b.waitingForClear) {
    const attacksRemain = b.hazards.length > 0 ||
      w.enemyBullets.some(bullet => bullet.bossAttack) ||
      w.enemies.some(enemy => enemy.bossSummon && enemy.hp > 0) ||
      !!b.raid || !!b.bounce || b.dashing || b.y > 195;
    if (!attacksRemain) {
      b.waitingForClear = false;
      b.timer = w.stage === 6 ? 4 : 2.5;
    }
  } else b.timer -= dt;
  if (!b.waitingForClear && b.timer <= 0) {
    if (b.pattern !== -1) {
      b.pattern = -1; b.shield = false; b.dashing = false;
      b.timer = 2.5;
      b.waitingForClear = true;
    } else {
      // 데빌몬은 모방 공격과 레이저만 사용합니다.
      b.pattern = Math.floor(random() * (w.stage === 6 ? 2 : 3));
      if (w.stage === 6 && b.pattern === 0) {
        const imitation = chooseDevilImitation(random, b.lastImitation);
        b.source = imitation.source;
        b.pattern = imitation.pattern;
        b.lastImitation = imitation;
      } else b.source = w.stage;
      if (b.source === 1 && b.pattern === 2) b.hornetShield = true;
      b.elapsed = 0; b.next = 0; b.dashHit = false;
      b.timer = b.source === 1 ? [2.2, 8, 2.3][b.pattern]
        : b.source === 2 ? [2.5, 10, 10][b.pattern]
        : b.source === 3 ? [3.6, 5, 5][b.pattern]
        : b.source === 4 ? [DRAGO_RAID_RETURN + 1, 7.5, 2.5][b.pattern]
        : b.source === 5 ? [5.6, 4, 4][b.pattern]
        : [0, 7, 3][b.pattern];
      if (b.source === 3 && b.pattern === 1) {
        b.shield = true;
        const angle = .35 + random() * (Math.PI - .7);
        b.bounce = { phase: "bounce", vx: Math.cos(angle) * 650, vy: Math.sin(angle) * 650,
          hits: 0, remaining: 0, startX: b.x, startY: b.y, homeX: b.x, homeY: b.y, shake: 0 };
      }
      if (b.source === 4 && b.pattern === 0) {
        b.raid = { elapsed: 0, homeX: b.x, homeY: b.y, waves: 0 };
      }
    }
  }
  if (b.pattern >= 0) {
    b.elapsed += dt;
    const t = b.elapsed;
    const power = 1;
    if (b.source === 1) {
      if (b.pattern === 0 && b.next < 5 && t >= .4 + b.next * .4) {
        for (let i = -3; i <= 3; i++) radial(w, b.x, b.y + 60, i * (.65 / 3), 340, "boss", 1.65);
        b.next++;
      } else if (b.pattern === 1 && b.next === 0) {
        laserHazard(b, b.x, b.y + 55, 0, 58 * 1.2, 1250, 1, 6, power);
        b.hazards[b.hazards.length - 1].followWasperMouth = true;
        b.next++;
      } else if (b.pattern === 2 && b.next < 30 && t >= .15 + b.next * .055) {
        // 둘레를 나눠 무작위 위치를 뽑고 순서를 섞어 여러 방향에서 진입시킵니다.
        const perimeter = 2 * (675 + 1200);
        const position = (((b.next * 13) % 30) + random()) * perimeter / 30;
        const margin = 50 + random() * 45;
        if (position < 675) spawnBee(position, -margin, true);
        else if (position < 1875) spawnBee(675 + margin, position - 675, true);
        else if (position < 2550) spawnBee(2550 - position, 1200 + margin, true);
        else spawnBee(-margin, 3750 - position, true);
        b.next++;
      }
      if (b.pattern === 1 && b.next > 0 && t >= 1 + (b.next - 1) * .16 && t < 7) {
        const volley = b.next - 1;
        const phase = b.age * .8;
        const aim = Math.atan2(w.x - b.x, w.y - (b.y + 25));
        const mode = Math.floor(volley / 5) % 4;
        const count = [16, 17, 14, 13][mode];
        // 기존 생략량을 반영한 발사 수에서 약 25%를 추가로 줄입니다.
        const baseOmit = Math.floor((volley + 1) * 80 / 38) - Math.floor(volley * 80 / 38);
        const expectedOmit = w.stage === 6 ? 0 : (count - baseOmit) * .25;
        const extraOmit = Math.floor(expectedOmit) + (expectedOmit % 1 > 0 && random() < expectedOmit % 1 ? 1 : 0);
        // 와스퍼 본체의 38회 연사에 총 30발을 고르게 추가합니다.
        const restored = w.stage === 6 ? 0 : Math.floor((volley + 1) * 30 / 38) - Math.floor(volley * 30 / 38);
        const omitCount = baseOmit + extraOmit - restored;
        const available = Array.from({ length: count }, (_, i) => i);
        const skipped = new Set<number>();
        for (let i = 0; i < omitCount; i++) {
          const index = Math.floor(random() * available.length);
          skipped.add(available.splice(index, 1)[0]);
        }
        let shot = 0;
        const fire = (angle: number, speed: number) => {
          const index = shot++;
          if (!skipped.has(index)) radial(w, b.x, b.y + 25, angle, speed);
        };
        switch (mode) {
          case 0:
            for (let i = 0; i < 16; i++) fire(phase + volley * .17 + i * Math.PI / 8, 230);
            break;
          case 1:
            for (let i = -5; i <= 5; i++) fire(aim + i * .105 + (random() - .5) * .025, 275);
            for (const side of [-1, 1]) for (const offset of [.8, 1, 1.2]) fire(aim + side * offset, 210);
            break;
          case 2:
            for (let i = 0; i < 7; i++) {
              fire(phase + volley * .24 + i * Math.PI * 2 / 7, 250);
              fire(-phase - volley * .24 + i * Math.PI * 2 / 7, 205);
            }
            break;
          default:
            for (let i = -6; i <= 6; i++) {
              fire(aim + i * .13 + Math.sin(volley * .7) * .23, i % 2 ? 265 : 220);
            }
        }
        b.next++;
      }
    } else if (b.source === 2) {
      if (b.pattern === 0 && b.next < 5 && t >= .4 + b.next * .4) {
        if (b.stage === 6) {
          for (const angle of [-.4, 0, .4]) {
            emitRadial(w, b.x, b.y + 40, angle, HUNTER_SPEED, "hunter");
            const missile = w.enemyBullets[w.enemyBullets.length - 1];
            missile.homingDelay = .4;
            missile.turnRate = 3.5;
          }
        } else radial(w, b.x, b.y + 40, 0, HUNTER_SPEED, "hunter");
        b.next++;
      } else if (b.pattern === 1 && b.next === 0) {
        for (const side of [-1, 1]) {
          const offset = side * 150;
          const angle = -side * .42;
          laserHazard(b, b.x + offset, b.y + 55, angle, 100, 1150, 2, 6, power);
          const beam = b.hazards[b.hazards.length - 1];
          beam.clawOffsetX = offset;
          beam.clawSweep = { baseAngle: angle, duration: 6 };
        }
        b.next++;
      } else if (b.pattern === 2 && b.next < 8 && t >= b.next * 1.15) {
        const first = b.next === 0;
        const targetX = w.x;
        const targetY = w.y;
        const staff = b.stage === 6 ? devilStaffRoot(b) : null;
        const x = staff?.x ?? b.x, y = staff?.y ?? b.y + EMPEROR_TAIL_ROOT_Y;
        hazard(b, "line", x, y, Math.atan2(targetX - x, targetY - y), 48, 1250, 1,
          EMPEROR_STAB_DURATION, power);
        b.hazards[b.hazards.length - 1].stab = { targetX, targetY, announce: first };
        if (staff) b.hazards[b.hazards.length - 1].devilStaff = true;
        b.next++;
      }
    } else if (b.source === 3) {
      if (b.pattern === 0 && t >= .4 + b.next * .16 && b.next < 19) {
        for (let i = 0; i < 27; i++) radial(w, b.x, b.y + 25, i * Math.PI * 2 / 27 + b.next * .09, 185);
        b.next++;
      } else if (b.pattern === 2 && b.next < 32 && t >= b.next * .125) {
        // 생성 순간의 플레이어 주변에 배치하고 이후에는 해당 위치에 고정합니다.
        const angle = random() * Math.PI * 2;
        const distance = Math.sqrt(random()) * 120;
        const x = Math.max(45, Math.min(630, w.x + Math.cos(angle) * distance));
        const y = Math.max(170, Math.min(1130, w.y + Math.sin(angle) * distance));
        hazard(b, "circle", x, y, 0, 65 * 1.2, 0, 1, .3, power); b.next++;
      }
    } else if (b.source === 4) {
      if (b.pattern === 1) b.y = Math.min(580, b.y + dt * 220);
      if (b.pattern === 0 && b.raid) {
        const raid = b.raid;
        raid.elapsed += dt;
        while (raid.waves < DRAGO_RAID_WAVES && raid.elapsed >= 1.65 + raid.waves * .43) {
          // 매 회차 플레이어 주변에 넓게 분산된 착탄 지점을 예고합니다.
          const targetX = w.x, targetY = w.y;
          for (let i = 0; i < 3; i++) {
            const angle = random() * Math.PI * 2;
            const distance = 45 + random() * 155;
            const x = Math.max(45, Math.min(630, targetX + Math.cos(angle) * distance));
            const y = Math.max(100, Math.min(1140, targetY + Math.sin(angle) * distance));
            hazard(b, "circle", x, y, 0, 58 * 1.25, 0, .8, .3, power);
            b.hazards[b.hazards.length - 1].aerial = true;
            b.hazards[b.hazards.length - 1].devilFace = b.stage === 6;
          }
          raid.waves++;
        }
        if (raid.elapsed >= DRAGO_RAID_RETURN + .4) {
          b.x = raid.homeX; b.y = raid.homeY;
          b.raid = undefined;
        }
      } else if (b.pattern === 1 && b.next === 0) {
        const rotation = random() * Math.PI * 2;
        for (let i = 0; i < 5; i++) laserHazard(b, 337.5, 580, rotation + i * Math.PI * 2 / 5, 20 * 1.2, 950, 1.8, 5, 5, .85);
        b.next++;
      } else if (b.pattern === 2 && t < 1.8) {
        b.dashing = true; b.y += dt * 620 * 1.1;
        b.x += (w.x - b.x) * Math.min(1, dt * 4);
        if (b.y > 1150) { b.y = -100; b.dashing = false; }
      }
    } else if (b.source === 5) {
      if (b.pattern === 0 && b.next < 60 && t >= .4 + b.next / 12) {
        const motion = b.playerMotion;
        const lead = .15 + random() * .65;
        const targetX = Math.max(38, Math.min(637, w.x + (motion?.vx ?? 0) * lead));
        const targetY = Math.max(145, Math.min(1152, w.y + (motion?.vy ?? 0) * lead));
        const aim = Math.atan2(targetX - b.x, targetY - (b.y + 45));
        const spread = .12 + random() * .45;
        const direction = Math.max(-1.35, Math.min(1.35, aim + (random() * 2 - 1) * spread));
        radial(w, b.x, b.y + 45, direction, 520 * 1.1, "slash", 1.2);
        b.next++;
      } else if (b.pattern === 1 && b.next === 0) {
        hazard(b, "dark", 0, 0, 0, 0, 0, 0, 4, 0); b.next++;
      } else if (b.pattern === 1 && b.next < 25 && t >= (b.next - 1) * .15) {
        for (let i = 0; i < 4; i++) radial(w, b.x, b.y + 45, (random() - .5) * 2.2, 260);
        b.next++;
      } else if (b.pattern === 2 && b.next < 240 && t >= b.next / 60) {
        radial(w, b.x, b.y + 45, (random() - .5) * 2.7, 210, "dust", 1.15); b.next++;
      }
    }
    if (w.stage === 6 && b.source === 6) {
      if (b.pattern === 1 && b.next === 0) {
        const tail = devilTailOrigin(b);
        laserHazard(b, tail.x, tail.y, 0, 85, 1250, 1, 6, 5);
        b.hazards[b.hazards.length - 1].followDevilTail = true;
        b.hazards[b.hazards.length - 1].oscillation = {
          duration: 6, amplitude: Math.PI / 4, angularSpeed: (Math.PI * 6 / 8) * .6,
        };
        b.next++;
      }
    }
  }
  // 몸통에 머무르는 동안에도 매 프레임 확인하고 피격 무적은 hit에서 처리합니다.
  const touchingBoss = b.dashing && b.stage === 4
    ? dragoBodyContains(b, w.x, w.y) : bossContains(b, w.x, w.y);
  if (touchingBoss) hit(1, false, true);
  for (const h of b.hazards) {
    if (h.followDevilTail) {
      const tail = devilTailOrigin(b);
      h.x = tail.x; h.y = tail.y;
    }
    if (h.followWasperMouth) { h.x = b.x; h.y = b.y + 55; }
    if (h.clawOffsetX !== undefined) { h.x = b.x + h.clawOffsetX; h.y = b.y + 55; }
    if (h.stab) {
      if (h.warn > 0) { h.stab.targetX = w.x; h.stab.targetY = w.y; }
      const root = h.devilStaff ? devilStaffRoot(b) : { x: b.x, y: b.y + EMPEROR_TAIL_ROOT_Y };
      h.x = root.x; h.y = root.y;
      h.angle = Math.atan2(h.stab.targetX - h.x, h.stab.targetY - h.y);
      h.length = Math.hypot(h.stab.targetX - h.x, h.stab.targetY - h.y);
    }
    if (h.sweep) { h.x = b.x + 12; h.y = b.y - 40; }
    if (h.warn > 0) { h.warn -= dt; continue; }
    h.time -= dt; h.angle += h.spin * dt; h.tick -= dt;
    if (h.clawSweep) {
      const progress = Math.max(0, Math.min(1, 1 - h.time / h.clawSweep.duration));
      h.angle = h.clawSweep.baseAngle + Math.sin(progress * Math.PI * 4) * .2;
    }
    if (h.oscillation) {
      const elapsed = Math.max(0, h.oscillation.duration - h.time);
      h.angle = Math.sin(elapsed * h.oscillation.angularSpeed) * h.oscillation.amplitude;
    }
    if (h.sweep) {
      const progress = Math.min(1, Math.max(0, 1 - h.time / h.sweep.duration));
      const stroke = Math.min(4, Math.floor(progress * 5));
      const local = Math.min(1, progress * 5 - stroke);
      const eased = (1 - Math.cos(local * Math.PI)) / 2;
      h.angle = (stroke % 2 === 0 ? -1.1 : 1.1) + (stroke % 2 === 0 ? 2.2 : -2.2) * eased;
      const radiusBlend = local * local * (3 - 2 * local);
      h.length = h.sweep.baseLength * (h.sweep.radii[stroke] +
        (h.sweep.radii[stroke + 1] - h.sweep.radii[stroke]) * radiusBlend);
    }
    if (h.tick > 0 || h.kind === "dark") continue;
    let inside = false;
    if (h.kind === "circle") inside = Math.hypot(w.x - h.x, w.y - h.y) < h.width;
    if (h.kind === "ring") inside = Math.abs(Math.hypot(w.x - h.x, w.y - h.y) - h.length) < h.width;
    if (h.kind === "arc") {
      const dx = w.x - h.x, dy = w.y - h.y;
      const angle = Math.atan2(dx, dy) - h.angle;
      const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle));
      inside = Math.hypot(dx, dy) <= h.length + h.width / 2 && Math.abs(wrapped) < .7;
    }
    if (h.stab) {
      inside = h.devilStaff ? devilStaffContains(h, w.x, w.y) : emperorTailContains(h, w.x, w.y);
    } else if (h.kind === "line") {
      const dx = w.x - h.x, dy = w.y - h.y;
      const along = dx * Math.sin(h.angle) + dy * Math.cos(h.angle);
      const across = dx * Math.cos(h.angle) - dy * Math.sin(h.angle);
      const halfWidth = h.followDevilTail
        ? 4 + (h.width / 2 - 4) * Math.min(1, Math.max(0, along / 50))
        : h.width / 2;
      inside = along >= 0 && along < h.length && Math.abs(across) < halfWidth;
    }
    if (inside) { hit(h.damage, h.damage >= 5); h.tick = 1; }
  }
  b.hazards = b.hazards.filter(h => h.time > 0);
}

export function isWasperSummoning(b: Boss) {
  return b.hornetShield === true;
}

export function bossDamage(w: World, damage: number, x: number, y: number) {
  const b = w.boss;
  if (!b || b.hp <= 0 || isWasperSummoning(b)) return false;
  void x; void y;
  const protectedOutside = b.shield && Math.hypot(w.x - b.x, w.y - b.y) > 150 * 1.1;
  b.hp = Math.max(0, b.hp - damage * (protectedOutside ? .65 : 1));
  return true;
}

export function bossContains(b: Boss, x: number, y: number) {
  if (b.raid && b.raid.elapsed > .25 && b.raid.elapsed < DRAGO_RAID_RETURN) return false;
  if (b.y <= 0) return false;
  // 원화의 160×100 좌표에서 몸통과 주요 부위를 따로 검사합니다.
  const px = ((x - b.x) / BOSS_SCALE + 150) * 160 / 300;
  const py = ((y - b.y) / BOSS_SCALE + 94) * 100 / 188;
  const oval = (cx: number, cy: number, rx: number, ry: number) =>
    ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;
  const segment = (ax: number, ay: number, bx: number, by: number, radius: number) => {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy) <= radius;
  };
  switch (b.stage) {
    case 1:
      return oval(80, 58, 46, 30) || oval(80, 26, 22, 24) ||
        segment(19, 17, 60, 36, 8) || segment(141, 17, 100, 36, 8);
    case 2:
      return oval(80, 48, 18, 28) || oval(80, 68, 19, 12) ||
        oval(26, 69, 17, 12) || oval(134, 69, 17, 12) ||
        segment(86, 40, 120, 18, 7) || segment(120, 18, 101, 8, 6);
    case 3:
      return oval(80, 48, 29, 44) || oval(80, 78, 31, 14);
    case 4:
      return oval(80, 50, 11, 23) || oval(80, 70, 18, 12) ||
        segment(80, 8, 80, 40, 5) || segment(8, 20, 72, 44, 5) ||
        segment(152, 20, 88, 44, 5) || segment(8, 52, 72, 51, 5) ||
        segment(152, 52, 88, 51, 5);
    case 5:
      return oval(80, 65, 24, 19) || oval(80, 39, 12, 25) ||
        segment(30, 10, 67, 43, 9) || segment(130, 10, 93, 43, 9) ||
        segment(43, 62, 40, 79, 7) || segment(117, 62, 120, 79, 7);
    default:
      return oval(80, 48, 22, 35) || segment(18, 21, 65, 40, 12) ||
        segment(142, 21, 95, 40, 12);
  }
}
