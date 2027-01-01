import sys; sys.path.insert(0, '.')
from lib import *
import lib
from contextlib import contextmanager
Q = '--q' in sys.argv; reset(); F = flowers(); PSI = math.radians(12); EL = math.radians(33); off = lambda y: -math.tan(PSI)*y
@contextmanager
def grp(x, y, z=0, rz=0, k=1):
    a = set(bpy.data.objects); yield; e = bpy.data.objects.new('g', None); link(e); e.location = (x, y, z); e.rotation_euler = (0, 0, rz); e.scale = (k,)*3
    for o in set(bpy.data.objects)-a:
        if o is not e and not o.parent: o.parent = e
# ---- 材料 ----
CR = mat('#f6ead8', .6, 0, .03, .004, .05); WH = mat('#fbf6ee', .5, 0, .02, .003, .03); DK = mat('#3a3c4a', .5, .2, .05, .004, .08); IR = mat('#2c2e3a', .45, .4, .03); RD = mat('#e04a44', .35, 0, .03, .003, .03, coat=.3); CO = mat('#e8695e', .5, 0, .03, .003, .05); NV = mat('#2f4f9e', .5, 0, .03, .003, .05); YL = mat('#ffc933', .4, 0, .02, .003, .03, coat=.3); PK = mat('#f58fb4', .4, 0, .03, .003, .04, coat=.2); MT = mat('#6fcfb0', .4, 0, .03, .003, .04, coat=.25); ZN = mat('#b4bcc4', .35, .6, .06, .004, .08); WD = mat('#b98253', .55, 0, .10, .006, .14, 9); CC = mat('#b9b7c0', .8, 0, .05, .004, .08); CC2 = mat('#8d8c9a', .8, 0, .05, .004, .08); CHR = mat('#d9dde3', .18, 1, .02); BLK = mat('#26262e', .4, 0, .02); FL = mat('#e9d3b8', .55, 0, .04, .004, .08); WARM = mat('#ffe9bd', .4, emit=6); PAP = mat('#fff3dd', .8, 0, .02)
def arc(r0, r1, z, h, a0, a1, m, n=48, bev=0):
    v = []; f = []
    for i in range(n+1):
        a = math.radians(a0+(a1-a0)*i/n); c, s = math.cos(a), math.sin(a); v += [(r0*c, r0*s, z), (r1*c, r1*s, z), (r1*c, r1*s, z+h), (r0*c, r0*s, z+h)]
    for i in range(n): b = i*4; f += [(b+j, b+(j+1) % 4, b+4+(j+1) % 4, b+4+j) for j in range(4)]
    if abs(a1-a0) < 359: f += [(3, 2, 1, 0), (n*4, n*4+1, n*4+2, n*4+3)]
    o = obj(mesh('arc', v, [tuple(reversed(q)) for q in f], m)); bevel(o, bev or .012, 2); return o
def pol(r, a, z=0): a = math.radians(a); return (r*math.cos(a), r*math.sin(a), z)
def awn(x0, x1, y, z, d, drop, c1, c2, n):
    t = (x1-x0)/n
    for i in range(n):
        v = []; a = x0+i*t
        for k in range(9): q = k/8; v += [(a+u*t, y-q*d, z-q*drop-math.sin(q*pi)*.03+math.sin(u*pi)*.025) for u in (0, .25, .5, .75, 1)]
        for k in range(1, 6): q = k/5; hw = math.sqrt(1-q*q); v += [(a+t/2+(u-.5)*t*hw, y-d-.01, z-drop-q*t*.5) for u in (0, .25, .5, .75, 1)]
        f = [(j*5+u, j*5+u+1, (j+1)*5+u+1, (j+1)*5+u) for j in range(13) for u in range(4)]; o = obj(mesh('aw', v, f, c2 if i % 2 else c1, True)); o.modifiers.new('s', 'SOLIDIFY').thickness = .03
def poly(pts, d, m, b=.015): n = len(pts); v = [(x, -d/2, z) for x, z in pts]+[(x, d/2, z) for x, z in pts]; return bevel(obj(mesh('pl', v, [tuple(range(n)), tuple(reversed(range(n, 2*n)))]+[((i+1) % n, i, i+n, (i+1) % n+n) for i in range(n)], m)), b, 2)
def place(o, x, y, z, rz=0, rx=0, ry=0): o.location = (x, y, z); o.rotation_euler = (rx, ry, rz); return o
def lampglow(x, y, z, e=40, c='#ffe6c4', s=.12): light('POINT', (x, y, z), e, c, s)
# ---- 树：一团团叶子 ----
def crown(name, cols, blobs, n, ls):
    v = []; f = []; mi = []
    for bx, by, bz, br in blobs:
        for i in range(int(n*br*br)):
            d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(); p = Vector((bx, by, bz))+d*br*R.uniform(.82, 1.05); q = (d+Vector((R.gauss(0, .45), R.gauss(0, .45), R.gauss(0, .45)+.25))).to_track_quat('Z', 'Y'); s = ls*R.uniform(.7, 1.25); a = R.random()*6.3; b = len(v)
            for k in range(6): r_ = s*(1, .78)[k % 2]; v.append(tuple(p+q @ Vector((math.cos(a+k*pi/3)*r_, math.sin(a+k*pi/3)*r_*.85, .12*s*(k % 2)))))
            f.append(tuple(range(b, b+6))); mi.append(R.randrange(3) if d.z > -.2 else 3)
    me = mesh(name, v, f); [me.materials.append(mat(c, .6, 0, .05, .006, .08, sss=.1)) for c in cols]; me.polygons.foreach_set('material_index', mi); return me
