import type { World } from "./flyman-engine";

export const BOSSES = [
  { name: "와스퍼", hp: 16500, score: 10000 },
  { name: "엠퍼러", hp: 33000, score: 25000 },
  { name: "트릴로보", hp: 49500, score: 50000 },
  { name: "드라고", hp: 74250, score: 100000 },
  { name: "팅커맨", hp: 123750, score: 200000 },
  { name: "데빌몬", hp: 330000, score: 500000 },
] as const;
export const BOSS_SCALE = 1.2 * 1.1;
export const BOSS_ATTACK_RANGE_SCALE = 1.05;

type Hazard = {
  kind: "line" | "circle" | "ring" | "arc" | "dark" | "dust" | "dash";
  x: number; y: number; angle: number; width: number; length: number;
  warn: number; time: number; tick: number; damage: number; spin: number;
  sweep?: { duration: number; baseLength: number; radii: number[] };
};
export type Boss = {
  x: number; y: number; hp: number; maxHp: number; age: number; stage: number;
  pattern: number; source: number; timer: number; elapsed: number; next: number;
  shield: boolean; hazards: Hazard[]; dropCooldown: number; dashing: boolean; dashHit: boolean;
};

export function createBoss(stage: number): Boss {
  const hp = BOSSES[stage - 1].hp;
  return { x: 337.5, y: -150, hp, maxHp: hp, age: 0, stage, pattern: -1, source: stage,
    timer: 2, elapsed: 0, next: 0, shield: false, hazards: [], dropCooldown: 0, dashing: false, dashHit: false };
}

type SpawnBee = (x: number, y: number) => void;
function hazard(b: Boss, kind: Hazard["kind"], x: number, y: number, angle: number,
  width: number, length: number, warn: number, time: number, damage: number, spin = 0) {
  b.hazards.push({ kind, x, y, angle, width: width * BOSS_ATTACK_RANGE_SCALE,
    length: length * BOSS_ATTACK_RANGE_SCALE, warn, time, damage, spin, tick: 0 });
}

function radial(w: World, x: number, y: number, angle: number, speed: number, kind: "boss" | "hunter" | "dust" | "drill" | "slash" = "boss", sizeScale = 1) {
  w.enemyBullets.push({ x, y, vx: Math.sin(angle) * speed, vy: Math.cos(angle) * speed,
    kind, sizeScale, damage: w.stage === 6 ? 1.2 : 1, hp: kind === "hunter" ? 150 : undefined, life: kind === "drill" ? 1.2 : undefined });
}

export function explodeBossProjectile(w: World, x: number, y: number) {
  if (w.boss) hazard(w.boss, "circle", x, y, 0, 55, 0, 0, .3, w.stage === 6 ? 1.2 : 1);
}

