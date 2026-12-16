import { BOSS_SCALE, type Boss } from "./bosses";
import { drawBossHazards } from "./boss-effects";

/** 원화는 미리 읽은 도트 PNG를 사용합니다. */
export function drawBoss(ctx: CanvasRenderingContext2D, boss: Boss, stage: number,
  playerX: number, playerY: number, image?: HTMLImageElement) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (image?.complete && image.naturalWidth) {
    ctx.translate(boss.x, boss.y);
    ctx.scale(BOSS_SCALE, BOSS_SCALE);
    const x = -150;
    const y = -94;
    ctx.drawImage(image, x, y, 300, 188);
    if (boss.source === 5 && boss.pattern === 1) {
      ctx.fillStyle = "#171421";
      ctx.fillRect(x + 105, y + 111, 13, 9);
      ctx.fillRect(x + 182, y + 111, 13, 9);
    }
  }
  ctx.restore();
  drawBossHazards(ctx, boss, stage, playerX, playerY);
}