def blobs(k, n=9): return [(0, 0, 0, .95*k)]+[(math.cos(i*2.4)*.8*k*R.uniform(.7, 1), math.sin(i*2.4)*.8*k*R.uniform(.7, 1), R.uniform(-.45, .7)*k, R.uniform(.5, .72)*k) for i in range(n)]
YG = ['#fff03c', '#fff56e', '#ffe327', '#f2c81c']; GN = ['#62b257', '#82c865', '#4b9a50', '#3a7c43']
TY = [crown('ty', YG, blobs(1), 520, .115) for _ in range(2)]; TG = [crown('tg', GN, blobs(1), 560, .1) for _ in range(2)]
BARK = mat('#6b4a3c', .8, 0, .1)
def tree(x, y, k, kind, h=2.2, z=0): tube([(x, y, z), (x+.06*k, y, z+h*.5), (x, y, z+h)], .13*k, BARK); [tube([(x, y, z+h*.75), (x+math.cos(a)*.6*k, y+math.sin(a)*.6*k, z+h+.5*k)], .06*k, BARK) for a in (.3, 2.4, 4.4)]; core = ball(x, y, z+h+.7*k, .72*k, mat(kind[1], .8)); obj(R.choice(kind[0]), (x, y, z+h+.7*k), (0, 0, R.random()*6), k)
Y_, G_ = (TY, YG[3]), (TG, GN[3])
BUSH = [crown('bs', GN, [(i*.28-.42, R.uniform(-.06, .06), 0, .24) for i in range(4)], 900, .07)]
def bush(x, y, z, k=1, rz=0): obj(BUSH[0], (x, y, z), (0, 0, rz), k); box(x, y, z-.2*k, 1.0*k, .28*k, .22*k, mat(GN[3], .9), .05, (0, 0, rz))
def planter(x, y, k=1, s=.5): box(x, y, 0, s*k, s*k, .46*k, CC, .03); obj(crown('pb', GN, [(0, 0, 0, .34)]+[(math.cos(a)*.16, math.sin(a)*.16, .14, .22) for a in (0, 2, 4)], 900, .075), (x, y, .74*k), (0, 0, R.random()*6), k); ball(x, y, .7*k, .25*k, mat(GN[3], .9))
# ---- 地面 ----
box(-2, 13, -.5, 60, 31.1, .4, mat('#8f8a94', .9), 0); tl = [(-16+i*.84+(j % 2)*.42, -2.0+j*.62, -.11+R.uniform(-.004, .004)) for j in range(41) for i in range(36)]; scatter(tl, box(0, 0, 0, .815, .595, .11, mat('#c3bcc0', .8, 0, .10, .008, .09, 5), .015))
AS = mat('#3f404d', .92, 0, .0, .0, .16, 26, bump=.15); box(-2, -9.5, -.42, 60, 14.5, .2, AS, 0); box(-2, -2.42, -.3, 60, .26, .3, mat('#dcd6d4', .75, 0, .03), .04); LN = mat('#f4f1ee', .8, 0, .02, .002, .06)
for i in range(7): box(-3.2+i*.86, -5.2, -.222, .5, 4.2, .012, LN, 0, (0, 0, .0))
for i in range(8): i in (3, 4) or box(-14.5+i*3.4, -7.6, -.222, 1.7, .12, .012, LN, 0)
box(-2, -2.95, -.222, 60, .09, .012, LN, 0)
lf = [(R.uniform(-9, 8), R.uniform(-8, 6), 0) for _ in range(150)]
for x, y, _ in lf: o = obj(F['leaf'], (x, y, .012 if y > -2.3 else -.2), (R.uniform(-.2, .2), R.uniform(-.2, .2), R.random()*6), R.uniform(.55, .9)); o.data = YLEAF if 'YLEAF' in globals() else globals().setdefault('YLEAF', o.data.copy()); 
YLEAF.materials[0] = mat('#ffe52e', .6, 0, .12, .01, .05)
# ================= 扭蛋机、娃娃机、大头贴机 =================
with grp(off(1.5)+.15, .5):
    for x in (-4.75, -1.6, 1.6, 4.75): box(x, 2.5, 0, .2, .2, 3.7, IR, .02); 
    for x in (-4.75, 4.75): box(x, .35, 0, .2, .2, 3.7, IR, .02)
    box(0, 2.66, 0, 9.5, .1, 3.5, mat('#565a70', .8, 0, .02), 0); [box(-4.5+i*.5, 2.58, .05, .44, .05, 3.3, mat('#62667e', .7, 0, .06), .01) for i in range(19)]
    for y in (.35, 2.5): box(0, y, 3.45, 9.9, .16, .22, IR, .02)
    for i in range(16): tube([(-4.7+i*.59, .35, 3.67 if i % 2 else 3.98), (-4.7+(i+1)*.59, .35, 3.98 if i % 2 else 3.67)], .03, IR)
    box(0, 1.55, 3.98, 10.1, 2.4, .14, mat('#4b4e60', .6, .1, .03), .03); [box(-4.5+i*1.5, 1.55, 4.12, .07, 2.3, .05, IR, .01) for i in range(7)]; box(0, .33, 3.94, 10.2, .08, .22, IR, .02)
    for x in (-1.6, 1.62): tube([(x, .1, 3.9), (x, .1, 3.66)], .018, IR); obj(lathe([(.05, .22), (.3, 0), (.28, 0), (.05, .19)], IR, 28), (x, .1, 3.44)); ball(x, .1, 3.46, .1, WARM); lampglow(x, -.5, 3.2, 110)
