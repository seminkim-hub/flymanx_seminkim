"""보스별 도트 원화를 생성합니다. 모든 좌표는 원본 픽셀 기준입니다."""
import math
import random
from pixel_canvas import Pixels


def mirror(points):
    return [(160-x, y) for x,y in points]


def paired(p, points, color):
    p.poly(points, color)
    p.poly(mirror(points), color)


def stroke(p, points, color, width=1, both=False):
    for a,b in zip(points, points[1:]):
        p.line(*a, *b, color, width)
        if both:
            p.line(160-a[0],a[1],160-b[0],b[1],color,width)


def eye(p, x, y, rx, ry, base, shine, seed):
    for xx in (x,160-x):
        p.ellipse(xx,y,rx+2,ry+2,"#211d25")
        p.ellipse(xx,y,rx,ry,base)
        rng=random.Random(seed)
        for _ in range(120):
            dx,dy=rng.randint(-rx,rx),rng.randint(-ry,ry)
            if (dx/rx)**2+(dy/ry)**2 < .82:
                p.dot(xx+dx,y+dy,shine if (dx-dy)%4==0 else "#41333d")
        p.line(xx-3,y-ry+3,xx+1,y-ry+2,shine,2)


def wasper():
    p=Pixels(160,100)
    # 접힌 날개와 줄무늬 몸통은 얼굴 뒤에 배치합니다.
    paired(p,[(75,34),(52,12),(27,7),(12,13),(19,25),(45,41),(68,48)],"#403b35")
    paired(p,[(70,34),(48,16),(24,12),(17,15),(27,25),(51,36)],"#8a8580")
    stroke(p,[(20,15),(44,24),(66,39)],"#d0bda0",2,True)
    stroke(p,[(34,15),(40,28),(53,33)],"#5b5550",1,True)
    p.ellipse(80,28,23,25,"#251f22")
    p.ellipse(80,27,20,22,"#e4a326")
    for y,rx in [(12,13),(22,19),(34,19)]:
        p.ellipse(80,y,rx,4,"#352524")
        p.line(80-rx+3,y-2,80+rx-3,y-2,"#6d4126",2)
    stroke(p,[(58,51),(44,40),(34,45),(27,57)],"#382724",5,True)
    stroke(p,[(58,51),(44,40),(34,45)],"#b67c2b",2,True)
    # 넓은 말벌 머리, 겹눈, 이마와 턱
    p.ellipse(80,58,46,31,"#2c2221")
    p.ellipse(80,56,42,27,"#a66a24")
    # 얼굴 가장자리의 잔털
    for i in range(95):
        a=i*math.tau/95
        x,y=round(80+43*math.cos(a)),round(58+28*math.sin(a))
        p.line(x,y,round(x+3*math.cos(a)),round(y+3*math.sin(a)),["#7b5027","#b38748","#d19b52"][i%3])
    p.poly([(57,41),(68,31),(91,31),(104,41),(94,53),(66,53)],"#e7a431")
    p.poly([(65,39),(75,34),(87,34),(96,39),(85,43),(72,43)],"#ffd565")
    eye(p,43,55,15,20,"#563139","#b98068",41)
    p.ellipse(80,62,21,16,"#643c22")
    p.ellipse(80,59,19,14,"#f0af35")
    for y in range(51,69,3):
        for x in range(65,96,4):
            if ((x-80)/18)**2+((y-59)/13)**2<.8: p.dot(x,y,"#ca8329")
    paired(p,[(52,70),(63,69),(75,79),(72,89),(62,87),(53,79)],"#332421")
    paired(p,[(55,72),(63,72),(71,79),(69,85),(62,83)],"#e7a53c")
    paired(p,[(69,80),(76,79),(78,88),(74,96),(70,91)],"#5d3524")
    stroke(p,[(65,42),(54,31),(42,29),(34,34)],"#382623",4,True)
    stroke(p,[(65,41),(54,30),(43,28)],"#c58b39",2,True)
    return p


