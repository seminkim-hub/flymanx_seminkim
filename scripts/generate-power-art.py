"""공격력 증폭 아이템 도트 그림을 생성합니다."""
from pixel_canvas import Pixels

p = Pixels(24, 24)
p.rect(3, 3, 18, 18, "#263044")
p.rect(4, 4, 16, 16, "#704094")
p.rect(5, 5, 14, 2, "#c8a1fa")
p.rect(5, 18, 14, 1, "#47266e")
bolt = [(13, 6), (8, 13), (11, 13), (10, 18), (17, 10), (13, 10)]
p.poly(bolt, "#ffe66b")
p.line(12, 8, 10, 11, "#fff6bc")
p.save("power")