with grp(off(.3)-3.15, .75, 0, .04, 1.05):   # 扭蛋机
    obj(lathe([(0, 0), (.86, 0), (.88, .05), (.84, .12), (.72, .16), (.66, 1.05), (.74, 1.12), (.74, 1.24), (.66, 1.3), (0, 1.3)], RD, 48)); box(0, -.66, .62, .56, .12, .42, CHR, .03); cyl(0, -.74, .86, .12, .07, CHR, rot=(pi/2, 0, 0)); box(0, -.82, .84, .3, .05, .07, WH, .02); box(0, -.68, .2, .5, .14, .3, BLK, .06); box(0, -.76, .16, .56, .22, .06, CHR, .02); obj(lathe([(.0, 0), (.5, .02), (.5, .06), (0, .06)], RD, 40), (0, 0, 2.93)); obj(lathe([(.52, 0), (.5, .1), (.3, .24), (.1, .28), (0, .28)], RD, 40), (0, 0, 2.95)); ball(0, 0, 3.3, .1, YL)
    for i in range(95):
        while 1:
            p = Vector((R.uniform(-.8, .8), R.uniform(-.8, .8), R.uniform(-.8, .25)))
            if p.length < .76: break
        c = R.choice(['#ff6b6b', '#ffd23f', '#5cc8f2', '#b28dff', '#6fdc9a', '#ff9ec4', '#ff9f45']); e = (R.random()*6, R.random()*6, 0); pr = [(.155*math.sin(pi/2*i/8), .155*math.cos(pi/2*i/8)) for i in range(9)]; obj(lathe(pr, mat(c, .25, 0, .0, .0, .0, coat=.3), 16), Vector((0, 0, 2.1))+p, e); obj(lathe([(a*.99, -b*.99) for a, b in pr], mat('#fff8f2', .25, 0, .0, .0, .0), 16), Vector((0, 0, 2.1))+p, e)
    ball(0, 0, 2.1, .95, glass())
def plush(x, y, z, k, c, ear='r', rz=0, face='#fff3e4'):
    m = mat(c, .9, 0, .0, .0, .06, 20, sss=.1); w = mat(face, .9); b = mat('#3a2c2c', .3)
    with grp(x, y, z, rz, k):
        ball(0, 0, .26, .27, m, (1, .9, 1)); ball(0, -.03, .68, .29, m, (1.08, .92, .95)); [ball(s*.2, -.05, .93, .1, m) if ear == 'r' else ball(s*.1, 0, 1.05, .085, m, (.8, .6, 2.1)) for s in (-1, 1)]; [ball(s*.24, -.16, .34, .09, m, (.9, 1, 1.3)) for s in (-1, 1)]; [ball(s*.15, -.26, .1, .11, m, (1, 1.3, 1)) for s in (-1, 1)]; ball(0, -.25, .62, .12, w, (1.2, .6, .9)); [ball(s*.11, -.285, .74, .028, b) for s in (-1, 1)]; ball(0, -.33, .66, .028, b, (1.3, .8, .9))
with grp(off(.3)+.05, .75):   # 娃娃机
    box(0, 0, 0, 2.15, 1.7, 1.05, MT, .08); box(0, 0, 2.95, 2.15, 1.7, .42, MT, .08); [box(sx*1.0, sy*.77, 1.0, .13, .13, 2.0, MT, .02) for sx in (-1, 1) for sy in (-1, 1)]; box(0, .78, 1.0, 2.0, .04, 2.0, mat('#d6f3ea', .6), 0); box(0, 0, 1.05, 1.98, 1.56, .04, mat('#fff3f7', .7), 0); box(0, -.87, 3.04, 1.6, .05, .24, mat('#fff3c4', .4, emit=2.2), .03)
    for i, (x, y, z, k, c, e) in enumerate([(-.68, -.42, 1.08, .74, '#ffb3c6', 'l'), (-.1, -.45, 1.08, .76, '#fff3e0', 'r'), (.5, -.42, 1.08, .74, '#f2b872', 'r'), (-.42, .1, 1.1, .8, '#9ecbf0', 'r'), (.22, .12, 1.1, .8, '#c9a98a', 'r'), (.7, .2, 1.1, .78, '#d9c8ff', 'l'), (-.75, .35, 1.25, .8, '#ffe08a', 'r'), (-.1, .42, 1.5, .78, '#ffb3c6', 'l'), (.5, .5, 1.45, .74, '#fff3e0', 'r')]): plush(x, y, z, k, c, e, R.uniform(-.3, .3))
    box(0, -.0, 2.85, 1.9, .08, .06, CHR, .01); tube([(.2, 0, 2.85), (.2, 0, 2.5)], .025, CHR); cyl(.2, 0, 2.38, .1, .14, CHR); [tube([(.2, 0, 2.4), (.2+math.cos(a)*.24, math.sin(a)*.24, 2.24), (.2+math.cos(a)*.16, math.sin(a)*.16, 2.02)], .022, CHR) for a in (.4, 2.5, 4.6)]
    box(0, -.84, 1.06, 1.88, .01, 1.88, glass(), 0); box(1.06, 0, 1.06, .01, 1.5, 1.88, glass(), 0)
    box(0, -1.05, .6, 1.2, .5, .36, MT, .05); box(0, -1.07, .95, 1.1, .42, .04, WH, .02, (.12, 0, 0)); tube([(-.3, -1.07, .97), (-.3, -1.07, 1.18)], .02, CHR); ball(-.3, -1.07, 1.22, .075, RD); cyl(.2, -1.07, .97, .07, .05, YL); cyl(.4, -1.07, .97, .07, .05, PK); box(.62, -.88, .14, .56, .06, .38, BLK, .03); lampglow(0, -.3, 2.75, 22, '#fff0d8')
