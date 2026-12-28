import test from "node:test";
import assert from "node:assert/strict";
import { bossDisplacement, bossSourcePoint } from "../components/game/boss-animation.ts";

test("모든 보스 모션의 관절 변형은 접히지 않고 원본 좌표로 복원된다", () => {
  const epsilon = .01;
  for (let stage = 1; stage <= 6; stage++) {
    for (const wave of [-1, -.75, -.5, .5, .75, 1]) {
      for (let y = 0; y < 100; y += 2) for (let x = 0; x < 160; x += 2) {
        const [dx, dy] = bossDisplacement(stage, x, y, wave);
        const [xx, xy] = bossDisplacement(stage, x + epsilon, y, wave);
        const [yx, yy] = bossDisplacement(stage, x, y + epsilon, wave);
        const determinant = (1 + (xx - dx) / epsilon) * (1 + (yy - dy) / epsilon)
          - (yx - dx) / epsilon * (xy - dy) / epsilon;
        assert.ok(determinant > .15, `변형 경계 접힘: ${stage}, ${x}, ${y}, ${wave}`);
        const tx = x + dx, ty = y + dy;
        const [sx, sy] = bossSourcePoint(stage, tx, ty, wave);
        const [rx, ry] = bossDisplacement(stage, sx, sy, wave);
        assert.ok(Math.hypot(sx + rx - tx, sy + ry - ty) < .03,
          `원본 좌표 복원 실패: ${stage}, ${x}, ${y}, ${wave}`);
      }
    }
  }
});

test("중립 프레임은 원화를 그대로 사용한다", () => {
  for (let stage = 1; stage <= 6; stage++) {
    assert.deepEqual(bossSourcePoint(stage, 31, 47, 0), [31, 47]);
  }
});
