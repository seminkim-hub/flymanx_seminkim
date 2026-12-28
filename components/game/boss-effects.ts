import { BOSS_SCALE, emperorTailPose, devilStaffPose, isWasperSummoning, type Boss } from "./bosses";

type Projectile = { x: number; y: number; vx: number; vy: number; kind: string; life?: number };
type Colors = [string, string, string, string, string];
const colors: Colors[] = [
  ["#583019", "#d87519", "#ffbd32", "#ffe67d", "#fff6d6"],
  ["#261a35", "#69457d", "#bb71d6", "#e5a8fa", "#fff0ff"],
  ["#352318", "#81532d", "#d49345", "#f6ca78", "#fff1c7"],
  ["#142e42", "#28658d", "#4ab9e8", "#a1eaff", "#eaffff"],
  ["#294333", "#41934e", "#8ae16d", "#d4ff9b", "#f4ffd9"],
  ["#29132e", "#802044", "#ec375b", "#ff786b", "#ffe7a6"],
];
const textures = new Map<string, HTMLCanvasElement>();

function texture(key: string, width: number, height: number,
  paint: (x: number, y: number) => string | null) {
  let canvas = textures.get(key);
  if (canvas) return canvas;
  canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const c = canvas.getContext("2d")!;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const color = paint(x, y);
    if (color) { c.fillStyle = color; c.fillRect(x, y, 1, 1); }
  }
  textures.set(key, canvas);
  return canvas;
}
const noise = (x: number, y: number) => ((x * 73 + y * 137 + x * y * 19) >>> 0) % 23;

function devilBombTexture() {
  return texture("devil-bomb-face", 28, 32, (x, y) => {
    const dx = Math.abs(x - 13.5);
    // 위로 굽은 뿔과 각진 턱을 픽셀 단위로 그립니다.
    if (y < 10 && dx > 6 + y * .25 && dx < 13 - y * .12) {
      return y < 3 ? "#f5b4ff" : dx > 11 ? "#501547" : "#bc4192";
    }
    const half = y < 9 ? 6 + y * .55 : y < 20 ? 12 : Math.max(0, 12 - (y - 20) * .85);
    if (y < 5 || y > 31 || dx > half) return null;
    if (dx > half - 1.6 || y > 29) return "#421035";
    // 비스듬한 눈썹 아래에 빛나는 눈.
    const eyeY = 12 + (10 - dx) * .32;
    if (dx > 2 && dx < 10 && Math.abs(y - eyeY) < 2.5)
      return Math.abs(y - eyeY) < 1.1 ? "#fff19b" : "#731335";
    if (dx < 2 && y >= 15 && y < 19) return "#f277a8";
    if (y >= 20 && y <= 26 && dx < 8 - Math.abs(y - 22) * .6) {
      if ((Math.floor(x / 3) % 2 === 0 && y < 23) || (dx > 4 && y > 23))
        return "#ffe1bf";
      return "#300d29";
    }
    return dx < 4 && y < 12 ? "#ed78b8" : noise(x, y) > 15 ? "#c65094" : "#92245e";
  });
}

export function drawWasperHoneycomb(ctx: CanvasRenderingContext2D, boss: Boss) {
  if (!isWasperSummoning(boss)) return;
  const devil = boss.stage === 6;
  const palette = devil
    ? ["rgba(222,153,255,.95)", "rgba(128,27,92,.65)", "rgba(202,63,141,.55)", "rgba(194,74,207,.8)", "rgba(158,48,160,.36)", "rgba(234,156,245,.55)", "rgba(139,24,87,.18)"]
    : ["rgba(255,224,116,.95)", "rgba(255,168,42,.5)", "rgba(255,210,92,.5)", "rgba(255,200,66,.8)", "rgba(255,195,55,.36)", "rgba(255,232,143,.55)", "rgba(255,172,40,.12)"];
  const shell = texture(`wasper-honeycomb-${devil ? "devil" : "wasper"}`, 240, 170, (x, y) => {
    const dx = (x - 119.5) / 116, dy = (y - 84.5) / 81;
    const radius = Math.hypot(dx, dy);
    if (radius > 1) return null;
    const cellRadius = 10, rowHeight = Math.sqrt(3) * cellRadius;
    let edge = Infinity;
    const column = Math.round(x / (cellRadius * 1.5));
    for (let col = column - 1; col <= column + 1; col++) {
      const row = Math.round(y / rowHeight - (col & 1) / 2);
      const localX = Math.abs(x - col * cellRadius * 1.5);
      const localY = Math.abs(y - (row + (col & 1) / 2) * rowHeight);
      const distance = Math.max(localY, localX * Math.sqrt(3) / 2 + localY / 2);
      edge = Math.min(edge, Math.abs(cellRadius * Math.sqrt(3) / 2 - distance));
    }
    if (radius > .975) return palette[0];
    if (radius > .94) return palette[1];
    if (radius > .865 && radius < .88) return palette[2];
    if (edge < 1.15) return radius > .72 ? palette[3] : palette[4];
    if (radius > .84 && edge < 2.2) return palette[5];
    return radius > .72 ? palette[6] : null;
  });
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha *= .82 + Math.sin(boss.age * 5) * .12;
  ctx.drawImage(shell, Math.round(boss.x - 235), Math.round(boss.y - 166), 470, 332);
  ctx.restore();
}