with grp(off(.3)+3.2, .78, 0, -.03):   # 大头贴机
    box(0, .7, 0, 2.3, .14, 2.9, PK, .04); box(-1.08, 0, 0, .16, 1.5, 2.9, PK, .05); box(.72, 0, 0, .86, 1.5, 2.9, PK, .05); box(0, 0, 2.8, 2.36, 1.56, .3, PK, .07); box(0, 0, 0, 2.3, 1.5, .1, mat('#d96f98', .5), .03); box(-.2, .6, .1, 1.6, .04, 2.7, WH, 0); box(0, -.8, 2.84, 1.9, .05, .2, mat('#fff3c4', .4, emit=2.2), .03)
    v = []; n = 60
    for z in (.62, 2.78): v += [(-.98+i/n*.78, -.66+math.sin(i/n*34)*.05, z) for i in range(n+1)]
    obj(mesh('cu', v, [(i, i+1, n+2+i, n+1+i) for i in range(n)], mat('#f0668f', .85, 0, .0, .0, .04, sss=.1), True)).modifiers.new('s', 'SOLIDIFY').thickness = .015; tube([(-1.0, -.66, 2.78), (.3, -.66, 2.78)], .022, CHR)
    cyl(-.1, -.1, .1, .05, .5, CHR); cyl(-.1, -.1, .6, .24, .1, WH, b=.03); box(.72, -.77, 1.0, .5, .04, 1.55, WH, .02)
    for i, c in enumerate(['#ffd76b', '#9fd8f5', '#c9b2f5']): box(.72, -.8, 1.08+i*.49, .4, .02, .43, mat(c, .6), 0); [(ball(.72+s*.085, -.81, 1.24+i*.49, .085, mat(h_, .6), (1, .25, 1)), ball(.72+s*.085, -.82, 1.225+i*.49, .068, mat('#ffe0cc', .6), (1, .25, 1)), ball(.72+s*.085, -.81, 1.12+i*.49, .085, mat(t_, .6), (1, .2, .55))) for s, h_, t_ in ((-1, '#5a3d33', '#ff8fae'), (1, '#33323f', '#7fb0e8'))]
    box(.72, -.77, .5, .44, .06, .26, BLK, .03); box(.72, -.8, .56, .26, .05, .03, WH, 0)
    with grp(0, -.35, 3.1, 0, 1): [(box(s*.28, s*.03, .06, .56, .05, .72, WH, .03, (0, s*.24, 0)), box(s*.28+s*.02, s*.03-.035, .24, .42, .02, .46, mat(c, .6), .01, (0, s*.24, 0))) for s, c in ((-1, '#ff8fae'), (1, '#9fd8f5'))]; place(poly([(0, -.16), (.17, .02), (.16, .12), (.08, .16), (0, .09), (-.08, .16), (-.16, .12), (-.17, .02)], .06, RD), 0, -.1, .5)
    lampglow(-.3, 0, 2.5, 26, '#ffe6ea')
# ================= 花店 =================
Y2 = 10.4
with grp(off(Y2)-3.55, Y2, 0, .05):
    WL = mat('#fdeedd', .8, 0, .0, .0, .05, 2); box(0, 2.5, 0, 4.0, .12, 3.3, WL, .02); [box(s*1.94, 1.25, 0, .12, 2.5, 3.3, WL, .02) for s in (-1, 1)]; box(0, 1.25, 3.2, 4.3, 2.8, .22, CR, .05); box(0, 1.25, 0, 3.9, 2.5, .05, FL, 0); [box(x, 0, 0, .14, .14, 3.2, WH, .02) for x in (-1.93, 1.93)]; box(0, 0, 2.72, 4.0, .16, .5, WH, .03); box(0, 1.25, 3.42, 4.0, 2.4, .05, mat('#cfc8c4', .9), 0)
    awn(-2.15, 2.15, -.08, 3.0, 1.0, .5, mat('#f48aa8', .8, 0, .02, .002, .04, sss=.05), mat('#fffaf2', .8, 0, .02, .002, .04, sss=.05), 11)
    for z in (1.0, 1.75): box(-.3, 2.15, z, 3.0, .4, .06, WD, .01); [(cyl(-1.5+k*.5, 2.1, z+.06, .1, .2, R.choice([ZN, CR, PK]), .13), bunch(F, -1.5+k*.5, 2.1, z+.24, R.choice(['hyd', 'rose', 'peony']), ['#ff9fb4', '#ffe09a', '#ffffff', '#b79be8', '#ff7a7a'], .14, 6, .1, .6, 7, False)) for k in range(6)]
    box(1.2, 1.5, 0, 1.0, .6, .95, WD, .03); tube([(-.6, 1, 3.2), (-.6, 1, 2.75)], .012, IR); ball(-.6, 1, 2.65, .12, WARM); tube([(.8, 1, 3.2), (.8, 1, 2.75)], .012, IR); ball(.8, 1, 2.65, .12, WARM); lampglow(0, .9, 2.3, 60)
    with grp(-.1, -.06, 3.95, 0, 1.0): [ball(math.cos(a*pi/4)*.36, 0, math.sin(a*pi/4)*.36, .22, WH, (1, .35, 1)) for a in range(8)]; ball(0, -.08, 0, .24, YL, (1, .5, 1)); box(0, .1, -.75, .07, .07, .5, IR, .01)
    cs = [('peony', ['#ff8fb8', '#ffb3cf']), ('tulip', ['#ffb52e', '#ffd05a']), ('hyd', ['#b9a0ee', '#d3c3fa']), ('rose', ['#f2434f', '#ff6a6a']), ('daisy', ['#ffffff', '#fff6ea']), ('hyd', ['#8fbaf5', '#b5d2fb']), ('tulip', ['#ff6f91', '#ff9ab2']), ('rose', ['#ffc2a1', '#ffd8bf']), ('peony', ['#ffffff', '#fff0f3'])]
    for i, (k_, c) in enumerate(cs):
        row = i // 5; x = -1.75+(i % 5)*.72+row*.36; y = -.55-row*.62; z = .42 if row == 0 else 0
        if x > .95 and row == 0: continue
        obj(lathe([(0, 0), (.17, 0), (.24, .42), (.26, .44), (.235, .44)], ZN, 28), (x, y, z)); bunch(F, x, y, z+.4, k_, c, .34, 26 if k_ != 'hyd' else 12, .34, .88 if k_ != 'hyd' else 1.08, 26)
    box(-.68, -.55, 0, 2.9, .46, .4, WD, .02)
    for x, y, k_, c in [(-2.45, -.75, 'hyd', ['#ffa6c4', '#ffc4d8']), (2.35, -.5, 'daisy', ['#ffe06b', '#fff1a8'])]: obj(lathe([(0, 0), (.24, 0), (.32, .55), (.35, .57), (.31, .57)], CC, 30), (x, y, 0)); bunch(F, x, y, .52, k_, c, .4, 16 if k_ == 'hyd' else 30, .36, 1.05, 34)
    for i in range(330): t = R.random(); p = (R.uniform(-2.1, .0)*1.0, R.uniform(-.1, .5), 3.45+R.random()*.28) if i < 170 else (-2.05+R.gauss(0, .1), R.uniform(-.12, .1), 3.5-t*2.3); obj(F[R.choice(['leaf', 'leaf2'])], p, (R.uniform(.3, 1.6), R.uniform(-.9, .5), R.random()*6), R.uniform(.6, 1.0))
