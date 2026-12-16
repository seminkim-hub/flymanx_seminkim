"""디어몬 사슴벌레 도트 스프라이트를 생성합니다."""
from pixel_canvas import Pixels

p = Pixels(48, 48)
ink, shell, light, gold = "#231c32", "#71416e", "#bd6297", "#ffd276"
# 좌우 다리와 관절
for side in (-1, 1):
    def sx(x):
        return 24 + side * x
    for y, reach in [(19, 19), (27, 21), (34, 17)]:
        p.line(sx(6), y, sx(reach - 4), y - 3, ink, 3)
        p.line(sx(reach - 4), y - 3, sx(reach), y + 4, ink, 3)
        p.line(sx(8), y, sx(reach - 4), y - 3, light)
    # 사슴벌레의 큰 톱니 턱
    p.poly([(sx(4), 15), (sx(13), 12), (sx(17), 5), (sx(15), 1),
            (sx(12), 7), (sx(9), 8), (sx(8), 5), (sx(5), 12)], ink)
    p.line(sx(8), 12, sx(14), 6, gold, 2)
    p.line(sx(11), 9, sx(8), 8, light, 2)
p.ellipse(24, 29, 11, 16, ink)
p.ellipse(24, 29, 9, 14, shell)
p.poly([(23, 16), (16, 21), (16, 34), (21, 40), (23, 39)], light)
p.poly([(25, 16), (32, 21), (32, 34), (27, 40), (25, 39)], "#974b80")
p.line(24, 19, 24, 42, ink, 2)
p.line(18, 23, 18, 31, "#e698bd", 2)
p.ellipse(24, 15, 9, 7, ink)
p.ellipse(24, 15, 7, 5, shell)
p.rect(17, 13, 4, 3, gold); p.rect(27, 13, 4, 3, gold)
p.rect(21, 20, 6, 2, "#f78ca4")
p.save("deermon")