function projectileTexture(stage: number, kind: string) {
  const [edge, mid, hot, bright, core] = colors[stage - 1];
  return texture(`shot-${stage}-${kind}`, 20, 30, (x, y) => {
    const dx = Math.abs(x - 9.5);
    if (kind === "dust") {
      const d = Math.hypot(x - 9.5, y - 15);
      if (d < 3) return core;
      if (d < 6 && noise(x,y) > 2) return bright;
      if (d < 9 && noise(x,y) > 13) return hot;
      return null;
    }
    if (kind === "slash") {
      const curve = 15 - Math.round(dx * .8);
      const d = Math.abs(y - curve);
      if (dx < 9 && d < 2) return core;
      if (dx < 9.5 && d < 4) return hot;
      if (dx < 9.5 && d < 6 && noise(x,y) > 7) return mid;
      return null;
    }
    if (kind === "drill") {
      const half = y < 6 ? 3 : y < 20 ? 5 : Math.max(0, (29 - y) * .55);
      if (dx > half + 2) return null;
      if (dx > half) return edge;
      if ((y + Math.floor(dx * 1.4)) % 7 < 2) return bright;
      return dx < 2 ? core : hot;
    }
    // 보스마다 탄환의 윤곽과 표면 무늬를 구분합니다.
    if (kind === "boss" || kind === "hunter") {
      const dy = Math.abs(y - 15);
      const half = stage === 1 ? Math.max(0, (29 - y) * .32) :
        stage === 2 ? 7 - dy * .36 : stage === 3 ? 8 - dy * .48 :
        stage === 4 ? 5.5 - dy * .26 : stage === 5 ? 7.5 - dy * .43 : 8 - dy * .5;
      if (half <= 0 || dx > half) return null;
      if (dx > half - 1.5) return noise(x, y) > 10 ? mid : edge;
      if (stage === 3 && y % 6 < 2) return mid;
      if (stage === 4 && (x + y * 2) % 9 < 2) return hot;
      if (stage === 6 && dx < 2 && dy < 5) return y % 4 < 2 ? core : bright;
      if (dx < 1.8 && y > 6 && y < 24) return core;
      return noise(x, y) > 14 ? bright : hot;
    }
    const half = y < 7 ? 2 + y * .32 : y < 19 ? 5 : Math.max(0, (29 - y) * .5);
    if (dx > half + 2) return null;
    if (dx > half) return noise(x,y) > 7 ? mid : edge;
    if (kind === "hunter" && y % 6 < 2) return mid;
    if (dx < 1.6 && y > 6 && y < 23) return core;
    if (dx < 3 && y > 4) return bright;
    return hot;
  });
}