# ================= 文具店 =================
with grp(off(Y2)+1.75, Y2+.25, 0, -.04):
    box(0, 2.6, 0, 5.1, .14, 3.5, NV, .02); [box(s*2.5, 1.3, 0, .14, 2.6, 3.5, NV, .03) for s in (-1, 1)]; box(0, 0, 2.5, 5.1, .2, 1.05, NV, .04); box(0, 1.3, 3.42, 5.3, 2.95, .24, mat('#53566a', .7, 0, .02), .04); box(0, 1.3, 3.6, 4.9, 2.55, .08, mat('#6c7086', .9), 0); box(0, 1.3, 0, 5, 2.6, .05, FL, 0); box(0, 2.5, 0, 4.9, .04, 3.3, PAP, 0); [box(s*2.42, 1.3, 0, .04, 2.5, 3.3, PAP, 0) for s in (-1, 1)]
    [box(x, 0, 0, .12, .16, 2.5, IR, .02) for x in (-2.4, -.62, .72, 2.4)]; [box(x, 0, 0, w, .18, .4, NV, .02) for x, w in ((-1.5, 1.7), (1.55, 1.6))]; box(0, 0, 2.42, 4.9, .14, .1, IR, .01); [box(x, -.02, .4, w, .01, 2.0, glass(), 0) for x, w in ((-1.5, 1.65), (1.55, 1.55))]
    bk = ['#ff8f8f', '#ffd166', '#7fc8f8', '#b39ddb', '#8fd6a8', '#ffb3c6', '#fff3dd', '#ff9f68', '#5b8def']
    for x0, n in ((-2.25, 12), (.85, 11)):
        for z in (.45, .98, 1.5, 2.0):
            box(x0+.75, .5, z, 1.6, .42, .05, WD, .01); x = x0
            for k in range(n): w = R.uniform(.08, .15); R.random() < .92 and box(x+w/2, .46, z+.05, w*.92, .3, R.uniform(.26, .4), mat(R.choice(bk), .6), .01); x += w+.01
    box(.05, 1.7, 0, 1.3, .6, 1.0, WD, .03); [cyl(-.3+i*.3, 1.55, 1.0, .09, .2, mat(R.choice(bk), .5)) for i in range(3)]
    for x in (-1.4, 0, 1.5): ball(x, 1.1, 2.9, .13, WARM); lampglow(x, .9, 2.6, 46)
    with grp(.0, -.3, 3.06, 0, 1):
        L = [lathe([(0, 0), (.3, 0), (.3, 2.5), (0, 2.5)], YL, 6, False), lathe([(.3, 0), (.11, .5), (0, .5)], mat('#f6d9ae', .7), 6, False), lathe([(.11, 0), (0, .22)], BLK, 6, False), lathe([(.305, 0), (.305, .26)], CHR, 24), lathe([(.3, 0), (.3, .3), (.24, .4), (0, .42)], PK, 24)]; A = (0, -pi/2+.13, 0); d = Vector((-math.cos(.13), 0, -math.sin(.13)))
        for me, t in zip(L, (-1.25, 1.25, 1.53, -1.5, -1.5)): obj(me, d*t, A if me not in (L[4],) else (0, pi/2+.13, 0))
    with grp(2.0, -.62, 0, .1): [box(0, .1-z*.1, z, .95, .05, .5, WD, .02, (-.25, 0, 0)) for z in (.1, .66, 1.2)]; [box(s*.5, .12, 0, .07, .3, 1.75, WD, .02) for s in (-1, 1)]; [box(-.3+i*.3, .02-z*.1, z+.05, .24, .05, .36, mat(R.choice(bk), .6), .01, (-.25, 0, 0)) for i in range(3) for z in (.1, .66, 1.2)]
    with grp(-1.3, 1.5, 3.68): box(0, 0, 0, .95, .7, .7, WH, .05); [box(-.0, -.37, .12+i*.07, .62, .03, .035, CC2, .005) for i in range(7)]
    planter(-2.95, -.35, 1.15); box(-2.72, -.05, 2.0, .16, .2, .34, WARM, .03)
