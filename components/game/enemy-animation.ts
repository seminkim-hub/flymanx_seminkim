// 날개와 몸통을 분리한 도트 프레임을 한 번만 만들어 재사용합니다.
type Motion = {
  left: number; right: number; top: number; bottom: number;
  rootY: number; amplitude: number; frequency: number;
};
const motions: Record<string, Motion> = {
  bee: { left: 11, right: 21, top: 5, bottom: 17, rootY: 15, amplitude: .28, frequency: 7 },
  butterfly: { left: 14, right: 18, top: 2, bottom: 29, rootY: 16, amplitude: .3, frequency: 3.2 },
  fly: { left: 10, right: 22, top: 4, bottom: 16, rootY: 14, amplitude: .3, frequency: 9 },
  mosquito: { left: 10, right: 22, top: 4, bottom: 16, rootY: 14, amplitude: .28, frequency: 8 },
  beetle: { left: 8, right: 24, top: 6, bottom: 25, rootY: 16, amplitude: .07, frequency: 2.6 },
  spider: { left: 11, right: 21, top: 2, bottom: 27, rootY: 16, amplitude: .09, frequency: 3.5 },
  "mini-spider": { left: 11, right: 21, top: 2, bottom: 27, rootY: 16, amplitude: .11, frequency: 5 },
  deermon: { left: 15, right: 33, top: 15, bottom: 39, rootY: 26, amplitude: .07, frequency: 2.4 },
};

type Frames = { frames: HTMLCanvasElement[]; padding: number };
const cache = new WeakMap<HTMLImageElement, Frames>();
const ENEMY_ANIMATION_FPS = 30;

function makeFrames(image: HTMLImageElement, motion: Motion): Frames {
  const width = image.naturalWidth, height = image.naturalHeight, padding = 8;
  const makeCanvas = (w: number, h: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    return canvas;
  };
  const source = makeCanvas(width, height);
  const sourceCtx = source.getContext("2d")!;
  sourceCtx.drawImage(image, 0, 0);
  const pixels = sourceCtx.getImageData(0, 0, width, height);
  const parts = [makeCanvas(width, height), makeCanvas(width, height), makeCanvas(width, height)];
  const partData = parts.map(part => part.getContext("2d")!.createImageData(width, height));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = (y * width + x) * 4;
    const side = y >= motion.top && y <= motion.bottom
      ? x < motion.left ? 1 : x >= motion.right ? 2 : 0 : 0;
    for (let channel = 0; channel < 4; channel++) partData[side].data[index + channel] = pixels.data[index + channel];
  }
  parts.forEach((part, index) => part.getContext("2d")!.putImageData(partData[index], 0, 0));
  const frames = Array.from({ length: 5 }, (_, frame) => {
    const canvas = makeCanvas(width + padding * 2, height + padding * 2);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    const angle = (frame - 2) / 2 * motion.amplitude;
    ctx.drawImage(parts[0], padding, padding);
    for (const side of [1, 2]) {
      const rootX = side === 1 ? motion.left : motion.right;
      ctx.save();
      ctx.translate(padding + rootX, padding + motion.rootY);
      ctx.rotate(side === 1 ? angle : -angle);
      ctx.drawImage(parts[side], -rootX, -motion.rootY);
      ctx.restore();
    }
    return canvas;
  });
  return { frames, padding };
}

export function drawAnimatedEnemy(ctx: CanvasRenderingContext2D, image: HTMLImageElement | undefined,
  id: string, x: number, y: number, size: number, time: number, phase: number) {
  if (!image?.complete || !image.naturalWidth) return;
  const motion = motions[id];
  if (!motion) return;
  let entry = cache.get(image);
  if (!entry) {
    entry = makeFrames(image, motion);
    cache.set(image, entry);
  }
  const animationTime = Math.floor(time * ENEMY_ANIMATION_FPS) / ENEMY_ANIMATION_FPS;
  const wave = Math.sin(animationTime * Math.PI * 2 * motion.frequency + phase);
  const frame = entry.frames[Math.round((wave + 1) * 2)];
  const padding = size * entry.padding / image.naturalWidth;
  ctx.drawImage(frame, Math.round(x - size / 2 - padding), Math.round(y - size / 2 - padding),
    size + padding * 2, size + padding * 2);
}