export function drawBossProjectile(ctx: CanvasRenderingContext2D, p: Projectile, stage: number, age: number) {
  const sprite = projectileTexture(stage, p.kind);
  const [ , mid, hot, bright] = colors[stage - 1];
  ctx.save();
  if (p.kind === "hunter" && p.life !== undefined) {
    ctx.globalAlpha *= Math.max(0, Math.min(1, p.life / .7));
  }
  ctx.translate(Math.round(p.x), Math.round(p.y));
  if (p.kind !== "dust") ctx.rotate(Math.atan2(p.vy, p.vx) - Math.PI / 2);
  ctx.imageSmoothingEnabled = false;
  if (p.kind === "drill") {
    const sway = Math.round(Math.sin((p.life ?? 0) * 24) * 3);
    ctx.translate(sway, 0);
  }
  if (p.kind !== "slash" && p.kind !== "dust") {
    for (let i = 0; i < 4; i++) {
      const flicker = Math.floor(age * 24 + i * 3) % 5;
      ctx.fillStyle = i % 2 ? mid : hot;
      ctx.fillRect((i % 2 ? 1 : -1) * (4 + flicker), -19 - i * 5, 3, 5 - i / 2);
    }
  }
  const size = p.kind === "dust" ? 30 : p.kind === "slash" ? 45 : 34;
  ctx.drawImage(sprite, -size / 2, -size * .75, size, size * 1.5);
  if (p.kind === "hunter") {
    ctx.fillStyle = bright;
    ctx.fillRect(-13, -4, 3, 5); ctx.fillRect(10, -4, 3, 5);
  }
  ctx.restore();
}

function beamTexture(stage: number) {
  const [edge, mid, hot, bright, core] = colors[stage - 1];
  return texture(`beam-${stage}`, 32, 96, (x,y) => {
    const d = Math.abs(x - 15.5);
    const jag = noise(0,y) % 3;
    if (d > 14 - jag) return null;
    if (d > 11 - jag) return noise(x,y) > 11 ? mid : edge;
    if (d > 8 - jag / 2) return hot;
    if ((y + Math.floor(d * (stage % 2 ? 2 : -2))) % (10 + stage * 2) < 2)
      return d < 4 ? bright : hot;
    if (d > 4) return noise(x,y) > 16 ? bright : hot;
    return noise(x,y) > 4 ? core : bright;
  });
}

function burstTexture(stage: number) {
  const [edge, mid, hot, bright, core] = colors[stage - 1];
  return texture(`burst-${stage}`, 48, 48, (x,y) => {
    const dx=x-23.5, dy=y-23.5, d=Math.hypot(dx,dy);
    const a=Math.atan2(dy,dx);
    const rim=20 + Math.sin(a*9)*2 + Math.sin(a*15)*1.5;
    if (d > rim + 2) return null;
    if (d > rim) return noise(x,y) > 11 ? mid : edge;
    if (d > rim - 3) return hot;
    if (d > rim - 6) return bright;
    if (d > 8) return noise(x,y) > 10 ? hot : bright;
    return core;
  });
}

function ringTexture(stage: number) {
  const [, mid, hot, bright] = colors[stage - 1];
  return texture(`ring-${stage}`, 80, 80, (x,y) => {
    const d=Math.hypot(x-39.5,y-39.5), a=Math.atan2(y-39.5,x-39.5);
    const r=35 + Math.sin(a*12)*.7;
    if (Math.abs(d-r)>2.5) return null;
    if (Math.abs(d-r)<.8) return bright;
    return Math.floor((a+Math.PI)*12) % 3 === 0 ? hot : mid;
  });
}

type Hazard = Boss["hazards"][number];

function warningLine(ctx: CanvasRenderingContext2D, h: Hazard, age: number) {
  const half=h.width/2;
  ctx.fillStyle="rgba(221,42,45,.22)";
  ctx.fillRect(-half,0,h.width,h.length);
  ctx.fillStyle="#fa4949";
  for (let y=0;y<h.length;y+=26) {
    ctx.fillRect(-half,y,3,15); ctx.fillRect(half-3,y,3,15);
    if ((Math.floor(y/26)+Math.floor(age*5))%3 === 0) {
      ctx.fillStyle="#ff7770";
      ctx.fillRect(-5,y+6,10,3); ctx.fillRect(-2,y+9,4,3);
      ctx.fillStyle="#fa4949";
    }
  }
}