# ================= 圆楼：楼下服装店，楼上照相馆 =================
Y3 = 21.6; RR = 3.25
with grp(off(Y3)+.55, Y3):
    obj(lathe([(0, 0), (RR+.25, 0), (RR+.25, .16), (RR+.1, .2), (0, .2)], CR, 72)); obj(lathe([(0, 0), (RR, 0), (RR, .02), (0, .02)], FL, 72), (0, 0, .2)); arc(RR-.14, RR, .2, 3.0, 5, 175, CO); arc(RR-.2, RR-.15, .2, 3.0, 5, 175, mat('#fdf6ee', .8, 0, .02))
    for z, h in ((3.15, .55), (6.35, .52)): obj(lathe([(0, 0), (RR+.16, 0), (RR+.22, .05), (RR+.22, h-.05), (RR+.16, h), (RR-.1, h), (RR-.1, h-.18), (0, h-.18)], CR, 80), (0, 0, z))
    arc(RR-.14, RR, 3.7, 2.65, 5, 175, CR); arc(RR-.2, RR-.15, 3.7, 2.65, 5, 175, mat('#f4f1f0', .8)); obj(lathe([(0, 0), (RR-.05, 0), (RR-.05, .02), (0, .02)], FL, 72), (0, 0, 3.76))
    for a in range(-170, 0, 20): [cyl(*pol(RR-.06, a, z), .05, h, IR, b=.005, seg=10) for z, h in ((.2, 3.0), (3.7, 2.65))]
    for z, h in ((.22, 2.95), (3.75, 2.6)): v = [pol(RR-.05, -172+164*i/48, zz) for zz in (z, z+h) for i in range(49)]; obj(mesh('cg', v, [(i, i+1, i+50, i+49) for i in range(48)], glass(), True))
    arc(RR-.1, RR+.03, .2, .22, -178, -2, IR); arc(RR-.1, RR+.03, 3.72, .14, -178, -2, IR)
    dr = -72; p = pol(RR+.02, dr)
    with grp(p[0], p[1], .2, math.radians(dr+90)): box(0, 0, 0, 1.5, .2, 2.75, RD, .03); [(box(s*.35, -.1, .12, .6, .06, 2.45, RD, .02), box(s*.35, -.135, .5, .4, .02, 1.85, mat('#ffe2b0', .2, emit=.9), 0), cyl(s*.08, -.2, 1.1, .02, .45, mat('#e8b65c', .3, .9), seg=10, b=.003)) for s in (-1, 1)]
    for i in range(14):   # 弧形雨棚
        a0 = -166+i*5.4; v = []
        for k in range(7): q = k/6; v += [pol(RR+.1+q*.85, a0+u*5.4, 3.12-q*.45+math.sin(u*pi)*.02) for u in (0, .33, .66, 1)]
        for k in range(1, 5): q = k/4; hw = math.sqrt(1-q*q); v += [pol(RR+.96, a0+2.7+(u-.5)*5.4*hw, 2.67-q*.17) for u in (0, .33, .66, 1)]
        obj(mesh('ca', v, [(j*4+u, j*4+u+1, (j+1)*4+u+1, (j+1)*4+u) for j in range(10) for u in range(3)], mat('#f0766c', .8, 0, .0, .0, .04, sss=.05) if i % 2 == 0 else mat('#fffaf2', .8, 0, .0, .0, .04, sss=.05), True)).modifiers.new('s', 'SOLIDIFY').thickness = .03
    DR = [(-.14, 0), (-.3, -.1), (-.24, -.28), (-.17, -.27), (-.16, -.55), (-.42, -1.3), (.42, -1.3), (.16, -.55), (.17, -.27), (.24, -.28), (.3, -.1), (.14, 0), (0, -.1)]; SH = [(-.14, 0), (-.4, -.14), (-.46, -.5), (-.32, -.52), (-.28, -.34), (-.28, -.85), (.28, -.85), (.28, -.34), (.32, -.52), (.46, -.5), (.4, -.14), (.14, 0), (0, -.1)]
    for a, r_, cols in ((-140, 2.35, ['#ffd166', '#5b7fd1', '#ffffff', '#f7a8b8', '#8fd6a8', '#e8695e', '#c9b2f5']), (-18, 2.3, ['#f7a8b8', '#5b7fd1', '#fff3dd', '#e8695e', '#8fc7ee'])):
        p = pol(r_, a)
        with grp(p[0], p[1], .22, math.radians(a+90)): w = len(cols)*.13+.2; tube([(-w, 0, 0), (-w, 0, 2.0), (w, 0, 2.0), (w, 0, 0)], .03, CHR); [(place(poly(DR if i % 2 else SH, .1, mat(c, .85, 0, .0, .0, .05)), -w+.25+i*(2*w-.5)/(len(cols)-1), 0, 1.9, .9), tube([(-w+.25+i*(2*w-.5)/(len(cols)-1), 0, 1.86), (-w+.25+i*(2*w-.5)/(len(cols)-1), 0, 2.02)], .01, CHR, 1)) for i, c in enumerate(cols)]
    for a, r_, c in ((-45, 2.55, '#ffffff'), (-103, 2.5, '#f5a3b5')):
        p = pol(r_, a)
        with grp(p[0], p[1], .22, 0, 1.05): cyl(0, 0, 0, .36, .1, WD); cyl(0, 0, .1, .03, .9, WD, seg=12); obj(lathe([(.52, .55), (.5, .56), (.3, .95), (.155, 1.3), (.2, 1.5), (.21, 1.68), (.12, 1.8), (.06, 1.82)], mat(c, .8, 0, .0, .0, .04, sss=.1), 32)); cyl(0, 0, 1.8, .055, .2, CR, seg=16); ball(0, 0, 2.02, .07, WD); [ball(s*.2, 0, 1.64, .1, mat(c, .8, 0, .0, .0, .04, sss=.1), (1, .8, 1)) for s in (-1, 1)]; obj(lathe([(.162, 1.27), (.17, 1.3), (.162, 1.34)], RD, 24))
    for x, y in ((-1.3, -.6), (.9, -1), (0, .8)): ball(x, y, 2.85, .13, WARM); lampglow(x, y, 2.55, 75); ball(x, y, 6.0, .13, WARM); lampglow(x, y, 5.7, 62, '#fff0dc')
    with grp(.35, -1.55, 3.78, .35, .92):   # 楼上摄影棚
        [tube([(0, 0, 1.15), (math.sin(a)*.5, -math.cos(a)*.5, 0)], .032, IR) for a in (-.6, .6, pi)]; box(0, 0, 1.12, .5, .34, .38, BLK, .05); box(0, 0, 1.48, .2, .2, .1, BLK, .03); cyl(0, -.17, 1.31, .15, .3, BLK, rot=(pi/2, 0, 0)); cyl(0, -.46, 1.31, .12, .01, mat('#4a6fa0', .05, coat=1), rot=(pi/2, 0, 0))
    with grp(1.75, -1.15, 3.78, -.5, .95): tube([(0, 0, 0), (0, 0, 1.8)], .03, IR); [tube([(0, 0, .3), (math.sin(a)*.35, math.cos(a)*.35, 0)], .022, IR) for a in (0, 2, 4)]; box(0, -.1, 1.55, .85, .1, .7, mat('#fffaf0', .6, emit=2.0), .04, (.35, 0, .3)); box(0, 0, 1.5, .9, .12, .78, IR, .04, (.35, 0, .3))
    arc(2.2, 2.25, 3.8, 2.1, -165, -128, mat('#fdf4ea', .9)); planterpos = pol(2.55, -118); 
    with grp(planterpos[0], planterpos[1], 3.78, 0, .95): planter(0, 0, .9, .42)
    for a, c in ((60, '#9fd8f5'), (85, '#ffd76b'), (110, '#ff9ab2')): p = pol(RR-.25, a); 0
    with grp(-.1, -1.1, 6.7, .1, 1.18):   # 楼顶大相机
        box(0, 0, 0, 2.5, .2, .14, IR, .03); [box(s*.95, 0, -.02, .12, .5, .25, IR, .02) for s in (-1, 1)]; box(0, 0, .14, 2.3, .8, 1.25, RD, .12); box(0, 0, 1.12, 2.34, .84, .36, WH, .12); box(-.05, 0, 1.42, .8, .6, .26, WH, .08); cyl(-.82, 0, 1.46, .16, .12, CHR); cyl(.85, 0, 1.46, .2, .1, CHR); box(.8, -.43, 1.16, .4, .05, .2, mat('#fff3c4', .3, emit=1.5), .03)
        for r0, r1, d, m in ((.44, .6, .42, WH), (.34, .47, .5, BLK)): obj(lathe([(r0, 0), (r0, d-.03), (r0+.03, d), (r1-.03, d), (r1, d-.03), (r1, 0)], m, 48), (.05, -.36, .74), (pi/2, 0, 0))
        obj(lathe([(0, .12), (.2, .1), (.36, 0)], mat('#31435f', .05, 0, .0, .0, .0, coat=1), 40), (.05, -.66, .74), (pi/2, 0, 0)); ball(-.08, -.79, .9, .06, mat('#ffffff', .2, emit=1.5), (1, .4, .8))
    N = 15   # 绕着楼外墙上去的楼梯
    for i in range(N): a = -158-i*5.6; h = .25*(i+1); arc(RR+.28, RR+1.5, 0, h, a-5.7, a, CR, 4, .01); arc(RR+.24, RR+1.56, h, .05, a-5.8, a+.2, mat('#d9d2cf', .7), 4, .01)
    for r_ in (RR+1.5,): tube([pol(r_, -158-i*5.6-2.8, .25*(i+1)+1.0) for i in range(N)], .04, WH); [tube([pol(r_, -158-i*5.6-2.8, .25*(i+1)), pol(r_, -158-i*5.6-2.8, .25*(i+1)+1.0)], .025, WH) for i in range(N)]
    planter(*pol(RR+.6, -128)[:2], 1.25); planter(*pol(RR+.65, -38)[:2], 1.2)
    for i in range(150): a = R.uniform(-175, -140); q = R.random(); obj(F[R.choice(['leaf', 'leaf2'])], pol(RR+.24+R.random()*.06, a+R.gauss(0, 3), 6.9-q*q*1.6), (R.uniform(.4, 1.7), R.uniform(-.8, .5), R.random()*6), R.uniform(.7, 1.1))
