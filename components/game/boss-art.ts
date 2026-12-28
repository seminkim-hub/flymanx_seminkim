import { BOSS_SCALE, DRAGO_RAID_RETURN, EMPEROR_TAIL_ROOT_Y, EMPEROR_TAIL_IDLE_LENGTH, emperorTailPose, emperorTailPoint, devilStaffRoot, devilStaffPose, type Boss } from "./bosses";
import { drawBossHazards, drawWasperHoneycomb } from "./boss-effects";
import { drawBossMotion } from "./boss-animation";

function drawEmperorTail(ctx: CanvasRenderingContext2D, boss: Boss, tail: HTMLImageElement) {
  const stab = boss.hazards.find(h => h.stab && h.warn <= 0) ?? boss.hazards.find(h => h.stab);
  const pose = stab ? emperorTailPose(stab) : {
    angle: Math.PI, length: EMPEROR_TAIL_IDLE_LENGTH, curl: 1,
  };
  const points = Array.from({ length: 65 }, (_, i) => emperorTailPoint(pose.length, pose.curl, i / 64));
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    distances.push(distances[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const total = distances[64];
  const pointAt = (distance: number) => {
    let i = 1;
    while (i < 64 && distances[i] < distance) i++;
    const span = distances[i] - distances[i - 1] || 1;
    const t = Math.max(0, Math.min(1, (distance - distances[i - 1]) / span));
    return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
      y: points[i - 1].y + (points[i].y - points[i - 1].y) * t };
  };
  ctx.save();
  ctx.translate(boss.x, boss.y + EMPEROR_TAIL_ROOT_Y);
  ctx.rotate(-pose.angle);
  // 긴 공격에서도 독침과 마디의 크기를 유지하고 가운데 마디를 반복합니다.
  const root = Math.min(24, total * .24), tip = Math.min(32, total * .3);
  const drawSection = (start: number, end: number, sourceStart: number, sourceEnd: number) => {
    const count = Math.max(1, Math.ceil((end - start) / 6));
    for (let i = 0; i < count; i++) {
      const a = pointAt(start + (end - start) * i / count);
      const b = pointAt(start + (end - start) * (i + 1) / count);
      const dx = b.x - a.x, dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      const sy = sourceStart + (sourceEnd - sourceStart) * i / count;
      const sh = (sourceEnd - sourceStart) / count;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(-Math.atan2(dx, dy));
      ctx.drawImage(tail, 0, sy, tail.naturalWidth, sh, -24, -1, 48, length + 2);
      ctx.restore();
    }
  };
  drawSection(0, root, 0, 18);
  const middle = Math.max(0, total - root - tip);
  const repeats = Math.max(1, Math.ceil(middle / 60));
  for (let i = 0; i < repeats && middle > 0; i++)
    drawSection(root + middle * i / repeats, root + middle * (i + 1) / repeats, 18, 70);
  drawSection(total - tip, total, 70, 96);
  ctx.restore();
}

function drawDevilStaff(ctx: CanvasRenderingContext2D, boss: Boss, h: Boss["hazards"][number]) {
  const root = devilStaffRoot(boss), pose = devilStaffPose(h);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(root.x, root.y);
  ctx.rotate(-pose.angle);
  const length = Math.round(pose.length);
  // 손잡이, 길어지는 지팡이 마디, 끝의 보석을 같은 축에 그립니다.
  ctx.fillStyle = "#321932"; ctx.fillRect(-7, -35, 14, length + 35);
  ctx.fillStyle = "#963d63"; ctx.fillRect(-4, -33, 8, length + 33);
  ctx.fillStyle = "#e77791"; ctx.fillRect(-2, -32, 3, length + 30);
  for (let y = 8; y < length - 12; y += 22) {
    ctx.fillStyle = "#50233f"; ctx.fillRect(-7, y, 14, 5);
    ctx.fillStyle = "#e9a177"; ctx.fillRect(-5, y, 10, 2);
  }
  ctx.fillStyle = "#39182f"; ctx.fillRect(-13, length - 17, 26, 19);
  ctx.fillStyle = "#b14572"; ctx.fillRect(-10, length - 20, 20, 19);
  ctx.fillStyle = "#ff839e"; ctx.fillRect(-6, length - 17, 12, 14);
  ctx.fillStyle = "#ffe4cf"; ctx.fillRect(-3, length - 15, 5, 7);
  ctx.restore();
}

/** 원화는 미리 읽은 도트 PNG를 사용합니다. */
export function drawBoss(ctx: CanvasRenderingContext2D, boss: Boss, stage: number,
  playerX: number, playerY: number, image?: HTMLImageElement, emperorBody?: HTMLImageElement, emperorTail?: HTMLImageElement) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const staff = boss.hazards.find(h => h.devilStaff && h.warn <= 0) ??
    boss.hazards.find(h => h.devilStaff && h.warn <= .4);
  const tailReady = emperorTail?.complete && emperorTail.naturalWidth;
  const animatedBody = boss.stage === 2 && tailReady && emperorBody?.complete && emperorBody.naturalWidth
    ? emperorBody : image;
  if (tailReady && boss.stage === 2 && animatedBody === emperorBody) {
    drawEmperorTail(ctx, boss, emperorTail);
  }
  if (animatedBody?.complete && animatedBody.naturalWidth) {
    const raid = boss.raid;
    const ease = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
    if (raid && raid.elapsed >= 1 && raid.elapsed < 1.65) {
      const t = (raid.elapsed - 1) / .65;
      ctx.save();
      ctx.translate(337.5, -250 + t * 1700);
      ctx.scale(2.2, 2.2);
      ctx.globalAlpha = .48 * Math.sin(t * Math.PI);
      ctx.filter = "brightness(0)";
      drawBossMotion(ctx, animatedBody, stage, boss.age, -150, -94, 300, 188);
      ctx.restore();
    }
    const ascent = raid ? (raid.elapsed < 1 ? ease(raid.elapsed) :
      raid.elapsed > DRAGO_RAID_RETURN ? 1 - ease((raid.elapsed - DRAGO_RAID_RETURN) / .4) : 1) : 0;
    ctx.translate(boss.x, boss.y - ascent * 650);
    ctx.scale(BOSS_SCALE * (1 + ascent * 1.3), BOSS_SCALE * (1 + ascent * 1.3));
    const x = -150;
    const y = -94;
    if (staff) {
      // 원화의 지팡이 자리를 비우고 움직이는 지팡이로 교체합니다.
      ctx.save();
      ctx.beginPath(); ctx.rect(-170, -110, 340, 220);
      const outline = [[126, 4], [138, 4], [138, 22], [134, 29], [135, 98], [127, 98], [128, 29], [125, 21]];
      outline.forEach(([sx, sy], i) => {
        const px = sx / 160 * 300 - 150, py = sy / 100 * 188 - 94;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath(); ctx.clip("evenodd");
      drawBossMotion(ctx, animatedBody, stage, boss.age, x, y, 300, 188);
      ctx.restore();
    } else drawBossMotion(ctx, animatedBody, stage, boss.age, x, y, 300, 188);
  }
  ctx.restore();
  if (staff) drawDevilStaff(ctx, boss, staff);
  drawWasperHoneycomb(ctx, boss);
  drawBossHazards(ctx, boss, stage, playerX, playerY);
}