function activeLine(ctx: CanvasRenderingContext2D, h: Hazard, stage: number, age: number) {
  const beam=beamTexture(stage);
  ctx.imageSmoothingEnabled=false;
  for (let y=0;y<h.length;y+=144) {
    const height=Math.min(144,h.length-y);
    ctx.drawImage(beam,0,0,32,96*(height/144),-h.width/2,y,h.width,height);
  }
  const [, , hot, bright] = colors[stage-1];
  for (let i=0;i<18;i++) {
    const y=((i*79 + age*260) % h.length);
    const side=i%2 ? 1 : -1;
    const x=side*(h.width/2 + 2 + (i%4)*3);
    ctx.fillStyle=i%3 ? hot : bright;
    ctx.fillRect(Math.round(x),Math.round(y),3,5+(i%3)*3);
  }
  // 중심 광선을 따라 이동하는 마디와 바깥쪽으로 튀는 잔광입니다.
  const [edge, , hotColor, brightColor] = colors[stage - 1];
  for (let y = (age * (110 + stage * 13)) % 90; y < h.length; y += 90) {
    ctx.fillStyle = brightColor;
    ctx.fillRect(-h.width * .34, Math.round(y), h.width * .68, 2);
    for (const side of [-1, 1]) {
      ctx.fillStyle = edge;
      ctx.fillRect(side * (h.width / 2 + 6) - 2, Math.round(y + 5), 4, 9);
      ctx.fillStyle = hotColor;
      ctx.fillRect(side * (h.width / 2 + 10 + Math.sin(age * 9 + y) * 3) - 1, Math.round(y + 8), 3, 5);
    }
  }
}

function activeBurst(ctx: CanvasRenderingContext2D, h: Hazard, stage: number, age: number) {
  const [edge, mid, hot, bright] = colors[stage - 1];
  const size = h.width * 2;
  ctx.drawImage(burstTexture(stage), h.x - size / 2, h.y - size / 2, size, size);
  const pulse = .82 + .12 * Math.sin(age * 19);
  ctx.drawImage(ringTexture(stage), h.x - size * pulse / 2, h.y - size * pulse / 2, size * pulse, size * pulse);
  for (let i = 0; i < 14; i++) {
    const angle = i * Math.PI * 2 / 14 + stage * .17;
    const radius = h.width * (.72 + ((age * 2 + i * .19) % 1) * .42);
    ctx.fillStyle = [edge, mid, hot, bright][i % 4];
    ctx.fillRect(Math.round(h.x + Math.cos(angle) * radius) - 2,
      Math.round(h.y + Math.sin(angle) * radius) - 2, 4, 4 + i % 3);
  }
}

function warningCircle(ctx: CanvasRenderingContext2D, h: Hazard, age: number) {
  const r=h.kind === "ring" ? h.length : h.width;
  const cell = 4;
  for (let y=-Math.ceil(r/cell);y<=Math.ceil(r/cell);y++) {
    const extent=Math.sqrt(Math.max(0,r*r-(y*cell)**2));
    if (!extent) continue;
    if (h.kind !== "ring") {
      ctx.fillStyle="rgba(220,39,49,.2)";
      ctx.fillRect(Math.round(h.x-extent),Math.round(h.y+y*cell),Math.round(extent*2),cell);
    }
    ctx.fillStyle="#ff5955";
    ctx.fillRect(Math.round(h.x-extent),Math.round(h.y+y*cell),cell,cell);
    ctx.fillRect(Math.round(h.x+extent-cell),Math.round(h.y+y*cell),cell,cell);
  }
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6+Math.floor(age*5)*.05;
    ctx.fillStyle="#ff9b80";
    ctx.fillRect(Math.round(h.x+Math.cos(a)*r)-2,Math.round(h.y+Math.sin(a)*r)-2,4,4);
  }
}

function charge(ctx: CanvasRenderingContext2D, x: number, y: number, stage: number, age: number) {
  const [edge, mid, hot, bright, core] = colors[stage - 1];
  const frame=Math.floor(age*16)%4;
  const radius = 22 + Math.sin(age * 12) * 3;
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6 + Math.floor(age * 12) * .045 * (stage % 2 ? 1 : -1);
    const px = Math.round(x + Math.cos(angle) * radius);
    const py = Math.round(y + Math.sin(angle) * radius * .65);
    ctx.fillStyle = i % 3 === 0 ? bright : mid;
    ctx.fillRect(px - 2, py - 2, 4, 4);
    if (i % 3 === 0) {
      ctx.fillStyle = edge;
      ctx.fillRect(px - 3, py + 2, 5, 2);
    }
  }
  ctx.fillStyle=hot;
  ctx.fillRect(x-10-frame,y-4,20+frame*2,8);
  ctx.fillStyle=bright;
  ctx.fillRect(x-6,y-6,12,12);
  ctx.fillStyle=core;
  ctx.fillRect(x-3,y-3,6,6);
  for (let i=0;i<6;i++) {
    const angle=i*Math.PI/3+frame*.15;
    ctx.fillStyle=i%2 ? hot : bright;
    ctx.fillRect(Math.round(x+Math.cos(angle)*17)-2,Math.round(y+Math.sin(angle)*12)-2,4,4);
  }
}