# ================= 周围 =================
def bollard(x, y): cyl(x, y, 0, .11, .6, IR, seg=20); cyl(x, y, .6, .1, .2, WARM, seg=20); cyl(x, y, .8, .12, .06, IR, seg=20); lampglow(x, y-.25, .7, 7)
def rail(x, y, n, rz=0):
    with grp(x, y, 0, rz): [box(i*1.1, 0, 0, .1, .1, .75, IR, .02) for i in range(n+1)]; [box(n*.55, 0, z, n*1.1, .06, .07, IR, .015) for z in (.35, .64)]
def street(x, y, h=3.6): cyl(x, y, 0, .13, .3, IR, seg=16); tube([(x, y, .2), (x, y, h)], .05, IR); box(x, y, h, .36, .36, .46, WARM, .04); obj(lathe([(.32, 0), (.06, .2), (0, .24)], IR, 4, False), (x, y, h+.46), (0, 0, pi/4)); lampglow(x, y-.4, h, 30)
for x in (-5.9, 4.9): street(x, -1.3, 3.3)
rail(-5.5, -1.75, 2); rail(3.0, -1.75, 2); bush(-4.4, -1.45, .25, 1.0); bush(-3.4, -1.45, .25, .9); bush(3.6, -1.45, .25, 1.0); bush(4.6, -1.45, .25, .95)
for x in (-2.4, 2.3): bollard(x, -1.5)
for y, xs in ((7.4, (-5.0, 4.4)), (17.0, (-2.6, 2.6))): [bollard(x+off(y), y) for x in xs]
def bench(x, y, rz):
    with grp(x, y, 0, rz): [box(0, -.2+i*.17, .42, 1.6, .14, .06, WD, .02) for i in range(3)]; [box(0, .24, .6+i*.18, 1.6, .05, .13, WD, .02) for i in range(2)]; [box(s*.65, 0, 0, .07, .45, .42, IR, .01) for s in (-1, 1)]
