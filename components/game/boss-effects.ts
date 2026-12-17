import { BOSS_SCALE, type Boss } from "./bosses";

type Projectile = { x: number; y: number; vx: number; vy: number; kind: string; life?: number };
type Colors = [string, string, string, string, string];
const colors: Colors[] = [
  ["#583019", "#d87519", "#ffbd32", "#ffe67d", "#fff6d6"],
  ["#36213e", "#85446f", "#e477a7", "#ffb4ce", "#fff0d5"],
  ["#193c50", "#287b99", "#46c6d9", "#9af1eb", "#e6fff6"],
  ["#54252d", "#b53238", "#ff6040", "#ffad65", "#fff1bb"],
  ["#294333", "#41934e", "#8ae16d", "#d4ff9b", "#f4ffd9"],
  ["#441b37", "#a42d50", "#ef4b47", "#ff9d45", "#fff2a0"],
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
  const [, , hot, bright, core] = colors[stage - 1];
  const frame=Math.floor(age*16)%4;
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
      : delta > .65 ? "rgba(255,170,76,.65)" : "rgba(255,139,60,.16)";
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
  ctx.fillStyle="rgba(8,7,20,.94)";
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

export function drawBossHazards(ctx: CanvasRenderingContext2D, b: Boss, stage: number, px: number, py: number) {
  ctx.save(); ctx.imageSmoothingEnabled=false;
  if ((b.pattern === 0 && (b.elapsed < .4 || b.elapsed % .42 < .09)) ||
    b.hazards.some(h => h.kind === "line" && h.warn > 0)) {
    charge(ctx,Math.round(b.x),Math.round(b.y+60),stage,b.age);
  }
  if (b.shield) {
    const ring=ringTexture(stage);
    const radius = 155 * BOSS_SCALE / 1.2;
    ctx.drawImage(ring,Math.round(b.x-radius),Math.round(b.y-radius),radius*2,radius*2);
  }
  for (const h of b.hazards) {
    ctx.save();
    if (h.kind === "dark") darkness(ctx,px,py);
    else if (h.kind === "arc") sweepingArc(ctx,h,stage);
    else if (h.kind === "line") {
      ctx.translate(h.x,h.y); ctx.rotate(-h.angle);
      if (h.warn>0) warningLine(ctx,h,b.age);
      else activeLine(ctx,h,stage,b.age);
    } else if (h.kind === "circle" || h.kind === "ring") {
      if (h.warn>0) warningCircle(ctx,h,b.age);
      else if (h.kind === "ring") {
        const size=2*(h.length+h.width);
        ctx.drawImage(ringTexture(stage),h.x-size/2,h.y-size/2,size,size);
      } else {
        const size=h.width*2;
        ctx.drawImage(burstTexture(stage),h.x-size/2,h.y-size/2,size,size);
      }
    }
    ctx.restore();
  }
  ctx.restore();
}