function sweepingArc(ctx: CanvasRenderingContext2D, h: Hazard, stage: number) {
  const [edge, mid, hot, bright, core] = colors[stage - 1];
  const outer = h.length + h.width / 2;
  const textureOuter = (h.sweep?.baseLength ?? h.length) + h.width / 2;
  // 몸통에서 독침 끝까지 이어지는 부채꼴을 같은 좌표로 예고합니다.
  const size = Math.ceil(textureOuter / 5) * 10 + 10;
  const center = size / 2;
  const warning = h.warn > 0;
  const sector = texture(`tail-${stage}-${Math.round(textureOuter)}-${warning}`, size, size, (x, y) => {
    const dx = x - center, dy = y - center;
    const r = Math.hypot(dx, dy);
    const delta = Math.abs(Math.atan2(dx, dy));
    if (r > textureOuter || delta >= .7) return null;
    if (warning) return delta > .66 || r > textureOuter - 5 ? "rgba(255,65,65,.65)" : "rgba(238,47,53,.19)";
    return r > textureOuter - h.width ? (noise(x, y) % 3 ? hot : core)
      : delta > .65 ? hot + "a6" : mid + "30";
  });
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(-h.angle);
  ctx.scale(outer / textureOuter, outer / textureOuter);
  ctx.drawImage(sector, -center, -center);
  ctx.restore();
  if (h.warn > 0) return;
  if (h.sweep) return; // 엠퍼러의 실제 꼬리는 몸통과 함께 그립니다.
  // 곡선을 따라 마디의 방향을 맞추고 끝으로 갈수록 가늘게 그립니다.
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(-h.angle);
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const bend = Math.sin(t * Math.PI) * 38;
    const tangent = Math.atan2(Math.cos(t * Math.PI) * 38 * Math.PI, outer);
    ctx.save();
    ctx.translate(Math.round(bend), Math.round(outer * t));
    ctx.rotate(-tangent);
    const width = Math.max(3, Math.round(28 * (1 - t) + 4));
    ctx.fillStyle = edge;
    ctx.fillRect(-width / 2, -5, width, 10);
    ctx.fillStyle = i % 4 === 0 ? mid : hot;
    ctx.fillRect(-width / 2 + 2, -4, Math.max(1, width - 4), 6);
    if (i > 32) {
      ctx.fillStyle = bright;
      ctx.fillRect(-2, -3, 3, 6);
    }
    ctx.restore();
  }
  ctx.restore();
}



function darkness(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle="rgba(8,7,20,.952)";
  const cell=5, radius=145;
  for (let yy=0;yy<1200;yy+=cell) {
    const dy=yy+cell/2-y;
    const span=Math.abs(dy)<radius ? Math.sqrt(radius*radius-dy*dy) : 0;
    const left=Math.max(0,Math.floor((x-span)/cell)*cell);
    const right=Math.min(675,Math.ceil((x+span)/cell)*cell);
    if (!span) ctx.fillRect(0,yy,675,cell);
    else {
      ctx.fillRect(0,yy,left,cell);
      ctx.fillRect(right,yy,675-right,cell);
    }
  }
}

