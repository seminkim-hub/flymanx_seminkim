"""플라이맨 X 픽셀 그래픽 생성기. 외부 패키지 없이 PNG를 생성합니다."""
import math
import random
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "public/game/pixel"
OUT.mkdir(parents=True, exist_ok=True)
R = random.Random(219)


def color(value):
    if isinstance(value, tuple):
        return value
    value = value.lstrip("#")
    return tuple(int(value[i:i+2], 16) for i in (0, 2, 4)) + (255,)


class Pixels:
    def __init__(self, w, h, wrap=False):
        self.w, self.h, self.wrap = w, h, wrap
        self.data = bytearray(w * h * 4)

    def dot(self, x, y, c):
        x, y = int(x), int(y)
        if self.wrap:
            x, y = x % self.w, y % self.h
        if 0 <= x < self.w and 0 <= y < self.h:
            i = (y * self.w + x) * 4
            self.data[i:i+4] = bytes(color(c))

    def rect(self, x, y, w, h, c):
        for yy in range(int(y), int(y+h)):
            for xx in range(int(x), int(x+w)):
                self.dot(xx, yy, c)

    def line(self, x, y, x2, y2, c, width=1):
        n = max(abs(int(x2-x)), abs(int(y2-y)), 1)
        for i in range(n+1):
            xx, yy = round(x+(x2-x)*i/n), round(y+(y2-y)*i/n)
            self.rect(xx-width//2, yy-width//2, width, width, c)

    def poly(self, points, c):
        ymin, ymax = min(p[1] for p in points), max(p[1] for p in points)
        for y in range(int(ymin), int(ymax)+1):
            hits = []
            for (x1, y1), (x2, y2) in zip(points, points[1:]+points[:1]):
                if min(y1,y2) <= y < max(y1,y2):
                    hits.append(x1+(y-y1)*(x2-x1)/(y2-y1))
            hits.sort()
            for i in range(0, len(hits)-1, 2):
                for x in range(math.ceil(hits[i]), math.floor(hits[i+1])+1):
                    self.dot(x, y, c)
        for a, b in zip(points, points[1:]+points[:1]):
            self.line(*a, *b, c)

    def ellipse(self, x, y, rx, ry, c):
        for yy in range(-ry, ry+1):
            dx = int(rx * math.sqrt(max(0, 1-(yy/max(1,ry))**2)))
            self.rect(x-dx, y+yy, dx*2+1, 1, c)

    def save(self, name):
        def chunk(tag, data):
            return struct.pack(">I", len(data))+tag+data+struct.pack(">I", zlib.crc32(tag+data)&0xffffffff)
        raw = b"".join(b"\x00"+self.data[y*self.w*4:(y+1)*self.w*4] for y in range(self.h))
        png = b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR", struct.pack(">IIBBBBB", self.w,self.h,8,6,0,0,0))
        png += chunk(b"IDAT", zlib.compress(raw, 9))+chunk(b"IEND", b"")
        (OUT / (name+".png")).write_bytes(png)


# 위에서 내려다본 숲과 강, 석조 유적. 상하 경계가 이어지도록 그립니다.
bg = Pixels(270, 480, True)
bg.rect(0, 0, 270, 480, "#203b24")
for _ in range(19500):
    x,y = R.randrange(270), R.randrange(480)
    bg.dot(x,y,R.choice(["#233e25","#254329","#29472a","#1c3522","#2c4729"]))

def river(y):
    t=2*math.pi*y/480
    return 49+15*math.sin(t)+7*math.sin(2*t+0.5)

def path(y):
    t=2*math.pi*y/480
    return 210+14*math.sin(t+1.2)+6*math.sin(3*t)

for y in range(480):
    r,p = int(river(y)), int(path(y))
    for x in range(270):
        d = abs(x-r)
        if d < 21+int(2*math.sin(y*.25)):
            bg.dot(x,y,R.choice(["#21494a","#234c4d","#254f4f","#204647"]))
        elif d < 26+int(2*math.sin(y*.2)):
            bg.dot(x,y,R.choice(["#46533a","#3d5036","#48553a","#34462c"]))
        if abs(x-p) < 13+int(3*math.sin(y*.16)):
            bg.dot(x,y,R.choice(["#514e32","#555236","#595438","#484930","#60583a"]))
for _ in range(950):
    y=R.randrange(480)
    x=int(river(y)+R.uniform(-17,17))
    bg.line(x,y,x+R.randrange(1,5),y,R.choice(["#31595a","#38605b","#1c4144"]))
for _ in range(900):
    x,y=R.randrange(270),R.randrange(480)
    if abs(x-river(y))<28: continue
    if abs(x-path(y))<17:
        bg.rect(x,y,R.choice([1,2,3]),1,R.choice(["#68603f","#403f2b","#726447"]))
    else:
        c=R.choice(["#355333","#3a5731","#172f20","#47613a"])
        bg.line(x,y,x+1,y-2,c)
        bg.dot(x-1,y-1,c)

def tree(cx,cy,rad):
    bg.ellipse(cx+3,cy+5,rad+2,max(3,int(rad*.8)),"#142c1e")
    bg.rect(cx-2,cy+2,4,7,"#443e29")
    palette=R.choice([
        ["#183321","#25482b","#315735","#3e633b","#527344"],
        ["#173522","#23472a","#2d5330","#385f35","#496d3c"],
        ["#1b3522","#29482a","#365431","#416039","#527143"],
    ])
    for k,(ox,oy,scale) in enumerate([(0,1,1),(-.28,-.22,.78),(.36,-.16,.64),(-.03,-.47,.53)]):
        rr=max(3,int(rad*scale))
        xx,yy=cx+int(ox*rad),cy+int(oy*rad)
        pts=[]
        for i in range(12):
            a=2*math.pi*i/12
            s=R.uniform(.82,1.12)
            pts.append((xx+int(math.cos(a)*rr*s),yy+int(math.sin(a)*rr*.76*s)))
        bg.poly(pts,palette[min(1+k,3)])
        for _ in range(rr*3):
            dx,dy=R.randrange(-rr,rr+1),R.randrange(-max(1,int(rr*.65)),max(2,int(rr*.65))+1)
            if (dx/rr)**2+(dy/max(1,rr*.72))**2 < .75:
                bg.rect(xx+dx,yy+dy,R.choice([1,2,3]),R.choice([1,1,2]),R.choice(palette[1:]))
        bg.line(xx-rr//2,yy-rr//3,xx-rr//4,yy-rr//3-1,palette[4],2)

trees=[]
for _ in range(390):
    x,y=R.randrange(270),R.randrange(480)
    rad=R.randrange(5,15)
    if abs(x-river(y)) < 28+rad*.45 or abs(x-path(y)) < 19+rad*.6:
        continue
    trees.append((x,y,rad))
for x,y,r in sorted(trees,key=lambda t:t[1]):
    tree(x,y,r)
# 강가 바위와 돌담 유적
for _ in range(125):
    y=R.randrange(480)
    x=int(river(y)+R.choice([-1,1])*R.uniform(22,29))
    bg.ellipse(x+1,y+2,3,2,"#233a2b")
    bg.poly([(x-3,y),(x-1,y-3),(x+2,y-3),(x+4,y),(x+1,y+2),(x-3,y+1)],"#59624b")
    bg.line(x-1,y-2,x+1,y-2,"#747858")
def ruins(x,y):
    bg.rect(x+3,y+5,26,15,"#1c3225")
    for row in range(3):
        for col in range(4):
            if R.random()<.15: continue
            xx=x+col*6+(row%2)*2
            yy=y+row*5
            bg.rect(xx,yy,6,5,"#30392d")
            bg.rect(xx+1,yy+1,4,3,R.choice(["#68674b","#595b43","#777456"]))
            bg.rect(xx+1,yy+1,4,1,"#81805c")
    for _ in range(18):
        bg.rect(x+R.randrange(25),y+R.randrange(16),2,1,R.choice(["#3b5430","#47613b"]))
for x,y in [(84,26),(232,68),(91,133),(151,185),(5,246),(233,300),(83,365),(155,425)]:
    ruins(x,y)

# 숲의 침엽수, 고사리, 버섯, 연잎과 쓰러진 나무
def pine(c,x,y,s):
    c.ellipse(x+2,y+4,8*s,4*s,"#162d20")
    c.rect(x-s,y-2*s,3*s,8*s,"#59462e")
    for dy,r in [(0,9),(-6,7),(-12,5)]:
        c.poly([(x,y+(dy-9)*s),(x-r*s,y+(dy+3)*s),(x,y+(dy+1)*s),(x+r*s,y+(dy+3)*s)],"#1a4131")
        c.poly([(x,y+(dy-8)*s),(x-r*s+2,y+dy*s),(x,y+(dy-2)*s),(x+2*s,y+(dy-4)*s)],"#39734a")
        c.line(x-r*s+2,y+dy*s,x-1,y+(dy-3)*s,"#548552",s)
forest_rng=random.Random(113)
for _ in range(75):
    x,y=forest_rng.randrange(270),forest_rng.randrange(480)
    if abs(x-river(y))>31 and abs(x-path(y))>20:
        pine(bg,x,y,forest_rng.choice([1,1,2]))
for _ in range(110):
    x,y=forest_rng.randrange(270),forest_rng.randrange(480)
    if abs(x-river(y))<26: continue
    if forest_rng.random()<.5:
        bg.rect(x,y,2,5,"#b9a879")
        bg.poly([(x-4,y),(x-2,y-4),(x+2,y-4),(x+5,y),(x+3,y+1),(x-4,y+1)],"#a1533c")
        bg.dot(x-1,y-2,"#e3b27a"); bg.dot(x+2,y-1,"#e3b27a")
    else:
        for dx in [-4,-2,2,4]:
            bg.line(x,y+2,x+dx,y-3-abs(dx)//2,"#60864a")
for _ in range(45):
    y=forest_rng.randrange(480); x=int(river(y)+forest_rng.uniform(-16,16))
    bg.ellipse(x,y,4,2,"#345d3b"); bg.line(x,y,x+3,y-1,"#55824c")
    if forest_rng.random()<.28:
        bg.rect(x,y-3,2,2,"#d69cb0")
for _ in range(12):
    x,y=forest_rng.randrange(270),forest_rng.randrange(480)
    if abs(x-river(y))<30: continue
    bg.line(x,y+2,x+12,y+7,"#213629",5)
    bg.line(x,y,x+12,y+5,"#5c4930",4)
    bg.ellipse(x,y,2,3,"#96794e")
bg.save("jungle")

INK="#101d25"
DARK="#263747"
MID="#536879"
LIGHT="#a7b8bd"
WHITE="#ecedcc"
GOLD="#ffcc49"
RED="#ed5340"
CYAN="#53d7e4"

# 플레이어 전투기
p=Pixels(32,40)
p.poly([(13,29),(13,34),(16,39),(19,34),(19,29)],"#b74327")
p.poly([(14,29),(15,35),(16,37),(18,33),(18,29)],"#ff9b38")
p.rect(16,30,2,5,"#fff09b")
p.poly([(14,7),(16,0),(19,7),(20,14),(30,20),(31,29),(23,27),(21,32),(11,32),(9,27),(0,29),(1,20),(11,14)],INK)
p.poly([(12,15),(3,20),(2,27),(10,24),(13,19)],MID)
p.poly([(20,15),(29,20),(30,27),(22,24),(19,19)],MID)
p.poly([(11,16),(4,20),(3,24),(11,21)],WHITE)
p.poly([(21,16),(28,20),(29,24),(21,21)],LIGHT)
p.rect(3,23,3,4,RED); p.rect(26,23,3,4,RED)
p.rect(5,20,2,3,GOLD); p.rect(25,20,2,3,GOLD)
p.poly([(16,2),(19,9),(20,22),(19,30),(13,30),(12,22),(13,9)],LIGHT)
p.poly([(16,2),(16,29),(13,28),(13,11)],WHITE)
p.poly([(16,4),(19,10),(19,13),(16,11)],RED)
p.poly([(15,11),(18,11),(19,18),(17,21),(14,18)],INK)
p.poly([(15,12),(17,12),(18,17),(16,19),(15,17)],CYAN)
p.rect(15,13,1,4,"#b8fff0")
p.rect(15,22,3,6,RED); p.rect(15,22,1,4,GOLD)
p.rect(10,25,3,6,DARK); p.rect(19,25,3,6,DARK)
p.rect(10,26,2,3,RED); p.rect(20,26,2,3,RED)
p.rect(14,29,5,2,INK)
p.save("player")

# 적 기체는 머리가 화면 아래쪽을 향합니다.
def insect(kind):
    p=Pixels(32,32)
    if kind == "butterfly":
        for side in [-1,1]:
            def mirror(pts):
                return [(16+side*(x-16),y) for x,y in pts]
            p.poly(mirror([(15,13),(10,5),(4,2),(1,6),(2,15),(9,20),(3,22),(4,28),(10,29),(15,23)]),INK)
            p.poly(mirror([(14,14),(9,7),(4,5),(3,8),(4,14),(10,18)]),"#8262b6")
            p.poly(mirror([(13,13),(8,8),(5,7),(6,12),(11,16)]),"#c2a0f0")
            p.poly(mirror([(13,20),(7,22),(5,26),(9,27),(13,24)]),"#a285d8")
            p.line(*mirror([(6,10),(11,15)])[0],*mirror([(6,10),(11,15)])[1],GOLD)
        p.ellipse(16,18,3,9,DARK); p.rect(15,13,2,11,GOLD)
        p.ellipse(16,25,3,3,RED)
    elif kind in ("spider", "mini-spider"):
        for side in [-1,1]:
            for y in [7,12,18,23]:
                x=16+side*12
                p.line(16+side*3,y+1,x,y-4,INK,3)
                p.line(x,y-4,x+side*2,y+3,INK,3)
                p.line(16+side*4,y,x,y-4,"#9d5268")
                p.line(x,y-4,x+side*2,y+3,"#d57d87")
        p.ellipse(16,12,7,9,INK)
        p.ellipse(16,11,5,7,"#904b66")
        p.rect(14,6,3,3,"#eb8790")
        p.poly([(13,12),(16,15),(19,12),(17,17),(15,17)],GOLD)
        p.ellipse(16,22,5,5,INK); p.ellipse(16,21,4,4,"#b35c65")
        p.rect(13,22,2,2,GOLD); p.rect(18,22,2,2,GOLD)
    elif kind == "beetle":
        for side in [-1,1]:
            for y in [10,17,23]:
                p.line(16+side*5,y,16+side*12,y-3,INK,3)
                p.line(16+side*12,y-3,16+side*14,y+2,"#6b7960",2)
        p.ellipse(16,15,10,13,INK)
        p.ellipse(16,13,8,10,"#265e50")
        p.poly([(16,3),(10,7),(9,17),(14,21),(16,17)],"#53a078")
        p.poly([(17,4),(23,8),(24,17),(19,21),(17,17)],"#37795d")
        p.line(12,7,11,15,"#a2ce8b",2); p.line(17,5,17,20,INK)
        p.ellipse(16,24,6,5,DARK); p.rect(12,24,3,2,GOLD); p.rect(18,24,3,2,GOLD)
    elif kind in ["fly","mosquito"]:
        for side in [-1,1]:
            x=16+side*10
            p.poly([(16+side*2,15),(x,4),(x+side*3,5),(x+side*2,13),(16+side*4,19)],INK)
            p.poly([(16+side*4,15),(x,6),(x+side,7),(x,12),(16+side*5,17)],"#79aeb6")
            p.line(16+side*4,15,x,8,"#c4dfcf")
            p.line(16+side*3,18,16+side*11,23,INK,2)
            p.line(16+side*11,23,16+side*13,27,MID)
        p.ellipse(16,15,4 if kind=="mosquito" else 6,9,INK)
        p.ellipse(16,15,3 if kind=="mosquito" else 4,7,"#4f8690" if kind=="fly" else "#be7658")
        p.ellipse(16,23,5,4,DARK)
        p.rect(12,22,3,3,RED); p.rect(18,22,3,3,RED)
        if kind=="mosquito": p.line(16,25,16,31,GOLD,2)
        else: p.rect(14,9,3,4,LIGHT)
    else:
        for side in [-1,1]:
            p.poly([(16+side*3,16),(16+side*12,5),(16+side*14,8),(16+side*10,17),(16+side*4,20)],INK)
            p.poly([(16+side*4,16),(16+side*11,8),(16+side*12,9),(16+side*8,16)],"#a5c4ac")
        p.ellipse(16,15,5,10,INK); p.ellipse(16,15,3,8,GOLD)
        p.rect(12,12,9,3,"#6d4527"); p.rect(12,18,9,3,"#6d4527")
        p.ellipse(16,24,5,4,DARK); p.rect(12,23,3,3,RED); p.rect(18,23,3,3,RED)
        p.line(13,26,10,29,GOLD); p.line(19,26,22,29,GOLD)
    if kind == "mini-spider":
        palette = {
            "#9d5268": "#528bb8", "#d57d87": "#a8dfff",
            "#904b66": "#518ebf", "#eb8790": "#c6ecff",
            "#b35c65": "#74b9e8", GOLD: "#d0f2ff",
        }
        replacements = {bytes(color(a)): bytes(color(b)) for a, b in palette.items()}
        for i in range(0, len(p.data), 4):
            original = bytes(p.data[i:i+4])
            if original in replacements:
                p.data[i:i+4] = replacements[original]
    p.save(kind)
for name in ["bee","butterfly","beetle","fly","mosquito","spider","mini-spider"]:
    insect(name)

# 탄환, 미사일과 아이템
p=Pixels(8,16)
p.poly([(3,0),(5,3),(5,10),(3,15),(2,10),(2,3)],"#ff8b22")
p.rect(3,2,2,8,"#ffe25a"); p.rect(3,3,1,5,"#fff6b9"); p.save("bullet-shot")
p=Pixels(8,12)
p.poly([(3,11),(0,4),(3,0),(6,4)],"#e55239")
p.poly([(3,8),(2,4),(3,2),(5,4)],"#ffe078"); p.save("sting")
p=Pixels(10,10)
p.ellipse(5,5,4,4,"#1b7288"); p.ellipse(4,4,3,3,CYAN); p.rect(3,2,2,2,WHITE); p.save("radial")
p=Pixels(8,16)
p.poly([(3,0),(5,4),(5,11),(3,15),(1,11),(1,4)],"#145b39")
p.poly([(3,2),(4,5),(4,10),(3,13),(2,10),(2,5)],"#8cff68")
p.rect(2,4,1,3,"#d3ff8a"); p.save("poison")
for kind,accent in [("tracking",CYAN),("splash","#b592ee")]:
    p=Pixels(12,20)
    p.poly([(4,13),(2,19),(6,17),(9,19),(8,12)],"#ff8134")
    p.poly([(6,0),(9,5),(9,13),(11,16),(7,15),(3,16),(3,13),(3,5)],INK)
    p.poly([(6,2),(8,6),(8,13),(4,13),(4,6)],LIGHT)
    p.rect(5,5,2,8,accent); p.rect(5,3,1,3,WHITE)
    p.save(kind)

FONT={
 "T":["11111","11111","00100","00100","00100","00100","00100"],
 "S":["01111","10000","10000","01110","00001","00001","11110"],
 "H":["1100011","1100011","1100011","0111110","1100011","1100011","1100011"],
 "+":["00100","00100","11111","00100","00100"],
}
def letter(p,ch,x,y,c,scale=2):
    for yy,row in enumerate(FONT[ch]):
        for xx,v in enumerate(row):
            if v=="1": p.rect(x+xx*scale,y+yy*scale,scale,scale,c)
def box(p,accent):
    p.rect(2,1,20,22,INK); p.rect(1,3,22,18,INK)
    p.rect(3,3,18,18,"#385061"); p.rect(4,4,16,2,"#71919b")
    p.rect(5,7,14,11,"#1e3545"); p.rect(3,19,18,2,accent)
    for x,y in [(2,3),(19,3),(2,18),(19,18)]: p.rect(x,y,3,3,accent)
for ch in ["T","H","S"]:
    p=Pixels(24,24); box(p,"#a784ec")
    if ch == "T":
        p.rect(6, 6, 12, 4, "#e9d7ff")
        p.rect(10, 10, 4, 9, "#e9d7ff")
    elif ch == "H":
        letter(p,ch,6,6,"#70449c",2)
        letter(p,ch,5,5,"#e9d7ff",2)
    else:
        letter(p,ch,7,6,"#e9d7ff",2)
    p.save("box-"+ch)
p=Pixels(24,24); box(p,"#64d0bc")
p.poly([(7,6),(9,8),(9,16),(6,18),(5,15),(5,9)],GOLD)
p.rect(6,8,2,6,WHITE); letter(p,"+",13,8,"#a9f7e5",1); p.save("box-bullet")
p=Pixels(24,24); box(p,CYAN)
p.poly([(12,6),(18,8),(17,14),(12,18),(7,14),(6,8)],"#2699b5")
p.poly([(12,8),(16,9),(15,13),(12,15),(9,13),(8,9)],CYAN)
p.rect(10,9,2,4,WHITE); p.save("shield")
p=Pixels(24,24)
p.poly([(6,12),(5,23),(10,20),(13,23),(15,12)],RED)
p.ellipse(12,10,9,9,INK); p.ellipse(12,10,7,7,"#b57524")
p.ellipse(11,9,6,6,GOLD); p.ellipse(11,9,4,4,"#e49b27")
p.rect(9,5,3,2,WHITE); p.save("medal")
p=Pixels(24,24)
p.poly([(12,21),(2,12),(2,7),(6,3),(10,3),(12,6),(15,3),(19,3),(22,7),(22,12)],INK)
p.poly([(12,18),(4,11),(4,7),(7,5),(10,5),(12,8),(16,5),(19,5),(20,8),(20,11)],RED)
p.rect(6,7,4,2,"#ff9e84"); p.save("heart")
p=Pixels(24,24)
p.poly([(9,3),(15,3),(16,6),(19,8),(20,17),(17,21),(7,21),(4,17),(5,8),(8,6)],INK)
p.poly([(9,5),(14,5),(15,8),(18,9),(18,16),(15,19),(8,19),(6,16),(7,9),(9,8)],"#bd6530")
p.rect(10,2,5,3,"#e17b32")
p.rect(8,9,8,4,"#f4a340")
p.rect(9,10,3,2,"#ffe39a")
p.rect(8,16,8,2,"#65402b")
p.save("bomb")

# 헬파이어 전용 빨강·노랑 팔레트
from hellfire_art import save_hellfire
save_hellfire()
p=Pixels(32,40)
p.ellipse(16,19,14,18,"#247fa1"); p.ellipse(16,19,13,17,CYAN)
p.ellipse(16,19,12,16,(0,0,0,0))
p.line(6,13,9,7,"#a3f7f1",2); p.line(23,32,26,27,"#9bf1ed",2); p.save("shield-ring")

# 제목용 픽셀 글자
FONT_TITLE={
 "F":["11111","11000","11000","11110","11000","11000","11000"],
 "L":["11000","11000","11000","11000","11000","11000","11111"],
 "Y":["11011","11011","01010","00100","00100","00100","00100"],
 "M":["11011","11111","11111","10101","10001","10001","10001"],
 "A":["01110","11011","11011","11111","11011","11011","11011"],
 "N":["11001","11101","11101","11011","11011","11011","11001"],
 "X":["11011","11011","01010","00100","01010","11011","11011"],
}
p=Pixels(49,11)
for index,ch in enumerate("FLYMAN X"):
    if ch==" ": continue
    xx=index*6
    for yy,row in enumerate(FONT_TITLE[ch]):
        for dx,v in enumerate(row):
            if v=="1":
                p.rect(xx+dx+1,yy+3,1,2,"#142725")
                p.dot(xx+dx,yy+1, "#ffba49" if ch=="X" else "#eee8bb")
                if yy==0: p.dot(xx+dx,yy+1,"#fff4ce")
                if yy>=5: p.dot(xx+dx,yy+1,"#e99a42" if ch=="X" else "#9cae99")
p.save("title")

# 스테이지 배경은 화면을 반복할 수 있도록 가장자리 픽셀을 연결합니다.
def terrain_base(palette, seed):
    rng = random.Random(seed)
    canvas = Pixels(270, 480, wrap=True)
    for y in range(480):
        for x in range(270):
            canvas.dot(x, y, rng.choice(palette))
    return canvas, rng

def jagged(canvas, rng, x, y, rx, ry, shade):
    pts = []
    for i in range(12):
        a = i * math.tau / 12
        k = rng.uniform(.85, 1.1)
        pts.append((x + math.cos(a)*rx*k, y + math.sin(a)*ry*k))
    canvas.poly(pts, shade)

# 2단계: 모래 언덕과 눈이 달린 선인장 몬스터
scene, rng = terrain_base(["#b98242","#c28a48","#c9914c","#c48d47","#d09851"], 20)
for y in range(0, 480, 34):
    for x in range(270):
        yy = y + int(9*math.sin(x*math.tau/135 + y*.09))
        scene.line(x, yy, x+1, yy, "#a97138", 2)
        scene.dot(x, yy-2, "#e0aa61")
for _ in range(1400):
    x,y = rng.randrange(270),rng.randrange(480)
    scene.rect(x,y,rng.choice([1,2,3]),1,rng.choice(["#e1ac65","#aa773c","#d8a05a"]))
def cactus(c, x, y, s):
    c.ellipse(x+2,y+6,9*s,5*s,"#916338")
    for side in [-1,1]:
        c.line(x+side*3*s,y,x+side*10*s,y-4*s,"#315e3e",4*s)
        c.line(x+side*10*s,y-4*s,x+side*10*s,y-12*s,"#4b8650",4*s)
    c.ellipse(x,y-7*s,6*s,15*s,"#315e3e")
    c.ellipse(x-1*s,y-9*s,4*s,12*s,"#5d9954")
    c.line(x-2*s,y-18*s,x-2*s,y-3*s,"#8fba62",s)
    c.rect(x-4*s,y-7*s,3*s,3*s,"#f1d17a")
    c.rect(x+1*s,y-7*s,3*s,3*s,"#f1d17a")
    c.rect(x-3*s,y-6*s,s,2*s,"#263e32")
    c.rect(x+2*s,y-6*s,s,2*s,"#263e32")
    c.rect(x-2*s,y-1*s,4*s,s,"#294834")
    c.rect(x-2*s,y-23*s,4*s,3*s,"#e0784d")
def barrel_cactus(c,x,y,s):
    c.ellipse(x+2,y+3,9*s,5*s,"#916338")
    c.ellipse(x,y-3*s,8*s,9*s,"#365e40")
    c.ellipse(x-1,y-5*s,6*s,7*s,"#69994d")
    for dx in [-4,0,4]:
        c.line(x+dx*s,y-9*s,x+dx*s,y+2*s,"#a2ba61",s)
    c.rect(x-4*s,y-5*s,3*s,2*s,"#e8d586")
    c.rect(x+s,y-5*s,3*s,2*s,"#e8d586")
    c.rect(x-2*s,y,4*s,s,"#294834")
    c.rect(x-s,y-13*s,3*s,3*s,"#e98457")

def paddle_cactus(c,x,y,s):
    c.ellipse(x+2,y+5,11*s,4*s,"#916338")
    for dx,dy in [(0,0),(-7,-5),(7,-8),(-8,-14),(2,-17)]:
        c.ellipse(x+dx*s,y+dy*s,4*s,7*s,"#356744")
        c.ellipse(x+(dx-1)*s,y+(dy-1)*s,3*s,5*s,"#75a65a")
        c.dot(x+(dx-2)*s,y+(dy-3)*s,"#c4cc79")
    c.rect(x-3*s,y-2*s,2*s,2*s,"#f1d17a")
    c.rect(x+s,y-2*s,2*s,2*s,"#f1d17a")
    c.rect(x-s,y+s,2*s,s,"#294834")
    c.rect(x,y-24*s,4*s,3*s,"#e66d65")

for _ in range(28):
    rng.choice([cactus,barrel_cactus,paddle_cactus])(scene,rng.randrange(270),rng.randrange(480),rng.choice([1,1,2]))
for _ in range(35):
    x,y=rng.randrange(270),rng.randrange(480)
    if rng.random()<.5:
        # 층층이 쌓인 사암 바위
        scene.poly([(x-9,y+3),(x-6,y-6),(x+3,y-10),(x+9,y-2),(x+11,y+4)],"#a97139")
        scene.line(x-6,y-4,x+5,y-5,"#e0a75d",2)
        scene.line(x-8,y,x+8,y-1,"#c58a45",2)
    else:
        # 모래 위의 작은 마른 풀
        for dx in [-4,-2,2,4]:
            scene.line(x,y+2,x+dx,y-4-abs(dx)//2,"#866c39")
        scene.dot(x,y-2,"#e4bd71")
scene.save("desert")

# 3단계: 바다, 모래 해변, 해양 생물과 여행객
scene, rng = terrain_base(["#16647b","#196a81","#1b7087","#206c82","#24758a"], 30)
for y in range(480):
    shore = 190 + int(11*math.sin(y*math.tau/240) + 4*math.sin(y*math.tau/120))
    for x in range(270):
        if x > shore:
            scene.dot(x,y,rng.choice(["#d6a65f","#dbad66","#e3b96e"]))
        elif x > shore-7:
            scene.dot(x,y,rng.choice(["#80c6c6","#b2dfd3","#59aeb8"]))
        elif x > shore-15:
            scene.dot(x,y,rng.choice(["#328fa1","#3998aa","#429faf"]))
for _ in range(1100):
    x,y=rng.randrange(185),rng.randrange(480)
    scene.line(x,y,x+rng.randrange(2,7),y,rng.choice(["#36879b","#4293a4","#175b73"]))
def fish(c,x,y,s,body,variant=0):
    c.poly([(x-5*s,y),(x-10*s,y-4*s),(x-10*s,y+4*s)],body)
    if variant == 1:
        c.poly([(x-5*s,y),(x-2*s,y-7*s),(x+5*s,y-2*s),(x+1*s,y+5*s)],body)
    c.ellipse(x,y,7*s,(3 if variant==2 else 4)*s,body)
    if variant == 2:
        c.line(x-2*s,y-2*s,x-2*s,y+2*s,"#e3ce91",2*s)
        c.line(x+2*s,y-2*s,x+2*s,y+2*s,"#e3ce91",s)
    c.rect(x+4*s,y-s,s,s,"#193b50")
for _ in range(38):
    fish(scene,rng.randrange(180),rng.randrange(480),rng.choice([1,1,2]),
         rng.choice(["#e9a84c","#79c9c4","#df8166","#a896d5","#e9cb77"]),rng.randrange(3))
for x,y in [(45,70),(118,210),(54,365)]:
    scene.poly([(x-16,y),(x-25,y-7),(x-24,y),(x-25,y+7)],"#327b99")
    scene.ellipse(x,y,19,9,"#254e72")
    scene.ellipse(x-2,y-2,16,7,"#4384a4")
    scene.line(x-7,y-7,x-8,y-13,"#8ac5cf",2)
    scene.rect(x+12,y-2,2,2,"#15364b")
    scene.line(x-8,y-14,x-12,y-17,"#9ed1d4")
    scene.line(x-8,y-14,x-4,y-18,"#9ed1d4")
for x,y in [(135,115),(72,275),(150,410)]:
    scene.poly([(x-13,y),(x-22,y-6),(x-20,y+6),(x-10,y+2)],"#365d72")
    scene.ellipse(x,y,15,5,"#547d8c")
    scene.poly([(x-4,y-2),(x,y-11),(x+5,y-2)],"#426b7d")
    scene.rect(x+10,y-1,2,2,"#233b4b")
for x,y in [(90,35),(158,165),(30,250),(112,330),(22,430)]:
    # 바다거북의 등딱지와 지느러미
    scene.line(x-2,y,x-9,y-7,"#6aa69a",3)
    scene.line(x-2,y,x-9,y+7,"#6aa69a",3)
    scene.ellipse(x,y,6,4,"#365f5c")
    scene.ellipse(x,y-1,4,3,"#83ad78")
    scene.ellipse(x+7,y,2,2,"#82ad83")
for x,y in [(28,140),(145,58),(102,400)]:
    # 해파리
    scene.ellipse(x,y,5,4,"#a29acb")
    scene.line(x-3,y+2,x-5,y+8,"#b5a6d3")
    scene.line(x,y+3,x+1,y+9,"#b5a6d3")
    scene.line(x+3,y+2,x+5,y+7,"#b5a6d3")
for x,y in [(72,102),(156,290),(85,455)]:
    # 작은 돛단배
    scene.poly([(x-9,y+2),(x+9,y+2),(x+5,y+6),(x-6,y+6)],"#80523d")
    scene.line(x,y+2,x,y-12,"#665345")
    scene.poly([(x-1,y-12),(x-1,y),(x-8,y)],"#e6d7ad")
    scene.poly([(x+1,y-9),(x+7,y),(x+1,y)],"#d98770")
for x,y in [(104,83),(40,188),(142,350)]:
    # 넓은 가오리의 마름모형 몸과 꼬리
    scene.poly([(x-10,y),(x,y-7),(x+10,y),(x,y+5)],"#4c8092")
    scene.line(x,y+4,x+4,y+13,"#477485")
for _ in range(34):
    x,y=rng.randrange(210,270),rng.randrange(480)
    if rng.random()<.5:
        scene.rect(x,y,3,2,rng.choice(["#e6c589","#bb7956","#ead4a2"]))
    else:
        # 불가사리
        scene.line(x-2,y-2,x+2,y+2,"#c8784f")
        scene.line(x-2,y+2,x+2,y-2,"#c8784f")
for y in range(20,480,42):
    x=232+rng.randrange(-4,5)
    scene.ellipse(x,y,8,6,"#ba8b4e")
    scene.poly([(x-8,y),(x-4,y-6),(x+3,y-6),(x+8,y),(x,y+3)],rng.choice(["#d56558","#6c9dba","#e7d394"]))
    scene.rect(x-2,y+7,3,5,"#526b83"); scene.ellipse(x,y+6,2,2,"#ad7350")
    # 해변을 걷는 여행객
    scene.ellipse(x+15,y+8,3,3,"#ad7350")
    scene.rect(x+13,y+11,5,5,rng.choice(["#d96e55","#537f9a","#8071aa","#658c65"]))
    scene.line(x+14,y+16,x+12,y+20,"#594b49",2)
    scene.line(x+17,y+16,x+19,y+20,"#594b49",2)
    if rng.random()<.5:
        # 모자와 배낭을 멘 여행객
        scene.rect(x+12,y+4,6,2,"#e7c27a")
        scene.rect(x+18,y+11,2,4,"#77503f")
    scene.rect(x-13,y+5,8,4,rng.choice(["#d47761","#77a5bb","#b782a9"]))
# 얇은 구름의 점묘
for _ in range(14):
    x,y=rng.randrange(170),rng.randrange(480)
    for _ in range(55):
        scene.rect(x+rng.randrange(-18,19),y+rng.randrange(-4,5),3,1,"#4a899a")
for _ in range(5):
    x,y=rng.randrange(140),rng.randrange(480)
    for _ in range(110):
        dx,dy=rng.randrange(-24,25),rng.randrange(-6,7)
        if (dx/24)**2+(dy/6)**2 < 1:
            scene.rect(x+dx,y+dy,3,1,rng.choice(["#5995a3","#649fac","#528d9d"]))
scene.save("coast")

# 4단계: 아파트 지붕과 도로, 번개
scene,rng=terrain_base(["#343e50","#394456","#30394b","#414b5c"],40)
for y in range(0,480,60):
    scene.rect(0,y,270,7,"#252e40")
    for x in range(0,270,13): scene.rect(x,y+3,6,1,"#a99c71")
for x in [0,90,180]:
    scene.rect(x,0,7,480,"#252e40")
    for y in range(0,480,13): scene.rect(x+3,y,1,6,"#a99c71")
for y in range(12,480,60):
    for x in range(13,270,90):
        xx=x+rng.randrange(0,6); yy=y+rng.randrange(0,4)
        w=rng.randrange(38,66); h=rng.randrange(21,35)
        roof,wall,trim=rng.choice([
            ("#657485","#47586d","#465568"),
            ("#796e78","#584d60","#514956"),
            ("#647d80","#425c66","#40565d"),
            ("#8b806c","#645b51","#56534e"),
        ])
        scene.rect(xx+4,yy+5,w,h,"#202839")
        scene.rect(xx,yy,w,h,roof)
        scene.rect(xx,yy+h,w,16,wall)
        scene.rect(xx+3,yy+3,w-6,h-6,trim)
        scene.rect(xx+6,yy+5,w-12,2,"#8392a0")
        scene.rect(xx+9,yy+9,12,8,"#738094")
        for wy in [2,9]:
            for wx in range(xx+3,xx+w-3,7):
                scene.rect(wx,yy+h+wy,4,4,rng.choice(["#d3a865","#85a4b2","#323e52"]))
        style=rng.randrange(4)
        if style==0:
            # 옥상 물탱크와 안테나
            scene.ellipse(xx+w-12,yy+10,6,5,"#344355")
            scene.ellipse(xx+w-13,yy+8,5,4,"#8295a3")
            scene.line(xx+8,yy+4,xx+8,yy-7,"#a3b7bf")
            scene.line(xx+4,yy-4,xx+12,yy-4,"#a3b7bf")
        elif style==1:
            # 옥상 정원
            scene.rect(xx+6,yy+6,w-12,h-12,"#3e6556")
            for _ in range(15):
                scene.rect(xx+rng.randrange(7,w-6),yy+rng.randrange(7,h-5),3,2,
                           rng.choice(["#628e68","#85a273","#587a63"]))
        elif style==2:
            # 서로 다른 색의 태양광 패널
            for px in range(xx+8,xx+w-8,11):
                scene.rect(px,yy+8,8,9,"#273f63")
                scene.line(px+1,yy+12,px+6,yy+12,"#6896ad")
        else:
            # 착륙장 표식
            scene.ellipse(xx+w//2,yy+h//2,8,7,"#8a936e")
            scene.ellipse(xx+w//2,yy+h//2,6,5,"#485568")
            scene.rect(xx+w//2-3,yy+h//2-3,2,6,"#d3bd79")
            scene.rect(xx+w//2+2,yy+h//2-3,2,6,"#d3bd79")
        if rng.random()<.35:
            # 옥상 층이 나뉜 계단형 아파트
            scene.rect(xx+w//2,yy+3,w//3,h//2,"#344456")
            scene.rect(xx+w//2+1,yy+2,w//3-2,h//2-2,roof)
            scene.line(xx+w//2+2,yy+3,xx+w//2+w//3-3,yy+3,"#a2a7a5")
for y in range(0,480,60):
    for x in [0,90,180]:
        # 도로 위 차량과 보행자 횡단 표시
        yy=y+rng.randrange(12,40)
        scene.rect(x+1,yy,5,9,rng.choice(["#bf6556","#668ea9","#bba365","#8998a5"]))
        scene.rect(x+2,yy+2,3,3,"#27384b")
        for dx in range(0,7,2):
            scene.rect(x+dx,y+1,1,5,"#9ba3a3")
for x,y in [(68,75),(159,195),(247,375)]:
    # 작은 광장과 분수
    scene.rect(x-8,y-5,16,12,"#596b75")
    scene.ellipse(x,y,6,4,"#889ba5")
    scene.ellipse(x,y,4,3,"#4a91a4")
    scene.dot(x,y-3,"#add8d9")
for x,y in [(37,25),(154,117),(230,233),(74,342),(193,430)]:
    pts=[(x,y-14),(x-5,y-2),(x+1,y-2),(x-6,y+12),(x+8,y-5),(x+2,y-5),(x+7,y-14)]
    scene.poly(pts,"#9dd5e9")
    scene.line(x+1,y-10,x-3,y-3,"#effaff",2)
scene.save("city")

# 5단계: 반짝이는 요정 숲과 여러 색의 꽃
scene,rng=terrain_base(["#316b50","#357255","#387758","#3a795a","#307052"],50)
for _ in range(90):
    x,y=rng.randrange(270),rng.randrange(480)
    scene.ellipse(x+4,y+8,15,9,"#245340")
    scene.rect(x-3,y-1,6,11,"#675238")
    scene.rect(x-2,y+1,2,8,"#967347")
    for dx,dy,r in [(0,-5,13),(-7,-7,8),(7,-8,8),(0,-13,8)]:
        jagged(scene,rng,x+dx,y+dy,r,r*.8,"#39855d")
        jagged(scene,rng,x+dx-2,y+dy-2,r*.7,r*.55,rng.choice(["#50a86b","#59ad70","#69b979"]))
    for _ in range(12):
        scene.rect(x+rng.randrange(-9,10),y+rng.randrange(-17,-3),2,2,"#83c879")
for _ in range(380):
    x,y=rng.randrange(270),rng.randrange(480)
    petal=rng.choice(["#ef84bd","#b7a3ed","#f4b66f","#80d8d1","#f0da87"])
    scene.rect(x,y-2,2,6,petal); scene.rect(x-2,y,6,2,petal)
    scene.rect(x,y,2,2,"#ffe89b")
for _ in range(150):
    x,y=rng.randrange(270),rng.randrange(480)
    scene.dot(x,y,"#d9f2a1")
for _ in range(36):
    x,y=rng.randrange(270),rng.randrange(480)
    kind=rng.randrange(3)
    if kind==0:
        # 커다란 별꽃
        for dx,dy in [(0,-5),(5,-2),(3,4),(-3,4),(-5,-2)]:
            scene.ellipse(x+dx,y+dy,3,3,"#9166ad")
            scene.ellipse(x+dx-1,y+dy-1,2,2,"#e7a2da")
        scene.ellipse(x,y,2,2,"#ffe18a")
    elif kind==1:
        # 빛나는 버섯 군락
        for dx,dy in [(0,0),(-7,4),(7,5)]:
            scene.rect(x+dx-1,y+dy,3,6,"#c1bc9b")
            scene.poly([(x+dx-5,y+dy),(x+dx-3,y+dy-5),(x+dx+2,y+dy-6),(x+dx+5,y+dy)],"#b78bd6")
            scene.dot(x+dx,y+dy-3,"#f4d9ec")
    else:
        # 숲 바닥의 수정
        for dx,dy,h in [(-4,2,7),(1,1,12),(5,3,6)]:
            scene.poly([(x+dx-2,y+dy),(x+dx-2,y+dy-h+3),(x+dx,y+dy-h),
                        (x+dx+3,y+dy-h+3),(x+dx+2,y+dy)],"#70b8ba")
            scene.line(x+dx,y+dy-h+2,x+dx,y+dy-2,"#b4e4d2")
for x,y in [(35,95),(190,175),(80,320),(223,425)]:
    scene.ellipse(x,y,15,8,"#264e48")
    scene.ellipse(x,y-1,12,6,"#4a9e99")
    scene.line(x-7,y-2,x-2,y-2,"#96d6bc")
    scene.ellipse(x+5,y,3,2,"#78ad64")
    scene.dot(x+5,y-2,"#f3b4df")
for _ in range(24):
    x,y=rng.randrange(270),rng.randrange(480)
    col=rng.choice(["#b6a0ef","#f0a6d3","#f6d48a"])
    scene.poly([(x,y),(x-4,y-3),(x-4,y+1),(x,y+2)],col)
    scene.poly([(x+1,y),(x+5,y-3),(x+5,y+1),(x+1,y+2)],col)
    scene.line(x,y,x,y+3,"#596454")
scene.save("fairy")

# 6단계: 용암 수로, 화산 분화구와 악마 석상
scene,rng=terrain_base(["#342333","#392737","#402938","#462c3a","#382636"],60)
for y in range(480):
    center=125+int(33*math.sin(y*math.tau/240)+17*math.sin(y*math.tau/120))
    for x in range(270):
        d=abs(x-center)
        if d<13: scene.dot(x,y,rng.choice(["#ffb044","#ff9835","#ffc65d"]))
        elif d<20: scene.dot(x,y,rng.choice(["#ec5d29","#f4772d","#d84a24"]))
        elif d<25: scene.dot(x,y,rng.choice(["#9f392b","#b3462c","#84332c"]))
for _ in range(110):
    x,y=rng.randrange(270),rng.randrange(480)
    scene.line(x,y,x+4,y+2,"#68404a",2)
for x,y in [(38,52),(224,122),(40,224),(225,320),(43,405)]:
    size=rng.choice([.8,1,1.2])
    scene.ellipse(x+4,y+6,24,18,"#251d2a")
    for radius,col in [(22,"#52333d"),(17,"#68414a"),(12,"#432832"),(8,"#b6402a"),(5,"#ff9436")]:
        jagged(scene,rng,x,y,radius*size,radius*.78*size,col)
    scene.line(x-6,y+3,x-14,y+15,"#f36b2c",2)
    scene.line(x+5,y+3,x+14,y+12,"#ff8b30",2)
for x,y in [(78,78),(185,60),(75,160),(191,208),(75,300),(183,380),(82,450)]:
    scene.poly([(x-7,y-3),(x-12,y-13),(x-3,y-8),(x+3,y-8),(x+12,y-13),(x+7,y-3)],"#a94d41")
    scene.ellipse(x,y,8,9,"#572d3b")
    scene.rect(x-6,y-3,4,3,"#ff9938"); scene.rect(x+2,y-3,4,3,"#ff9938")
    scene.poly([(x-4,y+4),(x+4,y+4),(x,y+8)],"#a94d41")
for x,y in [(19,130),(245,195),(17,302),(245,425)]:
    # 작은 용암 웅덩이와 식은 지각
    jagged(scene,rng,x,y,15,9,"#71332e")
    jagged(scene,rng,x,y,11,6,"#dd5427")
    jagged(scene,rng,x-2,y-1,7,3,"#ff9a39")
    scene.line(x-4,y-2,x+1,y-3,"#ffd46b",2)
for _ in range(32):
    x,y=rng.randrange(270),rng.randrange(480)
    # 지옥의 흑요석 기둥
    h=rng.randrange(6,15)
    scene.poly([(x-4,y+3),(x-5,y-h+4),(x,y-h),(x+4,y-h+4),(x+5,y+3)],"#251e30")
    scene.poly([(x-3,y+1),(x-3,y-h+4),(x,y-h),(x+1,y+1)],"#654050")
    scene.line(x,y-h+2,x-1,y-2,"#a26060")
for x,y in [(95,25),(174,146),(63,263),(195,300),(95,440)]:
    # 뿔과 날개를 지닌 악마상
    scene.poly([(x-4,y),(x-15,y-8),(x-13,y+3),(x-6,y+6)],"#803c48")
    scene.poly([(x+4,y),(x+15,y-8),(x+13,y+3),(x+6,y+6)],"#803c48")
    scene.poly([(x-6,y-3),(x-9,y-12),(x-2,y-7),(x+2,y-7),(x+9,y-12),(x+6,y-3)],"#c16a50")
    scene.ellipse(x,y,6,7,"#592c39")
    scene.rect(x-4,y-2,3,2,"#ffd159"); scene.rect(x+2,y-2,3,2,"#ffd159")
    scene.rect(x-3,y+3,6,2,"#a95247")
scene.save("inferno")

# 슈퍼모드 별 아이템
p=Pixels(24,24)
star=[(12,1),(15,8),(23,9),(17,15),(19,22),(12,18),(5,22),(7,15),(1,9),(9,8)]
p.poly(star,"#9c5b24")
p.poly([(12,3),(14,9),(21,10),(16,14),(17,20),(12,17),(7,20),(8,14),(3,10),(10,9)],"#ffdb43")
p.line(10,7,12,4,"#fff4a0",2)
p.ellipse(9,12,2,3,"#fff3b0"); p.ellipse(15,12,2,3,"#fff3b0")
p.rect(9,11,1,3,"#47304b"); p.rect(15,11,1,3,"#47304b")
p.line(11,16,13,16,"#a25b37"); p.save("super-star")

# 구름 위 천공 배경
sky=Pixels(270,480,True)
sky_rng=random.Random(902)
for y in range(480):
    blend=(math.sin(y*math.tau/480)+1)/2
    shade=(int(92+45*blend),int(155+35*blend),int(221+22*blend),255)
    sky.rect(0,y,270,1,shade)
for _ in range(65):
    x,y=sky_rng.randrange(270),sky_rng.randrange(480)
    sky.dot(x,y,"#e2f6ff")
for x,y,s in [(35,65,1),(190,35,.8),(120,155,1.3),(250,235,1),(38,300,1.2),(165,365,1),(80,445,.9)]:
    for dx,dy,rx,ry,col in [(-15,3,17,7,"#a8ccef"),(8,4,23,8,"#b7d9f4"),(-8,-3,13,9,"#e3f2ff"),(8,-5,13,10,"#f4f8ff"),(22,0,12,7,"#e8f5ff")]:
        sky.ellipse(x+int(dx*s),y+int(dy*s),int(rx*s),int(ry*s),col)
for x,y in [(74,110),(220,325),(84,385)]:
    sky.poly([(x-12,y),(x+12,y),(x+7,y+8),(x,y+15),(x-8,y+8)],"#91a5d0")
    sky.ellipse(x,y,14,4,"#f5edcf")
    sky.rect(x-5,y-13,10,12,"#f3e5c4"); sky.poly([(x-8,y-13),(x,y-21),(x+8,y-13)],"#f2c76f")
    sky.rect(x-2,y-8,4,7,"#889ac7")
sky.save("heaven")

# 힐팩 응급 키트
p=Pixels(24,24)
p.poly([(12,21),(2,12),(2,7),(6,3),(10,3),(12,6),(15,3),(19,3),(22,7),(22,12)],INK)
p.poly([(12,18),(4,11),(4,7),(7,5),(10,5),(12,8),(16,5),(19,5),(20,8),(20,11)],RED)
p.rect(6,7,4,2,"#ff9e84"); p.save("heart")
p=Pixels(24,24)
p.rect(7,2,10,5,"#263849"); p.rect(9,3,6,3,"#dce5e8")
p.rect(2,6,20,16,"#273c4e"); p.rect(3,7,18,13,"#f5f5eb")
p.rect(4,8,16,2,"#ffffff"); p.rect(4,19,16,1,"#b8c6ce")
p.rect(10,10,4,9,"#d93639"); p.rect(7,13,10,3,"#d93639")
p.save("heal-pack")
# B 표시가 있는 봄버
p=Pixels(24,24)
p.poly([(8,2),(16,2),(19,7),(19,16),(16,20),(20,22),(4,22),(8,20),(5,16),(5,7)],"#223343")
p.poly([(9,3),(15,3),(17,7),(17,16),(14,19),(10,19),(7,16),(7,7)],"#698e9c")
p.rect(8,7,2,9,"#a8ced1"); p.rect(7,16,10,2,"#e9a647")
p.rect(11,8,3,7,"#20394a"); p.rect(13,8,2,2,"#20394a"); p.rect(13,11,2,1,"#20394a"); p.rect(13,13,2,2,"#20394a")
p.save("bomb")