bench(off(7)-.2, 7.4, .0); planter(off(7)-1.5, 7.3, 1.2); bench(off(17)+4.0, 17.2, -.5)
def bldg(x, y, w, d, h, c, seed):
    m = mat(c, .85, 0, .0, .0, .06); box(x, y, 0, w, d, h, m, .05); box(x, y, h, w+.16, d+.16, .25, CC2, .04); box(x, y, h+.2, w-.3, d-.3, .08, mat('#76788c', .9), 0); rr = random.Random(seed)
    for i in range(int(w/1.15)):
        for j in range(int(h/1.7)): xx = x-w/2+.65+i*1.15; zz = h-1.5-j*1.6; zz > .3 and (box(xx, y-d/2-.02, zz, .74, .08, .95, IR, .02), box(xx, y-d/2-.05, zz+.07, .6, .06, .81, mat('#ffe2a0', .5, emit=1.4) if rr.random() < .5 else mat('#8fa3bf', .2), 0))
    if rr.random() < .8: box(x+w*.2, y-.3, h+.28, .9, .7, .6, WH, .04)
for i, (x, y, w, d, h, c) in enumerate([(-7.4, 24.5, 4.2, 4, 6.2, '#c9c4cf'), (-2.4, 27.5, 4.6, 4, 7.2, '#aeb0c6'), (2.6, 26.6, 4.2, 4, 5.6, '#d6ccd0'), (7.3, 24.8, 4.2, 4, 7.0, '#b7b8cc'), (11.4, 20, 4, 4, 5.4, '#b3adbb'), (-11, 17.5, 4, 4.4, 5.2, '#b3adbb'), (7.9, 15.6, 3.6, 4, 4.3, '#a09fb4'), (-7, 32, 6, 4, 8, '#a09fb4'), (1, 33, 7, 4, 8.4, '#aeaec2'), (8, 32, 6, 4, 8, '#8f90a8')]): bldg(x+off(y+2.6), y+2.6, w, d, h, c, i)
for x, y, k, t, h in [(-5.5, 17.0, 1.3, G_, 2.2), (5.3, 18.6, 1.3, Y_, 2.3), (5.9, 23.5, 1.6, G_, 2.8), (-5.9, 24.5, 1.5, Y_, 3.2), (-7.1, 13.2, 1.1, Y_, 2.3), (6.5, 12.6, 1.15, G_, 2.2), (6.9, 5.8, 1.1, Y_, 2.2), (-6.9, 6.4, 1.0, G_, 1.9), (2.6, 27, 1.5, G_, 3.0), (-3.0, 27.4, 1.4, G_, 3.2), (6, 28, 1.4, Y_, 3.4)]: tree(x+off(y), y, k, t, h)
tree(off(-7)-6.2, -7.6, 1.35, Y_, .9); tree(off(-7)+6.3, -7.3, 1.4, Y_, .8)
# 光
light('SUN', (0, 0, 0), 5.6, '#ffe6c6', .04, (math.radians(52), 0, math.radians(-35)))
W, H, S = (540, 1170, 20) if Q else (1080, 2340, 40)
setup(W, H, S, (math.sin(PSI)*math.cos(EL), -math.cos(PSI)*math.cos(EL), math.sin(EL)), (off(15.8), 15.8, 0), 12.3, ('#cdd7f7', 1.15), '#a9a8ba', '/home/claude/bl/town_q.png' if Q else '/home/claude/bl/town.png')
c = bpy.context.scene.camera; c.data.type = 'ORTHO'; c.data.sensor_fit = 'HORIZONTAL'; c.data.ortho_scale = 12.3; c.data.clip_end = 300; c.location = Vector((off(15.8), 15.8, 0))+Vector((math.sin(PSI)*math.cos(EL), -math.cos(PSI)*math.cos(EL), math.sin(EL)))*70
bpy.context.scene.render.film_transparent = False; bpy.context.scene.view_settings.exposure = .62; print('objs', len(bpy.data.objects)); render()