function attackWarningSign(ctx: CanvasRenderingContext2D, b: Boss) {
  const laser = b.hazards.find(h => h.laser && h.warn > 0);
  const stab = b.hazards.find(h => h.stab?.announce && h.warn > 0);
  const warning = laser ?? stab;
  if (!warning) return;
  if (!laser && Math.floor((1 - warning.warn) * 6) % 2 !== 0) return;
  // 테두리의 밝기를 바꿔 경고를 유지하면서 공격 위치를 가리지 않게 합니다.
  const pulse = Math.floor(b.age * 6) % 2 === 0;
  const width = 281, height = 60, x = (675 - width) / 2, y = (1200 - height) / 2;
  ctx.save();
  ctx.fillStyle = "#2b2020"; ctx.fillRect(x, y, width, height);
  ctx.fillStyle = pulse ? "#ffc34b" : "#b97a28"; ctx.fillRect(x + 3, y + 3, width - 6, height - 6);
  ctx.fillStyle = "#392824"; ctx.fillRect(x + 6, y + 6, width - 12, height - 12);
  // 계단형 삼각 표지와 느낌표를 도트로 그립니다.
  ctx.fillStyle = "#ffc34b";
  for (let row = 0; row < 8; row++) ctx.fillRect(x + 30 - row * 2, y + 12 + row * 4, 4 + row * 4, 4);
  ctx.fillStyle = "#392824";
  ctx.fillRect(x + 29, y + 22, 4, 11); ctx.fillRect(x + 29, y + 36, 4, 4);
  ctx.fillStyle = "#ffe19a"; ctx.font = "600 22px sans-serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText(laser ? (laser.damage >= 5 ? "주의 · 즉사 레이저" : "주의 · 레이저 공격") : "주의 · 꼬리 공격", x + 58, y + height / 2);
  ctx.restore();
}