/** 보스의 패턴 시계와 예고 영역을 진행합니다. */
export function stepBoss(w: World, dt: number, random: () => number, spawnBee: SpawnBee,
  hit: (damage: number, lethal?: boolean) => void) {
  const b = w.boss;
  if (!b) return;
  b.age += dt;
  b.dropCooldown = Math.max(0, b.dropCooldown - dt);
  if (b.y < 195 && !b.dashing) { b.y = Math.min(195, b.y + dt * 100); return; }
  if (!b.dashing && b.pattern !== 1) {
    const targetX = 337.5 + Math.sin(b.age * .65) * 100;
    b.x += (targetX - b.x) * Math.min(1, dt * 4);
  }
  if (b.source === 4 && b.pattern === 1) {
    b.x += (337.5 - b.x) * Math.min(1, dt * 4);
  }
  if (b.pattern === -1 && b.y > 195) b.y = Math.max(195, b.y - dt * 220);
  b.timer -= dt;
  if (b.timer <= 0) {
    if (b.pattern !== -1) {
      b.pattern = -1; b.shield = false; b.dashing = false;
      b.timer = w.stage === 6 ? 4 : 2.5;
    } else {
      b.pattern = Math.floor(random() * 3);
      b.source = w.stage === 6 && b.pattern === 0 ? 1 + Math.floor(random() * 5) : w.stage;
      if (w.stage === 6 && b.pattern === 0) b.pattern = Math.floor(random() * 3);
      b.elapsed = 0; b.next = 0; b.dashHit = false;
      b.timer = b.source === 1 ? [2.2, 8, 1.4][b.pattern]
        : b.source === 2 ? [2.5, 10, 5.2][b.pattern]
        : b.source === 3 ? [3.6, 5, 3.5][b.pattern]
        : b.source === 4 ? [3, 7.5, 2.5][b.pattern]
        : b.source === 5 ? [5.6, 4, 4][b.pattern]
        : [0, 8, 3][b.pattern];
      if (b.source === 3 && b.pattern === 1) b.shield = true;
    }
  }
  if (b.pattern >= 0) {
    b.elapsed += dt;
    const t = b.elapsed;
    const power = w.stage === 6 ? 1.2 : 1;
    if (b.source === 1) {
      if (b.pattern === 0 && b.next < 5 && t >= .4 + b.next * .4) {
        for (const a of [-.65, -.325, 0, .325, .65]) radial(w, b.x, b.y + 60, a, 340, "boss", 1.65);
        b.next++;
      } else if (b.pattern === 1 && b.next === 0) {
        hazard(b, "line", b.x, b.y + 55, 0, 58 * 1.2, 1250, 1, 6, power); b.next++;
      } else if (b.pattern === 2 && b.next === 0) {
        for (let i = 0; i < 5; i++) spawnBee(b.x + (i - 2) * 48, b.y + 70);
        b.next++;
      }
    } else if (b.source === 2) {
      if (b.pattern === 0 && b.next < 5 && t >= .4 + b.next * .4) {
        radial(w, b.x, b.y + 40, 0, 480, "hunter"); b.next++;
      } else if (b.pattern === 1 && b.next === 0) {
        hazard(b, "line", b.x - 100, b.y, .58, 25, 1150, 2, 6, power, -.12);
        hazard(b, "line", b.x + 100, b.y, -.58, 25, 1150, 2, 6, power, .12);
        hazard(b, "line", b.x - 100, b.y, .58, 25, 1150, 3, 6, power, -.12);
        hazard(b, "line", b.x + 100, b.y, -.58, 25, 1150, 3, 6, power, .12); b.next++;
      } else if (b.pattern === 2 && b.next === 0) {
        hazard(b, "arc", b.x + 12, b.y - 40, -1.1, 24, 131 * 3.5 * 1.25, .75, 3.2, power);
        const h = b.hazards[b.hazards.length - 1];
        h.sweep = { duration: 3.2, baseLength: h.length, radii: Array.from({ length: 6 }, () => .8 + random() * .4) };
        b.next++;
      }
    } else if (b.source === 3) {
      if (b.pattern === 0 && t >= .4 + b.next * .16 && b.next < 19) {
        for (let i = 0; i < 12; i++) radial(w, b.x, b.y + 25, i * Math.PI / 6 + b.next * .09, 185);
        b.next++;
      } else if (b.pattern === 2 && b.next < 10 && t >= b.next * .25) {
        hazard(b, "circle", 45 + random() * 585, 170 + random() * 960, 0, 65, 0, 1, .3, power); b.next++;
      }
    } else if (b.source === 4) {
      if (b.pattern === 1) b.y = Math.min(580, b.y + dt * 220);
      if (b.pattern === 0 && b.next < 3 && t >= .4 + b.next * .6) {
        const angle = (random() - .5) * 1.6;
        radial(w, b.x, b.y + 40, angle, 300, "drill");
        b.next++;
      } else if (b.pattern === 1 && b.next === 0) {
        for (let i = 0; i < 5; i++) hazard(b, "line", 337.5, 580, i * Math.PI * 2 / 5, 20, 950, 1.8, 5, 5, .85);
        b.next++;
      } else if (b.pattern === 2 && t < 1.8) {
        b.dashing = true; b.y += dt * 620;
        b.x += (w.x - b.x) * Math.min(1, dt * 4);
        if (b.y > 1150) { b.y = -100; b.dashing = false; }
      }
    } else if (b.source === 5) {
      if (b.pattern === 0 && b.next < 20 && t >= .4 + b.next * .25) {
        radial(w, b.x, b.y + 45, (b.next % 3 - 1) * .4, 520, "slash"); b.next++;
      } else if (b.pattern === 1 && b.next === 0) {
        hazard(b, "dark", 0, 0, 0, 0, 0, 0, 4, 0); b.next++;
      } else if (b.pattern === 1 && b.next < 13 && t >= (b.next - 1) * .3) {
        radial(w, b.x, b.y + 45, (random() - .5) * 2.2, 260); b.next++;
      } else if (b.pattern === 2 && b.next < 24 && t >= b.next / 6) {
        radial(w, b.x, b.y + 45, (random() - .5) * 2.7, 210, "dust"); b.next++;
      }
    }
    if (w.stage === 6 && b.source === 6) {
      if (b.pattern === 1 && b.next === 0) {
        hazard(b, "line", 337.5, b.y + 50, 0, 85, 1250, 1, 6, 5, .3); b.next++;
      } else if (b.pattern === 2 && b.next < 18 && t >= b.next * .15) {
        if (b.next % 3 === 0) for (let i = 0; i < 3; i++) spawnBee(160 + random() * 350, b.y + 60);
        for (let i = 0; i < 10; i++) radial(w, b.x, b.y + 45, (i / 9 - .5) * 2.2, 330);
        b.next++;
      }
    }
  }
  if (b.dashing && !b.dashHit && Math.hypot(w.x - b.x, w.y - b.y) < 105 * BOSS_ATTACK_RANGE_SCALE) {
    hit(1); b.dashHit = true;
  }
  for (const h of b.hazards) {
    if (h.sweep) { h.x = b.x + 12; h.y = b.y - 40; }
    if (h.warn > 0) { h.warn -= dt; continue; }
    h.time -= dt; h.angle += h.spin * dt; h.tick -= dt;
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
    if (h.kind === "line") {
      const dx = w.x - h.x, dy = w.y - h.y;
      const along = dx * Math.sin(h.angle) + dy * Math.cos(h.angle);
      const across = dx * Math.cos(h.angle) - dy * Math.sin(h.angle);
      inside = along >= 0 && along < h.length && Math.abs(across) < h.width / 2;
    }
    if (inside) { hit(h.damage, h.damage >= 5); h.tick = 1; }
  }
  b.hazards = b.hazards.filter(h => h.time > 0);
}

export function bossDamage(w: World, damage: number, x: number, y: number) {
  const b = w.boss;
  if (!b || b.hp <= 0) return false;
  void x; void y;
  const protectedOutside = b.shield && Math.hypot(w.x - b.x, w.y - b.y) > 150 * 1.1;
  b.hp = Math.max(0, b.hp - damage * (protectedOutside ? .65 : 1));
  return true;
}

export function bossContains(b: Boss, x: number, y: number) {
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
