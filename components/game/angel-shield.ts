type PixelPoint = readonly [number, number];

// 격자 위에서 면을 채워 확대해도 도트 윤곽을 유지합니다.
function pixelShape(ctx: CanvasRenderingContext2D, points: readonly PixelPoint[], color: string,
  hole?: readonly PixelPoint[]) {
  ctx.fillStyle = color;
  for (let y = 0; y < 48; y++) {
    const crossings: number[] = [];
    for (const outline of hole ? [points, hole] : [points]) {
      for (let i = 0; i < outline.length; i++) {
        const [ax, ay] = outline[i];
        const [bx, by] = outline[(i + 1) % outline.length];
        const scan = y + .5;
        if ((ay <= scan && by > scan) || (by <= scan && ay > scan))
          crossings.push(ax + (scan - ay) * (bx - ax) / (by - ay));
      }
    }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const left = Math.ceil(crossings[i] - .5);
      const right = Math.ceil(crossings[i + 1] - .5);
      if (right > left) ctx.fillRect(left, y, right - left, 1);
    }
  }
}

export function drawAngelShield(ctx: CanvasRenderingContext2D, x: number, y: number, age: number) {
  ctx.save();
  ctx.translate(Math.round(x) - 90, Math.round(y) - 72);
  ctx.scale(3, 3);
  ctx.imageSmoothingEnabled = false;
  const shape = (points: readonly PixelPoint[], color: string) => pixelShape(ctx, points, color);
  const wing = () => {
    shape([[20,21],[15,17],[8,16],[1,10],[2,18],[5,23],[3,22],[7,28],[12,30],[11,31],[18,33],[22,27]], "#85501b");
    shape([[19,22],[14,19],[8,18],[3,14],[5,20],[10,24],[6,23],[9,27],[15,29],[14,30],[19,30],[21,26]], "#e9a52d");
    shape([[18,22],[13,20],[8,19],[4,16],[7,21],[13,24],[9,24],[12,27],[18,28],[20,25]], "#ffe37a");
    shape([[5,17],[9,19],[15,21],[18,23],[13,22],[8,21]], "#fff3bd");
  };
  ctx.save();
  ctx.translate(0, Math.round(Math.sin(age * 7)));
  wing();
  ctx.translate(60, 0);
  ctx.scale(-1, 1);
  wing();
  ctx.restore();
  // 반투명 중심과 계단식 금빛 테두리
  const inner: readonly PixelPoint[] = [[30,6],[38,10],[40,13],[40,28],[37,33],[30,39],[23,33],[20,28],[20,13],[22,10]];
  shape(inner, "rgba(255,225,111,.20)");
  pixelShape(ctx, [[30,3],[40,7],[43,12],[43,29],[40,35],[30,44],[20,35],[17,29],[17,12],[20,7]], "#9a601e", inner);
  pixelShape(ctx, [[30,4],[39,8],[42,12],[42,28],[39,34],[30,42],[21,34],[18,28],[18,12],[21,8]], "#ffd45a", inner);
  ctx.fillStyle = "#fff4b8";
  ctx.fillRect(20, 12, 1, 12);
  ctx.fillRect(22, 9, 4, 1);
  ctx.fillRect(38, 29, 1, 3);
  for (let i = 0; i < 6; i++) {
    const angle = age * 1.8 + i * Math.PI / 3;
    const sx = Math.round(30 + Math.cos(angle) * 15);
    const sy = Math.round(23 + Math.sin(angle) * 21);
    ctx.fillStyle = i % 2 ? "#fff4bd" : "#ffce46";
    ctx.fillRect(sx, sy - 1, 1, 3);
    ctx.fillRect(sx - 1, sy, 3, 1);
  }
  ctx.restore();
}
