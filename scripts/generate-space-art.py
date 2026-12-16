"""우주 자유 모드의 반복 가능한 도트 배경을 생성합니다."""
import math
import random
from pixel_canvas import Pixels

r = random.Random(481)
p = Pixels(270, 480, True)
for y in range(480):
    for x in range(270):
        wave = (math.sin(x * math.tau / 270 * 2 + math.sin(y * math.tau / 480)) + 1) / 2
        noise = r.randrange(5)
        p.dot(x, y, (int(10 + wave * 12 + noise), int(12 + wave * 8 + noise), int(31 + wave * 24 + noise), 255))

# 별의 밝기와 크기를 다양하게 배치합니다.
for _ in range(750):
    x, y = r.randrange(270), r.randrange(480)
    p.dot(x, y, r.choice(["#777ca6", "#b8c8ed", "#f6e9b7", "#6377a8"]))
for _ in range(28):
    x, y = r.randrange(270), r.randrange(480)
    p.line(x-2, y, x+2, y, "#939fcf")
    p.line(x, y-2, x, y+2, "#d7e7ff")

# 나선 은하의 팔
for cx, cy in [(45, 118), (220, 355)]:
    for _ in range(600):
        t = r.random() * math.tau * 1.6
        radius = t * 2.7 + r.gauss(0, 2)
        x = cx + math.cos(t) * radius * 1.5
        y = cy + math.sin(t) * radius * .65
        p.dot(round(x), round(y), r.choice(["#594e91", "#7669b5", "#a798db", "#b4a4e8"]))
    p.ellipse(cx, cy, 3, 2, "#e9c9f2")

def planet(x, y, radius, dark, mid, light):
    p.ellipse(x, y, radius, radius, dark)
    p.ellipse(x-2, y-2, radius-3, radius-3, mid)
    for dy in range(-radius+3, radius-2):
        span = int((max(0, (radius-3)**2 - dy**2)) ** .5)
        if span and dy % 5 in (0, 1):
            p.rect(x-2-span, y-2+dy, span * 2, 1, light)
    p.ellipse(x-radius//3, y-radius//2, 2, 1, light)

planet(195, 75, 20, "#643958", "#b35c78", "#df8d93")
planet(65, 273, 15, "#24466b", "#287e9f", "#52adbb")
planet(155, 435, 12, "#665034", "#aa7744", "#dfaa65")
# 고리 행성
for i in range(150):
    t = i * math.tau / 150
    dx = math.cos(t) * 27
    dy = math.sin(t) * 5 + dx * .24
    if dy > 1 or abs(dx) > 18:
        p.dot(195+round(dx), 75+round(dy), "#e4ad8c")
p.save("space")
