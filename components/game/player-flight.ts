import { drawAngelShield } from "./angel-shield";

type FlightAppearance = {
  age: number;
  neonShield: boolean;
  neonImage?: HTMLImageElement;
  angelShield: boolean;
  opacity: number;
  shake: number;
  hitStrength: number;
};

let flightLayer: HTMLCanvasElement | undefined;

/** 기체와 꼬리 불꽃, 보호막을 같은 좌표에 그립니다. */
export function drawPlayerFlight(ctx: CanvasRenderingContext2D, player: HTMLImageElement | undefined,
  appearance: FlightAppearance) {
  if (!player?.complete || !player.naturalWidth) return;
  if (!flightLayer) {
    flightLayer = document.createElement("canvas");
    flightLayer.width = 224;
    flightLayer.height = 216;
  }
  const layer = flightLayer, paint = layer.getContext("2d")!;
  const cx = 112, cy = 96;
  paint.clearRect(0, 0, layer.width, layer.height);
  paint.imageSmoothingEnabled = false;
  const neon = appearance.neonImage;
  if (appearance.neonShield && neon?.complete && neon.naturalWidth)
    paint.drawImage(neon, cx - 46, cy - 56, 92, 112);
  if (appearance.angelShield) drawAngelShield(paint, cx, cy, appearance.age);
  paint.save();
  paint.translate(cx + appearance.shake, cy);
  paint.globalAlpha = appearance.opacity;
  const width = 70 * .85, height = 88 * .85;
  const sw = player.naturalWidth, sh = player.naturalHeight;
  const bodyHeight = Math.round(sh * 33 / 40);
  paint.save();
  paint.translate(-width / 2, -height / 2);
  paint.scale(width / 32, height / 40);
  // 분사구 중심을 고정하고 불꽃 길이와 뒤로 흐르는 빛만 바꿉니다.
  const phase = Math.floor(appearance.age * 20);
  const length = 10 + [0, 2, 1, 4, 2, 3][phase % 6];
  for (let row = 0; row < length; row++) {
    const fraction = row / length;
    const half = Math.max(1, Math.round(4 * (1 - fraction * fraction)));
    paint.fillStyle = fraction < .4 ? "#ff9d28" : "#e65325";
    paint.fillRect(16 - half, 32 + row, half * 2, 1);
    const core = Math.max(1, half - 2);
    paint.fillStyle = fraction < .45 ? "#fff3a6" : "#ffc34d";
    paint.fillRect(16 - core, 32 + row, core * 2, 1);
  }
  // 작은 고온 입자가 기체의 세로축을 따라 뒤로 빠져나갑니다.
  for (let i = 0; i < 3; i++) {
    const travel = (phase + i * 4) % 12;
    const x = 14 + i * 2;
    paint.fillStyle = travel < 6 ? "#ffe88a" : "#ff9d28";
    paint.fillRect(x, 34 + travel, 1, 2);
  }
  paint.drawImage(player, 0, 0, sw, bodyHeight, 0, 0, 32, 33);
  paint.restore();
  if (appearance.hitStrength > 0) {
    paint.globalAlpha = appearance.opacity * .65 * appearance.hitStrength;
    paint.filter = "sepia(1) saturate(5) hue-rotate(315deg)";
    paint.drawImage(player, 0, 0, sw, bodyHeight, -width / 2, -height / 2, width, height * 33 / 40);
  }
  paint.restore();
  ctx.drawImage(layer, -cx, -cy);
}
