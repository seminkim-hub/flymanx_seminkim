// 원화를 조각으로 잘라 겹치면 경계에 잔상이 남습니다.
// 전체 이미지를 역방향으로 샘플링하고 몸통에서 멀어질수록 관절 회전을 적용합니다.
type Joint = { x: number; y: number; angle: number; weight: number };
type Animation = { frames: HTMLCanvasElement[] };
const cache = new WeakMap<HTMLImageElement, Animation>();
const FRAME_COUNT = 9;

function smooth(a: number, b: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function band(y: number, start: number, full: number, end: number, stop: number) {
  return smooth(start, full, y) * (1 - smooth(end, stop, y));
}
function joints(stage: number, x: number, y: number, right: boolean): Joint[] {
  const outer = (full: number, zero: number) => 1 - smooth(full, zero, x);
  switch (stage) {
    case 1: return [];
    case 2: return [{ x: 62, y: 53, angle: .09,
      weight: outer(44, 65) * band(y, 17, 33, 81, 96) *
        (right ? smooth(23, 37, y) : 1) }];
    case 3: return [
      { x: 50, y: 49, angle: .065, weight: outer(33, 53) * band(y, 17, 30, 68, 81) },
      { x: 58, y: 22, angle: .09, weight: outer(39, 62) * (1 - smooth(12, 25, y)) },
      { x: 52, y: 81, angle: .08, weight: outer(37, 60) * smooth(72, 84, y) },
    ];
    case 4: return [{ x: 69, y: 47, angle: .16,
      weight: outer(42, 77) * band(y, 0, 24, 58, 88) }];
    case 5: return [
      { x: 68, y: 43, angle: .19, weight: outer(49, 73) * (1 - smooth(37, 49, y)) },
      { x: 61, y: 51, angle: .12, weight: outer(43, 65) * band(y, 39, 52, 83, 95) },
    ];
    case 6: return [{ x: 65, y: 35, angle: .13,
      weight: outer(42, 74) * band(y, 0, 14, 59, 85) }];
    default: return [];
  }
}

// 변형된 위치에서 원본 좌표를 찾습니다. 모든 출력 픽셀은 원본에서 한 번만 읽습니다.
export function bossDisplacement(stage: number, x: number, y: number, wave: number): [number, number] {
  if (stage === 1) return [0, 0];
  // 큰 회전은 관절 경계에서 원화가 접히므로 모든 프레임의 변형을 제한합니다.
  wave *= .7;
  const right = x > 80;
  const localX = right ? 160 - x : x;
  let dx = 0, dy = 0;
  for (const joint of joints(stage, localX, y, right)) {
    const angle = wave * joint.angle * joint.weight;
    const vx = localX - joint.x, vy = y - joint.y;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    dx += vx * (cos - 1) - vy * sin;
    dy += vx * sin + vy * (cos - 1);
  }
  if (right) dx = -dx;
  if (right && stage === 6) {
    // 지팡이와 날개가 겹치는 구간에서도 변위를 연속적으로 연결합니다.
    const distance = Math.abs(x - 132);
    const wingWeight = smooth(5, 22, distance);
    dx *= wingWeight;
    dy *= wingWeight;
    const angle = wave * .025 * (1 - smooth(3, 18, distance)) * band(y, -4, 5, 89, 100);
    const vx = x - 132, vy = y - 58;
    dx += vx * (Math.cos(angle) - 1) - vy * Math.sin(angle);
    dy += vx * Math.sin(angle) + vy * (Math.cos(angle) - 1);
  }
  return [dx, dy];
}

// 고정점 반복은 변위 기울기가 큰 관절에서 진동할 수 있습니다.
// 뉴턴 반복으로 역좌표를 구해 원본의 다른 부분이 섞여 남지 않게 합니다.
export function bossSourcePoint(stage: number, tx: number, ty: number, wave: number): [number, number] {
  if (wave === 0 || stage === 1) return [tx, ty];
  let x = tx, y = ty;
  const epsilon = .05;
  for (let i = 0; i < 8; i++) {
    const [dx, dy] = bossDisplacement(stage, x, y, wave);
    const ex = x + dx - tx, ey = y + dy - ty;
    if (Math.abs(ex) + Math.abs(ey) < .01) break;
    const [xx, xy] = bossDisplacement(stage, x + epsilon, y, wave);
    const [yx, yy] = bossDisplacement(stage, x, y + epsilon, wave);
    const a = 1 + (xx - dx) / epsilon, b = (yx - dx) / epsilon;
    const c = (xy - dy) / epsilon, d = 1 + (yy - dy) / epsilon;
    const determinant = a * d - b * c;
    if (Math.abs(determinant) < .05) break;
    const stepX = (d * ex - b * ey) / determinant;
    const stepY = (a * ey - c * ex) / determinant;
    const scale = Math.max(1, Math.hypot(stepX, stepY) / 4);
    x -= stepX / scale; y -= stepY / scale;
  }
  return [x, y];
}

// 날개만 별도 레이어로 분리합니다. 눈과 금색 몸통은 모든 프레임에서 같은 위치에 그립니다.
function buildWasper(image: HTMLImageElement): Animation {
  const width = image.naturalWidth, height = image.naturalHeight;
  const layer = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    return canvas;
  };
  const body = layer(), wings = [layer(), layer()];
  const source = body.getContext("2d")!;
  source.drawImage(image, 0, 0);
  const bodyPixels = source.getImageData(0, 0, width, height);
  const wingContexts = wings.map(canvas => canvas.getContext("2d")!);
  const wingPixels = wingContexts.map(ctx => ctx.createImageData(width, height));
  const outline = [[10, 10], [26, 4], [41, 5], [51, 10], [57, 17], [59, 21],
    [54, 24], [50, 23], [46, 20], [41, 22], [37, 27], [32, 31], [26, 29], [20, 24], [14, 18]];
  const inWing = (x: number, y: number) => {
    let inside = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [ax, ay] = outline[i], [bx, by] = outline[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const side = x < width / 2 ? 0 : 1;
    const localX = side === 0 ? (x + .5) * 160 / width : 160 - (x + .5) * 160 / width;
    const localY = (y + .5) * 100 / height;
    const i = (y * width + x) * 4;
    const [r, g, b, alpha] = bodyPixels.data.subarray(i, i + 4);
    // 날개 바깥쪽은 테두리까지 옮기고, 관절의 금색 외골격과 눈은 고정합니다.
    const bodyColor = localX >= 36 && r > g * 1.18 && g > b * 1.35;
    if (!alpha || !inWing(localX, localY) || bodyColor) continue;
    wingPixels[side].data.set(bodyPixels.data.subarray(i, i + 4), i);
    bodyPixels.data.fill(0, i, i + 4);
  }
  source.putImageData(bodyPixels, 0, 0);
  wingContexts.forEach((ctx, i) => ctx.putImageData(wingPixels[i], 0, 0));
  const frames = Array.from({ length: FRAME_COUNT }, (_, frame) => {
    const canvas = document.createElement("canvas");
    canvas.width = width + 24; canvas.height = height + 24;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    const wave = (frame - (FRAME_COUNT - 1) / 2) / ((FRAME_COUNT - 1) / 2);
    wings.forEach((wing, side) => {
      const pivotX = (side === 0 ? 45 : 115) * width / 160, pivotY = 24 * height / 100;
      ctx.save();
      ctx.translate(12 + pivotX, 12 + pivotY);
      ctx.rotate((side === 0 ? 1 : -1) * (.26 + .1 * wave));
      ctx.drawImage(wing, -pivotX, -pivotY);
      ctx.restore();
    });
    ctx.drawImage(body, 12, 12);
    return canvas;
  });
  return { frames };
}

function build(image: HTMLImageElement, stage: number): Animation {
  if (stage === 1) return buildWasper(image);
  const width = image.naturalWidth, height = image.naturalHeight;
  const source = document.createElement("canvas");
  source.width = width; source.height = height;
  const sourceCtx = source.getContext("2d")!;
  sourceCtx.drawImage(image, 0, 0);
  const pixels = sourceCtx.getImageData(0, 0, width, height).data;
  const frames = Array.from({ length: FRAME_COUNT }, (_, frame) => {
    const canvas = document.createElement("canvas");
    canvas.width = width + 24; canvas.height = height + 24;
    const ctx = canvas.getContext("2d")!;
    const output = ctx.createImageData(canvas.width, canvas.height);
    const wave = (frame - (FRAME_COUNT - 1) / 2) / ((FRAME_COUNT - 1) / 2);
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      const targetX = (x - 12) * 160 / width, targetY = (y - 12) * 100 / height;
      const [sx, sy] = bossSourcePoint(stage, targetX, targetY, wave);
      const ix = Math.round(sx * width / 160), iy = Math.round(sy * height / 100);
      if (ix < 0 || iy < 0 || ix >= width || iy >= height) continue;
      const from = (iy * width + ix) * 4, to = (y * canvas.width + x) * 4;
      for (let channel = 0; channel < 4; channel++) output.data[to + channel] = pixels[from + channel];
    }
    ctx.putImageData(output, 0, 0);
    return canvas;
  });
  return { frames };
}

export function drawBossMotion(ctx: CanvasRenderingContext2D, image: HTMLImageElement, stage: number,
  age: number, x: number, y: number, width: number, height: number) {
  let animation = cache.get(image);
  if (!animation) { animation = build(image, stage); cache.set(image, animation); }
  const rate = [0, .85, .65, .7, .8, .75, .5][stage] ?? .5;
  const time = Math.floor(age * 12) / 12;
  const frame = Math.round((Math.sin(time * Math.PI * 2 * rate) + 1) * (FRAME_COUNT - 1) / 2);
  const padX = 12 * width / image.naturalWidth, padY = 12 * height / image.naturalHeight;
  ctx.drawImage(animation.frames[frame], x - padX, y - padY, width + padX * 2, height + padY * 2);
}