export function drawBossHazards(ctx: CanvasRenderingContext2D, b: Boss, stage: number, px: number, py: number) {
  ctx.save(); ctx.imageSmoothingEnabled=false;
  if (!b.raid && ((b.pattern === 0 && (b.elapsed < .4 || b.elapsed % .42 < .09)) ||
    b.hazards.some(h => h.kind === "line" && h.warn > 0 && !h.followDevilTail))) {
    charge(ctx,Math.round(b.x),Math.round(b.y+60),stage,b.age);
  }
  if (b.shield) {
    const ring=ringTexture(stage);
    const radius = 155 * BOSS_SCALE / 1.2;
    ctx.drawImage(ring,Math.round(b.x-radius),Math.round(b.y-radius),radius*2,radius*2);
    if (b.bounce) {
      for (let i = 0; i < b.bounce.hits; i++) {
        const angle = i * Math.PI * 2 / 8 + .2;
        ctx.save();
        ctx.translate(b.x, b.y); ctx.rotate(angle);
        ctx.strokeStyle = "#d7f9ff"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -radius);
        ctx.lineTo(7, -radius + 10); ctx.lineTo(2, -radius + 18);
        ctx.lineTo(11, -radius + 28 + i * 2); ctx.stroke();
        ctx.strokeStyle = "#62cce9"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(2, -radius + 18); ctx.lineTo(-7, -radius + 25); ctx.stroke();
        ctx.restore();
      }
    }
  }
  if (b.bounce && b.bounce.phase !== "bounce" && b.bounce.shake > 0) {
    const spread = 1 - b.bounce.shake / .2;
    for (let i = 0; i < 20; i++) {
      const angle = i * Math.PI * 2 / 20, r = 170 + spread * 45;
      ctx.fillStyle = i % 2 ? "#7bdcf5" : "#d7f9ff";
      ctx.fillRect(b.x + Math.cos(angle) * r, b.y + Math.sin(angle) * r, 5, 8);
    }
  }
  if (b.bounce?.phase === "groggy") {
    ctx.save();
    ctx.fillStyle = "#382418"; ctx.fillRect(b.x - 52, b.y + 145, 104, 30);
    ctx.fillStyle = "#ffd56b"; ctx.font = "600 18px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("기절", b.x, b.y + 160);
    ctx.restore();
  }
  for (const h of b.hazards) {
    ctx.save();
    if (h.kind === "dark") darkness(ctx,px,py);
    else if (h.kind === "arc") sweepingArc(ctx,h,stage);
    else if (h.stab) {
      const { targetX: x, targetY: y } = h.stab;
      const size = h.width;
      if (h.warn > 0) {
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(-h.angle);
        ctx.fillStyle = "rgba(255,55,55,.16)";
        ctx.fillRect(-16, 0, 32, h.length);
        ctx.fillStyle = "rgba(255,100,80,.7)";
        for (let along = 0; along < h.length; along += 24) {
          const dash = Math.min(12, h.length - along);
          ctx.fillRect(-16, along, 2, dash);
          ctx.fillRect(14, along, 2, dash);
        }
        ctx.restore();
        ctx.fillStyle = "rgba(255,55,55,.22)";
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
        ctx.strokeStyle = "#ff5353";
        ctx.lineWidth = 3;
        ctx.strokeRect(x - size / 2, y - size / 2, size, size);
        ctx.fillStyle = "#ffaaa0";
        ctx.fillRect(x - 7, y - 1, 14, 2);
        ctx.fillRect(x - 1, y - 7, 2, 14);
      } else {
        const pose = h.devilStaff ? devilStaffPose(h) : null;
        const { tipX, tipY } = pose
          ? { tipX: h.x + Math.sin(pose.angle) * pose.length, tipY: h.y + Math.cos(pose.angle) * pose.length }
          : emperorTailPose(h);
        ctx.drawImage(burstTexture(stage), tipX - 12, tipY - 12, 24, 24);
      }
    } else if (h.kind === "line") {
      ctx.translate(h.x,h.y); ctx.rotate(-h.angle);
      if (h.warn>0) warningLine(ctx,h,b.age);
      else {
        if (h.followDevilTail) {
          // 꼬리 끝에서 시작해 광선 폭까지 부드럽게 퍼집니다.
          ctx.beginPath();
          ctx.moveTo(-4, 0); ctx.lineTo(4, 0);
          ctx.lineTo(h.width / 2, 50); ctx.lineTo(h.width / 2, h.length);
          ctx.lineTo(-h.width / 2, h.length); ctx.lineTo(-h.width / 2, 50);
          ctx.closePath(); ctx.clip();
        }
        activeLine(ctx,h,stage,b.age);
      }
    } else if (h.kind === "circle" || h.kind === "ring") {
      if (h.warn>0) {
        warningCircle(ctx,h,b.age);
        if (h.aerial && h.warn < .55) {
          const fall = 1 - h.warn / .55;
          const x = h.x + (1 - fall) * 55, y = h.y - (1 - fall) * 230;
          ctx.save();
          ctx.translate(x, y); ctx.rotate(-.23);
          if (h.devilFace) {
            ctx.imageSmoothingEnabled = false;
            const frame = Math.floor(b.age * 18);
            // 아래쪽은 얼굴에 붙이고 위쪽으로 갈수록 불꽃을 가늘게 흩뿌립니다.
            for (let row = 0; row < 17; row++) {
              const width = Math.max(1, Math.round((1 - row / 17) * 5));
              const drift = Math.round(Math.sin(row * .48 + frame * .7) * row * .16);
              const y = -15 - row * 2;
              ctx.fillStyle = row < 7 ? "#a73596" : "#752778";
              ctx.fillRect(drift - width, y, width * 2, 2);
              if (row < 12) {
                ctx.fillStyle = row < 5 ? "#f5a8e9" : "#df65cf";
                ctx.fillRect(drift - Math.max(1, width - 2), y, Math.max(2, width * 2 - 4), 2);
              }
            }
            for (let i = 0; i < 7; i++) {
              const phase = (frame + i * 5) % 19;
              const side = i % 2 ? 1 : -1;
              ctx.fillStyle = phase < 9 ? "#e66fce" : "#a73596";
              ctx.fillRect(Math.round(side * (5 + phase * .35) + Math.sin(i * 4 + frame) * 2),
                -18 - phase * 2, 2, 2);
            }
            ctx.drawImage(devilBombTexture(), -17, -16, 34, 39);
          } else {
            ctx.fillStyle = "#ff9d32"; ctx.fillRect(-4, -38, 8, 26);
            ctx.fillStyle = "#fff1a1"; ctx.fillRect(-2, -30, 4, 18);
            ctx.fillStyle = "#603a29"; ctx.fillRect(-8, -13, 16, 20);
            ctx.fillStyle = "#78c9d9"; ctx.fillRect(-5, -10, 10, 15);
            ctx.fillStyle = "#e74d31"; ctx.fillRect(-4, 5, 8, 5);
          }
          ctx.restore();
        }
      }
      else if (h.kind === "ring") {
        const size=2*(h.length+h.width);
        ctx.drawImage(ringTexture(stage),h.x-size/2,h.y-size/2,size,size);
      } else {
        activeBurst(ctx, h, stage, b.age);
      }
    }
    ctx.restore();
    if (h.followDevilTail) {
      ctx.save();
      ctx.globalAlpha = h.warn > 0 ? 1 : .85;
      charge(ctx, Math.round(h.x), Math.round(h.y), 6, b.age);
      ctx.restore();
    }
  }
  attackWarningSign(ctx, b);
  ctx.restore();
}
