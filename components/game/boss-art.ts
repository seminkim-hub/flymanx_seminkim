import { BOSS_SCALE, type Boss } from "./bosses";
import { drawBossHazards } from "./boss-effects";

function drawEmperorTail(ctx: CanvasRenderingContext2D, boss: Boss) {
  const sweep = boss.hazards.find(h => h.sweep);
  const idleAngle = 2.45, idleLength = 95;
  let angle = idleAngle, length = idleLength;
  if (sweep?.sweep) {
    const attackLength = sweep.length + sweep.width / 2;
    if (sweep.warn > 0) {
      const progress = Math.max(0, Math.min(1, 1 - sweep.warn / .75));
      const eased = progress * progress * (3 - 2 * progress);
      const delta = Math.atan2(Math.sin(-1.1 - idleAngle), Math.cos(-1.1 - idleAngle));
      angle = idleAngle + delta * eased;
      length = idleLength + (attackLength - idleLength) * eased;
    } else {
      angle = sweep.angle;
      length = attackLength;
    }
  } else if (boss.source === 2 && boss.pattern === 2 && boss.elapsed > 3.95) {
    const progress = Math.max(0, Math.min(1, (boss.elapsed - 3.95) / .95));
    const eased = progress * progress * (3 - 2 * progress);
    const delta = Math.atan2(Math.sin(idleAngle - 1.1), Math.cos(idleAngle - 1.1));
    angle = 1.1 + delta * eased;
    const attackLength = 131 * 3.5 * 1.25 * 1.05 + 24 * 1.05 / 2;
    length = attackLength + (idleLength - attackLength) * eased;
  }
  ctx.save();
  ctx.translate(boss.x + 12, boss.y - 40);
  ctx.rotate(-angle);
  const bend = Math.min(48, length * .22);
  // 관절을 겹쳐 그려 꼬리가 몸통에서 이어지도록 합니다.
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = Math.sin(t * Math.PI) * bend;
    const y = length * t;
    const tangent = Math.atan2(Math.cos(t * Math.PI) * bend * Math.PI, length);
    const width = Math.max(5, 30 * (1 - t * .72));
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(-tangent);
    ctx.fillStyle = "#24232a";
    ctx.fillRect(-width / 2, -7, width, 14);
    ctx.fillStyle = i % 4 === 0 ? "#393740" : "#595660";
    ctx.fillRect(-width / 2 + 2, -5, width - 4, 10);
    ctx.fillStyle = "#a39ba2";
    ctx.fillRect(-width / 2 + 3, -4, Math.max(2, width * .4), 3);
    ctx.restore();
  }
  ctx.translate(0, length);
  ctx.fillStyle = "#29232c";
  ctx.beginPath();
  ctx.moveTo(-8, -5); ctx.lineTo(7, -5); ctx.lineTo(9, 5);
  ctx.lineTo(1, 20); ctx.lineTo(-2, 10); ctx.lineTo(-9, 3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#a64b4e";
  ctx.fillRect(-4, -2, 8, 8);
  ctx.fillStyle = "#e5b565";
  ctx.fillRect(-1, 6, 3, 6);
  ctx.restore();
}

/** 원화는 미리 읽은 도트 PNG를 사용합니다. */
export function drawBoss(ctx: CanvasRenderingContext2D, boss: Boss, stage: number,
  playerX: number, playerY: number, image?: HTMLImageElement, emperorBody?: HTMLImageElement) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const emperorAttack = boss.source === 2 && (boss.hazards.some(h => h.sweep) ||
    (boss.pattern === 2 && boss.elapsed > 3.95 && boss.elapsed < 4.9));
  const animatedBody = boss.stage === 2 && emperorAttack && emperorBody?.complete && emperorBody.naturalWidth
    ? emperorBody : image;
  if ((boss.stage === 2 && emperorAttack && animatedBody === emperorBody) ||
    (boss.stage !== 2 && emperorAttack)) {
    drawEmperorTail(ctx, boss);
  }
  if (animatedBody?.complete && animatedBody.naturalWidth) {
    ctx.translate(boss.x, boss.y);
    ctx.scale(BOSS_SCALE, BOSS_SCALE);
    const x = -150;
    const y = -94;
    ctx.drawImage(animatedBody, x, y, 300, 188);
    if (boss.source === 5 && boss.pattern === 1) {
      ctx.fillStyle = "#171421";
      ctx.fillRect(x + 105, y + 111, 13, 9);
      ctx.fillRect(x + 182, y + 111, 13, 9);
    }
  }
  ctx.restore();
  drawBossHazards(ctx, boss, stage, playerX, playerY);
}
