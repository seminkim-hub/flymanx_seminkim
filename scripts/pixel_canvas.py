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