def emperor(with_tail=True):
    p=Pixels(160,100)
    dark="#24232a"; mid="#494750"; hi="#85818a"; gold="#d8a84f"
    # 꼬리의 마디가 오른쪽으로 굽어 올라갑니다.
    tail=[(83,43),(105,32),(122,20),(122,10),(111,6),(100,10)]
    if with_tail:
        stroke(p,tail,dark,12)
        for x,y,rx,ry in [(96,35,9,7),(109,26,8,7),(119,17,7,7),(119,9,7,5),(108,8,6,4)]:
            p.ellipse(x,y,rx,ry,mid); p.line(x-rx+2,y-ry+2,x+rx-2,y-ry+2,hi,2)
        p.poly([(104,5),(96,6),(91,13),(94,20),(99,14),(105,13)],"#672e38")
        p.line(94,14,97,9,gold,2)
    for y in [35,47,59]:
        stroke(p,[(65,y),(48,y-5),(37,y+3),(31,y+13)],dark,5,True)
        stroke(p,[(63,y-1),(48,y-6),(39,y+1)],hi,2,True)
    for i in range(5):
        y=29+i*8
        p.ellipse(80,y,15+i//2,8,dark)
        p.ellipse(80,y-2,13+i//2,6,mid)
        p.line(69,y-5,91,y-5,hi,2)
        p.line(74,y-4,84,y-4,"#aaa1a4",1)
        for xx in range(70,92,4): p.dot(xx,y+1,"#615d65")
    p.ellipse(80,69,19,12,dark); p.ellipse(80,66,16,10,mid)
    paired(p,[(65,61),(53,59),(42,65),(35,73),(23,75),(18,68),(23,60),(38,56),(50,54)],dark)
    paired(p,[(62,61),(51,61),(43,68),(36,70),(30,65),(39,59),(51,57)],mid)
    paired(p,[(32,62),(19,61),(8,69),(4,80),(15,72),(23,71),(19,79),(11,87),(22,85),(34,75),(38,68)],dark)
    paired(p,[(31,63),(20,64),(10,72),(8,76),(19,69),(27,68),(24,77),(16,83),(26,79),(34,72)],mid)
    stroke(p,[(15,69),(22,65),(29,65)],hi,2,True)
    stroke(p,[(13,73),(20,68),(27,68)],"#a89e98",1,True)
    stroke(p,[(26,75),(23,79),(17,83)],"#706a70",2,True)
    p.rect(72,70,5,3,gold); p.rect(83,70,5,3,gold)
    return p


def trilobo():
    p=Pixels(160,100)
    dark="#382b21"; mid="#795639"; hi="#b28b5e"; gleam="#e2bf86"
    stroke(p,[(69,34),(53,15),(38,3)],dark,4,True)
    stroke(p,[(68,33),(52,14),(38,3)],hi,1,True)
    for i in range(12):
        y=24+i*5
        spread=12+int(23*math.sin((i+2)/16*math.pi))
        paired(p,[(70,y),(80-spread-5,y-3),(80-spread-13,y+6),(80-spread-7,y+5),(70,y+4)],dark)
        stroke(p,[(69,y),(80-spread-4,y),(80-spread-10,y+5)],hi,2,True)
    p.ellipse(80,48,30,45,dark)
    for i in range(11):
        y=13+i*7
        rx=max(6,int(28*math.sin((i+2)/15*math.pi)))
        p.ellipse(80,y+4,rx,7,dark)
        p.ellipse(80,y+2,rx-2,5,mid)
        p.line(82-rx,y,78+rx,y,hi,2)
        p.ellipse(80,y+1,7,5,"#51402d")
        p.line(76,y-1,84,y-1,gleam,2)
    p.ellipse(80,79,32,15,dark)
    p.ellipse(80,77,29,12,mid)
    p.line(58,72,101,72,hi,2)
    eye(p,58,78,5,5,"#80613f","#d3aa72",17)
    stroke(p,[(53,81),(46,89),(37,95),(29,96)],dark,4,True)
    stroke(p,[(53,81),(46,89),(37,94)],hi,2,True)
    return p


def drago():
    p=Pixels(160,100)
    dark="#292b36"; red="#a3373e"; silver="#9baeb8"; light="#e4e8d5"
    # 네 장의 길고 가느다란 잠자리 날개에 잎맥을 그립니다.
    for pts in [[(73,43),(52,29),(24,18),(4,18),(10,25),(37,38),(66,48)],
                [(73,48),(47,45),(17,46),(5,52),(18,57),(48,58),(70,54)]]:
        paired(p,pts,dark)
        inner=[(x+2 if x<45 else x,y+2 if y<32 else y-1) for x,y in pts]
        paired(p,inner,"#647681")
    for pts in [[(70,44),(47,32),(12,21)],[(69,51),(43,51),(12,52)]]:
        stroke(p,pts,light,1,True)
    for x in range(19,60,7):
        stroke(p,[(x,23+(x-19)//3),(x-3,29+(x-19)//3)],silver,1,True)
        stroke(p,[(x,47),(x-2,55)],silver,1,True)
    p.poly([(75,4),(84,4),(86,18),(84,43),(88,56),(85,76),(75,76),(72,56),(76,43)],dark)
    p.poly([(78,6),(82,6),(82,40),(85,53),(82,71),(77,71),(75,53),(79,40)],red)
    for y in range(12,44,7): p.rect(76,y,8,2,silver)
    p.ellipse(80,51,12,18,dark); p.ellipse(80,50,9,15,red)
    p.rect(77,40,6,17,silver); p.rect(79,42,2,12,light)
    p.ellipse(80,71,19,12,dark); p.ellipse(80,69,16,9,silver)
    eye(p,67,69,7,8,"#4a606a","#d9e4d4",8)
    p.poly([(72,76),(88,76),(85,87),(75,87)],red)
    p.rect(76,79,8,5,dark); p.rect(78,80,4,3,light)
    return p


def tinkerman():
    p=Pixels(160,100)
    dark="#23372d"; green="#57934a"; bright="#a2cc62"; light="#d9e89a"
    # 요정 날개처럼 접힌 잎맥과 긴 사마귀 앞다리
    paired(p,[(74,41),(60,16),(39,4),(24,5),(29,18),(48,41),(67,51)],dark)
    paired(p,[(71,40),(57,19),(39,8),(28,8),(35,21),(51,39),(66,46)],green)
    stroke(p,[(30,9),(48,24),(69,42)],light,2,True)
    for pts in [[(39,15),(41,25),(52,29)],[(48,20),(51,32),(61,35)],[(32,16),(42,22)]]:
        stroke(p,pts,bright,1,True)
    p.poly([(75,18),(85,18),(92,36),(88,58),(84,69),(76,69),(71,58),(68,36)],dark)
    p.poly([(77,20),(83,20),(87,37),(85,59),(80,65),(75,59),(73,37)],green)
    for y in range(26,57,7): p.line(75,y,85,y,bright,2)
    stroke(p,[(70,48),(53,48),(43,61),(35,76)],dark,4,True)
    stroke(p,[(70,47),(53,47),(43,60)],bright,2,True)
    paired(p,[(68,55),(54,51),(41,59),(34,74),(39,87),(47,82),(44,72),(54,66),(67,65)],dark)
    paired(p,[(65,56),(54,55),(44,61),(39,73),(42,81),(45,77),(46,68),(56,62),(65,62)],green)
    stroke(p,[(42,71),(47,62),(56,58),(63,58)],light,2,True)
    paired(p,[(47,73),(54,68),(52,74),(57,72),(54,78),(59,76),(54,82),(48,82)],bright)
    p.poly([(54,60),(65,51),(95,51),(106,60),(96,77),(80,89),(64,77)],dark)
    p.poly([(57,60),(67,55),(93,55),(103,60),(92,74),(80,84),(68,74)],green)
    eye(p,64,63,7,8,"#697d42","#cadd82",19)
    stroke(p,[(72,70),(79,73),(87,70)],light,2)
    stroke(p,[(72,56),(64,44),(57,39)],dark,2,True)
    return p


def devilmon():
    p=Pixels(160,100)
    dark="#181523"; mid="#302339"; edge="#55334d"; glow="#e55b57"
    paired(p,[(75,32),(58,20),(42,5),(29,2),(36,20),(19,12),(3,18),(19,31),(12,41),(37,37),(51,49),(68,52)],dark)
    paired(p,[(69,34),(52,22),(38,8),(44,24),(26,19),(10,20),(27,29),(23,36),(42,33),(55,44)],mid)
    stroke(p,[(15,21),(37,26),(60,42)],edge,2,True)
    p.ellipse(80,50,19,28,dark); p.ellipse(80,47,15,23,mid)
    paired(p,[(68,32),(55,24),(53,7),(62,19),(72,23)],dark)
    p.poly([(65,27),(70,18),(80,15),(90,18),(95,27),(90,39),(80,46),(70,39)],edge)
    p.poly([(67,28),(77,31),(72,34),(68,32)],glow)
    p.poly([(93,28),(83,31),(88,34),(92,32)],glow)
    p.poly([(73,39),(80,42),(87,39),(83,46),(77,46)],dark)
    paired(p,[(68,44),(54,40),(43,51),(37,67),(42,72),(50,58),(61,57),(69,54)],mid)
    p.line(132,13,132,88,edge,5); p.line(132,13,132,88,mid,2)
    p.poly([(132,2),(140,10),(137,19),(127,19),(124,10)],dark)
    p.ellipse(132,11,4,5,glow)
    p.poly([(66,64),(94,64),(99,82),(87,78),(80,96),(73,78),(61,82)],dark)
    return p


if __name__ == "__main__":
    for i, make in enumerate([wasper, emperor, trilobo, drago, tinkerman, devilmon], 1):
        make().save(f"boss-{i}")
    emperor(with_tail=False).save("boss-2-body")
