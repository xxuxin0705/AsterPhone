t=open('town.py').read().replace('import lib\n','import lib\nfrom cat3 import *\n',1); f=open('flower.py').read()
def sl(s,a,b): i=s.index(a); return s[i:s.index(b,i)]
head=t[:t.index("# ---- 地面 ----")]
for a,b in [("RD = mat('#e04a44'","RD = mat('#f2453d'"),("NV = mat('#2f4f9e'","NV = mat('#2a63e0'"),("PK = mat('#f58fb4'","PK = mat('#ff86b8'"),("MT = mat('#6fcfb0'","MT = mat('#3ecfb2'"),("YL = mat('#ffc933'","YL = mat('#ffcb1f'"),("WD = mat('#b98253'","WD = mat('#c98646'"),("IR = mat('#2c2e3a'","IR = mat('#4a4560'"),("CR = mat('#f6ead8'","CR = mat('#fff1d8'"),
  ("YG = ['#fff03c', '#fff56e', '#ffe327', '#f2c81c']","YG = ['#ffe02e', '#ffec62', '#ffd012', '#f5b50c']"),("GN = ['#62b257', '#82c865', '#4b9a50', '#3a7c43']","GN = ['#5fc04a', '#86d65a', '#3fa64c', '#2e8a48']"),
  ("blobs(1), 520, .115)","blobs(1), 330, .16)"),("blobs(1), 560, .1)","blobs(1), 340, .155)")]: assert a in head,a; head=head.replace(a,b)
word=sl(f,"def word(","word('Flower'")
gacha=sl(t,"with grp(off(.3)-3.15","def plush"); plush=sl(t,"def plush","with grp(off(.3)+.05"); claw=sl(t,"with grp(off(.3)+.05","with grp(off(.3)+3.2"); booth=sl(t,"with grp(off(.3)+3.2","# ================= 花店")
import re
gacha=re.sub(r"with grp\(.*?\):","with grp(1.95, -1.05, 0, .0, 1.05):",gacha,count=1); claw=re.sub(r"with grp\(.*?\):","with grp(4.15, -1.0, 0, -.1, 1.02):",claw,count=1); 
BOOTH = r'''
LY = mat('#ffeb9c', .45, 0, .02, .003, .02, coat=.2); LY2 = mat('#ffd95a', .45, 0, .02, .003, .02); BRN = mat('#8a5a3c', .6, 0, .02); CRM2 = mat('#fffaf0', .5, 0, .01)
def paw(x, y, z, k, m): ball(x, y, z, .09*k, m, (1.1, .25, .9)); [ball(x+dx*k, y, z+dz*k, .04*k, m, (1, .3, 1.1)) for dx, dz in ((-.1, .07), (-.035, .13), (.035, .13), (.1, .07))]
with grp(-.35, -1.0, 0, .1, 1.05):
    box(0, .7, .08, 2.5, .14, 2.85, LY, .04); box(-.83, 0, .08, .84, 1.5, 2.85, LY, .06); box(1.02, 0, .08, .46, 1.5, 2.85, LY, .06); box(0, 0, 2.72, 2.56, 1.58, .46, CRM2, .1); box(0, 0, 0, 2.5, 1.5, .12, BRN, .03); box(.2, .6, .12, 1.3, .04, 2.6, CRM2, 0)
    scatter([(-1.17+a*.17+(b % 2)*.085, -.752, .22+b*.15) for a in range(5) for b in range(17) if -1.17+a*.17+(b % 2)*.085 < -.46], ball(0, 0, 0, .026, LY2, (1, .25, 1)))
    text('大头贴', .0, -.82, 2.95, .86, BRN, SANS, ex=.006).data.bevel_depth = 0; paw(-.98, -.8, 2.93, .9, mat('#ff9cc4', .5)); paw(.98, -.8, 2.93, .9, mat('#ff9cc4', .5))
    box(-.83, -.77, 1.28, .66, .05, 1.2, BRN, .06); box(-.83, -.8, 1.35, .55, .03, 1.06, mat('#bfe9ff', .3, emit=.35), .03); [box(-.83+sx*.13, -.82, 1.42+j*.32, .21, .015, .26, mat(c, .5), .01) for j in range(3) for sx, c in ((-1, ['#ffb3d1', '#ffe08a', '#b9e5b0'][j]), (1, ['#fff6d8', '#c7b6ff', '#ff9c8a'][j]))]; [ball(-1.0+i*.17, -.79, 1.14, .05, mat(c, .4, coat=.3), (1, .6, 1)) for i, c in enumerate(['#ff6fa3', '#ffcb1f', '#3fa9ff'])]
    box(-.83, -.77, .5, .6, .05, .44, CRM2, .05); box(-.83, -.8, .7, .42, .03, .1, IR, .02); box(-.83, -.84, .6, .2, .1, .02, WH, 0)
    v = []; n = 60
    for z in (.95, 2.74): v += [(-.38+i/n*1.14, -.62+math.sin(i/n*40)*.045, z) for i in range(n+1)]
    obj(mesh('cu', v, [(i, i+1, n+2+i, n+1+i) for i in range(n)], mat('#fff3c4', .8, 0, .0, .0, .03, sss=.1), True)).modifiers.new('s', 'SOLIDIFY').thickness = .015
    ball(.19, -.7, 1.9, .2, mat('#ffb35c', .6), (1.1, .2, .95)); [place(poly([(-.08, 0), (.08, 0), (0, .15)], .05, mat('#ffb35c', .6), .01), .19+q*.13, -.7, 2.02, 0, 0, q*.25) for q in (-1, 1)]
    cyl(.2, -.1, .12, .05, .45, CHR); cyl(.2, -.1, .56, .26, .1, mat('#ff9cc4', .6), b=.03)
    for i, c in enumerate(['#ffd1e3', '#c9ecff', '#ffe08a', '#d9ccff']):
        z = .5+i*.56; box(1.02, -.77, z, .36, .03, .48, WH, .02); box(1.02, -.79, z+.05, .3, .02, .38, mat(c, .6), 0)
        for q, h_ in ((-1, '#5a3d33'), (1, '#33323f')): ball(1.02+q*.065, -.8, z+.24, .07, mat(h_, .6), (1, .25, 1)); ball(1.02+q*.065, -.81, z+.225, .055, mat('#ffe0cc', .6), (1, .25, 1)); ball(1.02+q*.065, -.8, z+.12, .07, mat(['#ff8fae', '#7fb0e8'][(i+q) % 2], .6), (1, .2, .5))
    for q in (-1, 1): place(poly([(-.3, 0), (.3, 0), (q*.1, .52)], .26, LY, .06), q*.86, -.1, 3.16); place(poly([(-.16, 0), (.16, 0), (q*.055, .29)], .06, mat('#ff9cc4', .6), .02), q*.86, -.24, 3.22)
    BW = mat('#ff7fae', .6, 0, .0, .0, .03); [ball(s*.2, -.5, 3.3, .17, BW, (1.15, .5, .8)) for s in (-1, 1)]; ball(0, -.55, 3.3, .085, BW); [ball(-1.05+i*.3, -.8, 2.78, .035, mat('#fff3c4', .4, emit=2.5)) for i in range(8)]
'''
CATS = r'''
def cearm(x, y, z, k, m, inn, rx=0):
    for q in (-1, 1): place(poly([(-.1*k, 0), (.1*k, 0), (q*.03*k, .2*k)], .07*k, m, .02*k), x+q*.15*k, y, z, 0, rx, q*.22); place(poly([(-.05*k, 0), (.05*k, 0), (q*.015*k, .11*k)], .02*k, inn, .005), x+q*.15*k, y-.04*k, z+.03*k, 0, rx, q*.22)
def cat_sleep(x, y, z, rz, k, c, c2):   # 揣着手趴着睡
    m, m2, pk, ln = mat(c, .85, 0, .0, .0, .04, sss=.1), mat(c2, .85, 0, .0, .0, .04, sss=.1), mat('#ff9db5', .6), mat('#5b4038', .6)
    with grp(x, y, z, rz, k):
        ball(.1, .05, .27, .36, m, (1.45, .9, .76)); ball(.3, .06, .42, .2, m2, (1.3, 1.25, .55)); ball(-.05, .12, .46, .13, m2, (1.3, 1.3, .6)); ball(-.42, -.1, .31, .27, m, (1.08, .95, .9)); ball(-.3, -.1, .47, .15, m2, (1.1, 1.0, .55)); cearm(-.42, -.08, .48, 1.0, m2, pk)
        for q in (-1, 1): tube([(-.42+q*.11-.05, -.345, .315), (-.42+q*.11, -.36, .285), (-.42+q*.11+.05, -.345, .315)], .011, ln, 2); ball(-.42+q*.17, -.315, .25, .035, pk, (1.2, .4, .8)); ball(-.42+q*.12, -.3, .07, .08, m, (1.1, 1.4, .8))
        ball(-.42, -.36, .262, .022, pk, (1.3, .7, .9)); tube([(.55, .1, .2), (.68, -.12, .1), (.45, -.36, .08), (.12, -.4, .08)], .065, m2, 4); ball(.12, -.4, .08, .065, m)
def yarn(x, y, z, r_, c, trail):
    m = mat(c, .9, 0, .0, .0, .05); m2 = mat(c, .7, 0, .0, .0, .0); ball(x, y, z+r_, r_*.96, m); q = Vector((x, y, z+r_))
    for i in range(16): M = Euler((R.random()*6, R.random()*6, R.random()*6)).to_matrix(); tube([tuple(q+M @ Vector((math.cos(a*pi/8)*r_, math.sin(a*pi/8)*r_, 0))) for a in range(18)], r_*.075, m2, 2)
    tube(trail, r_*.09, m2, 2)
def cat_play(x, y, z, rz, k, c, c2):   # 坐着伸爪子够毛线
    m, m2, pk, ln = mat(c, .85, 0, .0, .0, .04, sss=.1), mat(c2, .85, 0, .0, .0, .04, sss=.1), mat('#ff9db5', .6), mat('#3d3038', .3)
    with grp(x, y, z, rz, k):
        ball(.12, .1, .33, .31, m, (1.0, .95, 1.1)); ball(.2, .17, .45, .22, m2, (1.1, 1.05, 1.1)); ball(-.05, -.06, .74, .28, m, (1.1, .95, .92)); ball(.05, -.07, .88, .17, m2, (1.15, 1.1, .7)); ball(-.2, .0, .88, .11, m2, (1, 1.2, .8)); cearm(-.05, -.04, .92, 1.05, m2, pk)
        for q in (-1, 1): ball(-.05+q*.12, -.315, .76, .042, ln, (.9, .5, 1.15)); ball(-.05+q*.12+.012, -.338, .782, .013, mat('#ffffff', .3, emit=.5)); ball(-.05+q*.19, -.28, .67, .035, pk, (1.2, .4, .8))
        ball(-.05, -.335, .695, .022, pk, (1.3, .7, .9)); [tube([(-.05, -.34, .68), (-.05+q*.035, -.34, .655), (-.05+q*.07, -.33, .67)], .009, ln, 2) for q in (-1, 1)]
        tube([(-.02, -.1, .42), (-.22, -.24, .42), (-.42, -.3, .46)], .07, m, 4); ball(-.43, -.3, .46, .085, m); tube([(.05, -.14, .35), (.0, -.22, .15), (-.02, -.25, .06)], .07, m, 4); ball(-.02, -.28, .06, .085, m, (1, 1.3, .8)); ball(.3, -.16, .09, .12, m, (.9, 1.6, .75)); tube([(.35, .25, .12), (.66, .2, .2), (.72, .1, .55), (.58, .06, .78)], .06, m2, 4); ball(.58, .06, .78, .065, m)
'''
claw=claw.replace('MT','CP').replace('#d6f3ea','#ffe3f0').replace(', PK)',', YL)')
body=r'''
CP = mat('#ff9fcb', .4, 0, .03, .003, .04, coat=.25)
PKT = ['#ff9ccb', '#ffb5d8', '#ff82bd', '#ef64a6']; TP = [crown('tp', PKT, blobs(1), 340, .15) for _ in range(2)]; P_ = (TP, PKT[3])
def crown2(cols, blobs, n, ls):   # 一片片带弧度的圆叶子
    v = []; f = []; mi = []; SP = [(0, -1, 0), (.55, -.45, .12), (.62, .15, .14), (.36, .68, .06), (0, 1.1, -.12), (-.36, .68, .06), (-.62, .15, .14), (-.55, -.45, .12)]
    for bx, by, bz, br in blobs:
        for i in range(int(n*br*br)):
            d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(); p = Vector((bx, by, bz))+d*br*R.uniform(.84, 1.06); q = (d+Vector((R.gauss(0, .4), R.gauss(0, .4), R.gauss(0, .4)+.3))).to_track_quat('Z', 'Y'); s = ls*R.uniform(.7, 1.25); a = R.random()*6.3; ca, sa = math.cos(a), math.sin(a); b = len(v)
            v += [tuple(p+q @ Vector(((x*ca-y*sa)*s, (x*sa+y*ca)*s, z*s*1.6))) for x, y, z in SP+[(0, .05, 0)]]; f += [(b+8, b+k, b+(k+1) % 8) for k in range(8)]; c = R.choice((0, 0, 1, 1, 2)) if d.z > -.25 else 3; mi += [c]*8
    me = mesh('big', v, f, None, True); [me.materials.append(mat(c, .55, 0, .05, .006, .10, sss=.08)) for c in cols]; me.polygons.foreach_set('material_index', mi); return me
BIG = {id(k): [crown2(c, blobs(1, 13), 1500, .082) for _ in range(2)] for k, c in ((TP, PKT), (TY, YG), (TG, GN))}
_tree = tree
def tree(x, y, k, kind, h=2.2, z=0): _tree(x, y, k, (BIG[id(kind[0])], kind[1]), h, z)
DW = mat('#8a4b2c', .55, 0, .14, .006, .14, 9, bump=.12); LW = mat('#e6b673', .55, 0, .10, .006, .12, 9, bump=.1); BL = mat('#2f6ff0', .4, 0, .03, .003, .03, coat=.2); BL2 = mat('#1f52c4', .45, 0, .04, .003, .04); LIL = mat('#b9a7f0', .6, 0, .05, .004, .05); OR = mat('#ff9a2e', .5, 0, .03, .003, .04); GR2 = mat('#2fae7a', .5, 0, .03, .003, .04); SKYG = mat('#a8e4ee', .25, 0, .0, .0, .05, 1.5, emit=.25); RT = mat('#f0604c', .6, 0, .09, .006, .06)
def tiles(x0, x1, y, z0, z1, tw, th, cols, holes=(), m2='#e9dff0', b=.03):
    nx = round((x1-x0)/tw); nz = round((z1-z0)/th); tw = (x1-x0)/nx; th = (z1-z0)/nz; by = {}
    for i in range(nx):
        for j in range(nz):
            x = x0+(i+.5)*tw; z = z0+(j+.5)*th
            if not any(a-tw*.3 < x < c+tw*.3 and d-th*.3 < z < e+th*.3 for a, c, d, e in holes): by.setdefault(R.choice(cols), []).append((x, y, z))
    scatter([(a, b_+.1, c) for p in by.values() for a, b_, c in p], box(0, 0, -th/2, tw*1.01, .14, th*1.01, mat(m2, .8, 0, .0, .0, .02), 0))
    for c, p in by.items(): o = box(0, 0, -th/2+.0, tw*.94, .1, th*.94, mat(c, .32, 0, .05, .004, .03, coat=.25), b); scatter(p, o)
def planks(x0, x1, y, z0, z1, n, m, d=.08): w = (x1-x0)/n; [box(x0+(i+.5)*w, y, z0, w*.95, d, z1-z0, m, .02) for i in range(n)]
def window(x, y, z, w, h, fr, nx=2, nz=2, pane=None): box(x, y+.06, z, w, .06, h, pane or SKYG, 0); [box(x+s*(w/2), y, z-.08, .14, .2, h+.16, fr, .03) for s in (-1, 1)]; [box(x, y, zz, w+.28, .22, .14, fr, .03) for zz in (z-.1, z+h-.04)]; [box(x-w/2+w*i/nx, y, z, .07, .12, h, fr, .015) for i in range(1, nx)]; [box(x, y+.006, z+h*i/nz-.03, w, .12, .07, fr, .015) for i in range(1, nz)]; curt(x, y, z, w, h); w > 1.3 and winbox(x, y, z, w)
def curt(x, y, z, w, h):
    for q in (-1, 1):
        a, b = x+q*w*.5, x+q*w*.2; n = 24; v = [(a+(b-a)*i/n*(1 if zz > z+h*.5 else .62), y+.005+math.sin(i/n*22)*.012, zz) for zz in (z, z+h*.35, z+h) for i in range(n+1)]; obj(mesh('ct', v, [(r_*(n+1)+i, r_*(n+1)+i+1, (r_+1)*(n+1)+i+1, (r_+1)*(n+1)+i) for r_ in range(2) for i in range(n)], mat('#fffaf0', .8, 0, .0, .0, .03, emit=.06), True))
def winbox(x, y, z, w): box(x, y-.24, z-.3, w+.1, .3, .26, WD, .04); [bunch(F, x-w/2+(i+.5)*w/6, y-.26, z-.06, R.choice(['blossom', 'daisy']), [c], .13, 9, .1, .8, 9, False) for i, c in enumerate(['#ff7fb5', '#ffffff', '#ffd23f', '#ff9cc4', '#ffffff', '#ff7f6b'])]
def goose(x, y, z): tube([(x, y+.3, z), (x, y-.1, z+.28), (x, y-.34, z+.1)], .022, IR); obj(lathe([(.03, .12), (.06, .1), (.15, 0), (.13, 0), (.05, .08)], IR, 20), (x, y-.34, z-.02)); ball(x, y-.34, z, .05, mat('#fff0c8', .4, emit=3))
def lattice(x0, x1, y, z, h, m):
    [box((x0+x1)/2, y, zz, x1-x0, .13, .11, m, .04) for zz in (z, z+h)]; n = round((x1-x0)/.42); w = (x1-x0)/n; [box(x0+i*w, y, z, .1, .12, h, m, .03) for i in range(n+1) if i % 3 == 0 or i == n]; L = math.hypot(w, h)
    for i in range(n): [box(x0+(i+.5)*w, y, z+h/2-.02+.05, L, .045, .05, m, .01, (0, s*math.atan2(h, w), 0)) for s in (-1, 1)]
def rope(x0, x1, y, n=3):   # 蓝白栏杆
    w = (x1-x0)/n
    for i in range(n+1): cyl(x0+i*w, y, 0, .1, 1.05, BL, seg=18, b=.03); ball(x0+i*w, y, 1.1, .13, BL)
    for z in (.9, .22): tube([(x0, y, z), (x1, y, z)], .055, BL)
    for z in (.45, .67): tube([(x0, y, z), (x1, y, z)], .035, WH); 
    for i in range(n):
        for k in (1, 2, 3): xx = x0+(i+k/4)*w; tube([(xx, y, .22), (xx, y, .9)], .032, WH); [ball(xx, y, z, .062, WH) for z in (.45, .67)]
def eave(x0, x1, y, z, d, m, n=None, rise=.5):
    n = n or round((x1-x0)/.42); w = (x1-x0)/n; an = math.atan2(rise, d); L = math.hypot(rise, d)+.1
    for i in range(n+1): o = cyl(0, 0, 0, w*.5, L, m, seg=14, b=.04); o.location = (x0+i*w, y-d, z); o.rotation_euler = (-(pi/2-an), 0, 0)
    box((x0+x1)/2, y-d*.5, z+rise*.5-.14, x1-x0+w, L, .1, m, .02, (an, 0, 0)); box((x0+x1)/2, y-d-.02, z-.14, x1-x0+w, .12, .14, CR, .03)
def awn2(x0, x1, y, z, c1, c2, n, d=1.15, drop=.62): awn(x0, x1, y, z, d, drop, mat(c1, .7, 0, .0, .0, .03, sss=.05), mat(c2, .7, 0, .0, .0, .03, sss=.05), n); [tube([(x, y-.05, z-.9), (x, y-d+.1, z-drop+.02)], .03, WH) for x in (x0+.12, x1-.12)]
def bucketf(x, y, k_, c, z=0, m=None, k=1, r=.32): obj(lathe([(0, 0), (.19*k, 0), (.27*k, .44*k), (.3*k, .47*k), (.26*k, .47*k)], m or R.choice([ZN, BL, CR, OR]), 28), (x, y, z)); bunch(F, x, y, z+.44*k, k_, c, r*k, 24 if k_ != 'hyd' else 11, .32*k, (.86 if k_ != 'hyd' else 1.05)*k, 24)
def leafpot(x, y, k=1, m=None, n=11): obj(lathe([(0, 0), (.2*k, 0), (.3*k, .42*k), (.34*k, .44*k), (.34*k, .52*k), (.28*k, .52*k)], m or OR, 28), (x, y, 0)); [obj(F['leaf'], (x, y, .5*k), (R.uniform(-.5, .5), -R.uniform(.5, 1.15), i*2.4), 3.6*k*R.uniform(.8, 1.15)) for i in range(n)]
def crate(x, y, z, m, fr): box(x, y, z, .8, .55, .34, m, .04); [ball(x-.28+i*.19, y-.12+j*.24, z+.37, .115, mat(fr, .45, 0, .0, .0, .0, sss=.1)) for i in range(4) for j in range(2)]
def sandwich(x, y, rz, bg, t, tc):
    with grp(x, y, 0, rz): box(0, 0, .06, .8, .07, 1.15, WD, .03, (-.14, 0, 0)); box(0, -.05, .18, .64, .04, .9, mat(bg, .7), .02, (-.14, 0, 0)); o = text(t, 0, -.16, .68, .5, mat(tc, .6, emit=.1), SANS, (pi/2-.14, 0, 0), .006)
SANS = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'; HW = '/home/claude/bl/f/pacifico.ttf'
def signword(w, x, y, z, size, m): word(w, x, y, z, size, m, HW)
def vines(x0, x1, y, z, drop, n):
    for i in range(n): t = R.random(); q = R.random(); x = x0+(x1-x0)*t; obj(F[R.choice(['leaf', 'leaf2', 'leaf2'])], (x, y-R.random()*.14, z-q*drop*(.45+.55*abs(math.sin(x*3.1)))), (1.57+R.uniform(-.7, .4), R.uniform(-.8, .8), 1.57+R.uniform(-1, 1)), R.uniform(.9, 1.4))
# ---- 地面 ----
scatter([(-16+i*1.0+(j % 2)*.5, -3.3+j*.62, -.1) for i in range(33) for j in range(7)], box(0, 0, 0, .97, .595, .1, mat('#eee2e6', .75, 0, .05, .006, .05, 4), .02)); box(0, 3, -.22, 60, 14, .18, mat('#d9c9d6', .8), 0)
scatter([(-16+i*.6, -2.72, -.09) for i in range(54)], box(0, 0, 0, .58, .6, .115, mat('#ffe06a', .7, 0, .04, .004, .04), .02)); box(0, -3.78, -.22, 60, .32, .26, mat('#fbf3ee', .7, 0, .03), .05); box(0, -12, -.4, 60, 16.2, .2, mat('#8b87a0', .9, 0, .0, .0, .05, 9), 0)
[box(-15+i*1.5, -3.78, .0, .03, .33, .045, mat('#d9cfd8', .8), 0) for i in range(21)]; box(0, -4.3, -.205, 60, .1, .012, WH, 0)
cyl(5.2, -5.3, -.2, .55, .02, mat('#7a7690', .6, .3), seg=48); [obj(lathe([(r0, 0), (r0+.04, .0), (r0+.04, .015), (r0, .015)], mat('#a9a5bd', .5, .3), 48), (5.2, -5.3, -.18)) for r0 in (.15, .3, .45)]
for i in range(130): x = R.uniform(-13, 13); obj(F['blossom'], (x, R.uniform(-3.4, -1.3), .03), (R.uniform(-.3, .3), R.uniform(-.3, .3), R.random()*6), R.uniform(.45, .75), rgb(R.choice(['#ff9cc4', '#ffc4dc', '#ffe14d'])))
for x0, x1, y in ((-5.9, -5.45, -.1), (5.9, 6.3, -.1), (12.7, 13.3, -.15), (-12.9, -12.3, -.1)): [obj(F['leaf2'], (R.uniform(x0, x1), y+R.uniform(-.12, .1), .02), (R.uniform(-.3, .3), R.uniform(-1.4, -.7), R.random()*6), R.uniform(.8, 1.3)) for _ in range(26)]
for i in range(6): box(-4.9+i*.95, -6.6, -.205, .55, 4.4, .012, WH, 0)
# ================= 左楼：楼下花店，楼上照相馆 =================
X0, X1 = -12.3, -5.6
box((X0+X1)/2, 3.9, 0, X1-X0, .2, 7.6, CR, 0); [box(x, 2, 0, .2, 4, 7.6, mat('#ffe3b0', .7, 0, .0, .0, .04), .02) for x in (X0+.1, X1-.1)]
scatter([(X1+.02, .25+i*.5+(j % 2)*.25, .1+j*.31) for i in range(8) for j in range(25) if .25+i*.5+(j % 2)*.25 < 3.8], box(0, 0, 0, .08, .47, .28, mat('#ffc65c', .35, 0, .08, .006, .03, coat=.25), .03))
box(-8.95, 2, 0, 6.5, 4, .05, LW, 0); box(-8.95, 2, 3.75, 6.7, 4.1, .2, CR, .03); [box(x, 0, 0, .26, .26, 3.75, DW, .05) for x in (-12.15, -8.3, -5.75)]; box(-8.95, .0, 3.3, 6.6, .3, .5, DW, .05)
box(-10.25, 3.7, .05, 3.8, .1, 3.5, mat('#ffe9c9', .8, emit=.25), 0); box(-7.0, 3.7, .05, 2.6, .1, 3.5, mat('#ffe9c9', .8, emit=.25), 0)
for z in (1.1, 1.95, 2.75): box(-10.2, 3.3, z, 3.6, .5, .08, WD, .02); [bucketf(-11.7+i*.6, 3.25, R.choice(['rose', 'hyd', 'peony']), R.choice([['#ff8fb8'], ['#ffd23f'], ['#b79bf5'], ['#ffffff'], ['#ff6b6b']]), z+.08, R.choice([CR, BL, OR]), .55) for i in range(6)]
[box(-7.0+s*.58, .05, .05, 1.1, .1, 3.15, GR2, .04) for s in (-1, 1)]; [box(-7.0+s*.58, .0, 1.1, .78, .1, 1.85, SKYG, .02) for s in (-1, 1)]; [box(-7.0+s*.58, -.03, 2.0, .8, .05, .06, GR2, .01) for s in (-1, 1)]; [box(-7.0+s*.12, -.06, 1.3, .05, .08, .5, YL, .02) for s in (-1, 1)]
awn2(-12.3, -5.7, -.12, 3.55, '#ff8db4', '#fff4dc', 15)
with grp(-10.35, -1.36, 4.42, .04, .98): box(0, 0, -.3, 2.9, .14, .95, mat('#fff4dc', .6), .12); box(0, .03, -.36, 3.06, .1, 1.07, GR2, .15); signword('Flower', -.25, -.1, -.12, 1.15, mat('#ff6fa3', .4, emit=.1)); [ball(1.05+math.cos(a*pi/3)*.17, -.1, .16+math.sin(a*pi/3)*.17, .12, mat('#ff9cc4', .5), (1, .4, 1)) for a in range(6)]; ball(1.05, -.14, .16, .12, YL, (1, .5, 1))
cs = [('peony', ['#ff7fb5', '#ffa9cd']), ('tulip', ['#ffb61e', '#ffd34d']), ('hyd', ['#a98bf5', '#c9b4ff']), ('rose', ['#ff4a55', '#ff7377']), ('daisy', ['#ffffff']), ('hyd', ['#6fb2ff', '#a3cfff']), ('tulip', ['#ff6b9a', '#ff9dbd']), ('rose', ['#ffb08a', '#ffcfb3']), ('peony', ['#ffffff', '#ffeaf2']), ('daisy', ['#ffe14d']), ('rose', ['#ff8ad0', '#ffb3e0'])]
[box(-10.35, -.6-i*.5, 0, 3.7, .5, [.8, .4][i], LW, .04) for i in range(2)]
for i, (k_, c) in enumerate(cs):
    row = [0]*4+[1]*4+[2]*3; r_ = row[i]; n = [0, 4, 8][r_]; bucketf(-11.75+(i-n)*.92+r_*.12, -.6-r_*.52, k_, c, [.8, .4, 0][r_])
for x in (-11.3, -9.3): tube([(x, -1.05, 3.0), (x, -1.05, 2.55)], .015, WH); ball(x, -1.05, 2.42, .2, DW, (1, 1, .75)); bunch(F, x, -1.05, 2.45, 'blossom', ['#ff9cc4', '#ffffff'], .28, 20, .08, .9, 26, False); vines(x-.3, x+.3, -1.0, 2.45, .7, 26)
bucketf(-5.95, -.75, 'hyd', ['#ff9fd0', '#ffc4e2'], 0, BL, 1.25); bucketf(-8.1, -.55, 'daisy', ['#ffe14d', '#fff0a0'], 0, OR, 1.1); sandwich(-7.95, -1.75, .2, '#2c5a46', '鲜花', '#fff3b0')
goose(-11.2, -1.36, 5.15); goose(-9.6, -1.36, 5.15); box(-7.35, -.1, 1.75, .62, .05, .3, WH, .05); text('OPEN', -7.35, -.13, 1.9, .2, GR2, SANS, ex=.002).data.bevel_depth = 0; tube([(-7.55, -.1, 2.05), (-7.35, -.1, 2.25), (-7.15, -.1, 2.05)], .01, IR)
with grp(-6.75, -.85, 0, .3, .8): obj(lathe([(0, 0), (.25, 0), (.22, .42), (.18, .44), (.18, .4)], YL, 28)); tube([(-.2, 0, .12), (-.42, 0, .3), (-.52, 0, .5)], .04, YL); cyl(-.5, 0, .47, .06, .06, YL, .09, rot=(0, -.6, 0)); tube([(.2, 0, .38), (.45, 0, .36), (.42, 0, .1), (.23, 0, .1)], .03, YL)
# 楼上照相馆
Z = 3.95; tiles(X0, X1, 0, Z, 7.6, .42, .42, ['#ffffff', '#fbf4ff', '#f3ecff'], [(-11.7, -8.1, Z, 7.0)]); box(-9.9, 2, Z, 3.9, 3.8, .05, LW, 0); box(-9.9, 3.5, Z, 3.9, .1, 3.3, mat('#dff0ff', .8, emit=.3), 0); [box(x, 1.8, Z, .1, 3.6, 3.2, CR, 0) for x in (-11.75, -8.05)]
[box(x, 0, Z, .18, .26, 3.05, BL, .04) for x in (-11.75, -8.05)]; box(-9.9, 0, 6.95, 3.9, .28, .2, BL, .04)
box(-9.9, 3.0, Z+.1, 2.3, .06, 2.7, mat('#ffc6dc', .7, 0, .0, .0, .02, emit=.15), 0); box(-9.9, 2.4, Z+.05, 2.3, 1.2, .05, mat('#ffc6dc', .7, 0, .0, .0, .02), 0); [ball(-10.45+i*.2, 2.3, Z+1.95+(i % 2)*.32, .2, mat(c, .3, coat=.4), (1, 1, 1.15)) for i, c in enumerate(['#ffd23f', '#5cc0ff', '#ff7fae'])]; [tube([(-10.45+i*.2, 2.3, Z+1.75+(i % 2)*.32), (-10.25, 2.3, Z+.2)], .008, WH) for i in range(3)]
v = []; n = 50
for s, a, b in ((-1, -11.65, -10.75), (1, -8.95, -8.15)):
    v = [(a+(b-a)*i/n, -.02+math.sin(i/n*32)*.07, z) for z in (Z+.1, 6.95) for i in range(n+1)]; obj(mesh('cu', v, [(i, i+1, n+2+i, n+1+i) for i in range(n)], LIL, True)).modifiers.new('s', 'SOLIDIFY').thickness = .02
with grp(-9.75, 1.0, Z+.05, .15, 1.15): [tube([(0, 0, 1.15), (math.sin(a)*.5, -math.cos(a)*.5, 0)], .04, IR) for a in (-.6, .6, pi)]; box(0, 0, 1.12, .55, .36, .42, IR, .07); box(0, 0, 1.52, .22, .22, .12, IR, .03); cyl(0, -.17, 1.33, .17, .3, IR, rot=(pi/2, 0, 0)); cyl(0, -.47, 1.33, .13, .01, mat('#7fc4ff', .05, coat=1), rot=(pi/2, 0, 0))
with grp(-8.75, 1.5, Z+.05, -.4, 1.1): tube([(0, 0, 0), (0, 0, 1.9)], .035, IR); box(0, -.12, 1.5, .95, .1, .8, mat('#fffdf5', .6, emit=1.0), .05, (.3, 0, .2)); box(0, 0, 1.46, 1.02, .12, .88, IR, .05, (.3, 0, .2))
window(-6.82, -.18, Z+.9, 1.15, 1.7, OR, 2, 2); box(-6.82, -.3, Z+.55, 1.5, .4, .28, WD, .04); [bunch(F, -7.4+i*.23, -.32, Z+.82, 'blossom', ['#ff7fb5', '#ffffff', '#ffd23f'], .14, 8, .14, .95, 10, False) for i in range(6)]
box(-8.95, -.62, Z-.12, 6.9, 1.3, .18, LW, .05); lattice(-12.3, -5.6, -1.2, Z+.08, .72, OR)
with grp(-7.1, -1.35, Z+.35, -.06, .92):   # 大相机招牌
    box(0, 0, 0, 2.3, .6, 1.25, RD, .14); box(0, 0, .98, 2.34, .64, .36, WH, .13); box(-.05, 0, 1.28, .8, .5, .26, WH, .08); cyl(-.82, 0, 1.32, .16, .12, YL); cyl(.85, 0, 1.32, .2, .1, YL); box(-.78, -.33, 1.04, .42, .04, .2, mat('#dff4ff', .15, emit=.3), .03); box(.78, -.33, 1.04, .26, .04, .2, IR, .03); ball(.78, -.34, .8, .05, mat('#ffcb1f', .3, emit=.5)); [box(s*.95, -.305, .14, .24, .02, .72, mat('#c92b27', .6), .01) for s in (-1, 1)]; [tube([(s*1.16, 0, 1.05), (s*1.4, -.1, .7), (s*1.3, -.2, .1), (s*1.0, -.35, -.25)], .035, mat('#8a5a3c', .6)) for s in (-1, 1)]
    for r0, r1, d, m in ((.42, .6, .36, WH), (.32, .46, .46, IR)): obj(lathe([(r0, 0), (r0, d-.03), (r0+.03, d), (r1-.03, d), (r1, d-.03), (r1, 0)], m, 48), (0, -.28, .6), (pi/2, 0, 0))
    obj(lathe([(0, .12), (.2, .1), (.35, 0)], mat('#3f7fd0', .06, 0, .0, .0, .0, coat=1), 40), (0, -.55, .6), (pi/2, 0, 0)); ball(-.12, -.68, .74, .07, mat('#ffffff', .2, emit=1.0), (1, .4, .8))
eave(X0-.2, X1+.2, .1, 7.45, .95, RT); box(-9.9, -.72, 6.42, 2.5, .14, .78, mat('#fff4dc', .6), .12); box(-9.9, -.68, 6.36, 2.66, .1, .9, BL, .15); signword('Photo', -9.9, -.82, 6.6, .9, mat('#2a63e0', .4, emit=.1)); [tube([(x, -.68, 7.2), (x, -.68, 7.45)], .025, WH) for x in (-10.8, -9.0)]; box(-8.95, 2, 7.6, 6.9, 4.1, .3, CR, .05); vines(-12.4, -10.6, -1.0, 7.5, 1.9, 190); vines(-12.4, -11.2, -1.25, Z+.1, 1.2, 90)
for i in range(7): obj(lathe([(.05, 0), (.05, .7)], BL, 10), (X0+.3+i*.88, .2, 7.9)); tube([(X0+.3+i*.88, .2, 8.5), (X0+.5+i*.88, .2, 8.85), (X0+.98+i*.88, .2, 8.85), (X0+1.18+i*.88, .2, 8.5)], .05, BL)
tube([(X0+.3, .2, 8.15), (X1-.25, .2, 8.15)], .05, BL)
# ================= 中间：台阶、邮局 =================
for i in range(13): box(-3.75, .6+i*.55, 0, 3.2, .6, .3*(i+1), mat('#e7dcea', .75, 0, .05, .004, .05), .03)
[box(-3.75, .36+i*.55, .3*(i+1)-.035, 3.16, .12, .05, mat('#fffaf6', .7, 0, .02), .015) for i in range(13)]
for x in (-5.3, -2.15): [(cyl(x, .5+i*1.1, .3+i*.6, .065, .95, LW, seg=16), ball(x, .5+i*1.1, 1.28+i*.6, .1, OR)) for i in range(7)]; [tube([(x, .5, h), (x, 7.1, h+3.6)], .045, LW) for h in (.72, 1.12)]
for i, (x, c, k_) in enumerate([(-5.0, ['#ff7fb5', '#ffc4dc'], 'blossom'), (-2.5, ['#ffd23f', '#fff0a0'], 'daisy'), (-5.0, ['#ffffff'], 'daisy'), (-2.5, ['#a98bf5', '#c9b4ff'], 'blossom'), (-5.0, ['#ffb61e'], 'tulip'), (-2.5, ['#ff7fb5'], 'rose')]): n = [1, 3, 5, 6, 8, 9][i]; bucketf(x, .62+n*.55, k_, c, .3*(n+1), [OR, WH, BL, PK, CR, GR2][i], .5)
for i in range(60): x = R.uniform(-5.1, -2.4); n = R.randrange(13); obj(F['blossom'], (x, .5+n*.55+R.uniform(-.12, .2), .3*(n+1)+.015), (R.uniform(-.3, .3), R.uniform(-.3, .3), R.random()*6), R.uniform(.5, .75), rgb(R.choice(['#ff9cc4', '#ffc4dc', '#ffe14d'])))
HD = crown2(GN, [(i*.5-1.5, 0, 0, .42) for i in range(7)], 1100, .07)
for x in (-6.6, -4.2, -1.0): obj(HD, (x, 8.9, 4.25)); [ball(x-1.5+i*.5, 8.9, 4.25, .37, mat(GN[3], .9)) for i in range(7)]
for i in range(40): obj(F['blossom'], (R.uniform(-6, -1), 8.45, R.uniform(4.1, 4.6)), (1.3, 0, R.random()*6), R.uniform(.9, 1.3), rgb(R.choice(['#ffffff', '#ff9cc4'])))
PRD = mat('#f03a35', .3, 0, .02, .002, .03, coat=.4)
with grp(-2.35, -1.45, 0, .08, 1.12):   # 邮局：圆头邮筒
    cyl(0, 0, 0, .5, .2, mat('#7d4a42', .6), seg=40, b=.04); cyl(0, 0, .2, .43, 1.5, PRD, seg=48, b=.02); obj(lathe([(.5, 0), (.54, .05), (.54, .13), (.48, .2), (.4, .3), (.22, .4), (0, .44)], PRD, 48), (0, 0, 1.68)); obj(lathe([(.44, 0), (.48, .03), (.44, .07)], PRD, 48), (0, 0, .5)); ball(0, 0, 2.15, .08, YL)
    box(0, -.43, 1.42, .5, .12, .1, IR, .03); box(0, -.47, 1.53, .58, .16, .05, PRD, .02); box(.02, -.5, 1.42, .36, .03, .27, WH, .015, (-.2, .1, 0)); box(0, -.44, .78, .5, .05, .46, WH, .04); text('邮局', 0, -.475, 1.01, .5, PRD, SANS, ex=.003).data.bevel_depth = 0
tube([(-5.15, -2.2, 0), (-5.15, -2.2, 8.5)], .16, mat('#efe8ee', .7)); [box(-5.15, -2.2, z, 2.0, .13, .13, WH, .03) for z in (7.3, 7.9)]; [cyl(-5.15+x, -2.2, z+.13, .07, .2, WH) for x in (-.85, -.4, .4, .85) for z in (7.3, 7.9)]; [cyl(-5.15+s*.42, -2.2, 6.2, .26, .75, mat('#dcd6e4', .5), b=.06) for s in (-1, 1)]; [tube([(-5.15+x, -2.2, 8.15), (-9, -2.0, 7.85), (-16, -1.8, 8.6)], .018, IR) for x in (-.85, -.4)]; [tube([(-5.15+x, -2.2, 8.15), (0, -2.0, 7.7), (7, -1.8, 8.3), (15, -1.8, 8.0)], .018, IR) for x in (.4, .85)]
# ================= 中右：日式木屋前的三台机器 =================
A0, A1 = -1.75, 5.85
box((A0+A1)/2, 1.6, 0, A1-A0, 2.6, 4.0, LW, 0); planks(A0, A1, .25, 0, 3.9, 19, DW); [box(x, .1, 0, .24, .3, 4.0, mat('#a65c30', .55, 0, .05, .004, .1, 9), .04) for x in (A0+.1, .85, 3.1, A1-.1)]
for k in range(17): box(2.0, .14, .1+k*.2, 2.0, .1, .17, BL, .05)
box(2.05, 0, 3.72, 7.7, .3, .24, LW, .04); [box(A0+.45+i*.97, -.25, 3.05, .86, .05, .72, mat(c, .8, 0, .0, .0, .03), .02) for i, c in enumerate(['#2a63e0', '#ff5d55', '#2a63e0', '#ffcb1f', '#2a63e0', '#ff5d55', '#2a63e0'])]; [ball(A0+.45+i*.97, -.29, 3.42, .17, WH, (1, .15, 1)) for i in range(7)]
eave(A0-.25, A1+.25, .3, 3.95, 1.35, DW, rise=.62)
tiles(A0, A1, .35, 4.5, 7.0, .5, .32, ['#ffc44d', '#ffd06e', '#ffb936'], [], '#fff0cf'); window(-.05, .14, 5.1, 1.7, 1.35, BL, 3, 2); window(4.0, .14, 5.1, 2.0, 1.35, WD, 4, 2); eave(A0-.2, A1+.2, .45, 6.95, .8, RT, rise=.45); box(2.05, 1.9, 6.9, 7.6, 3, .4, CR, .05)
with grp(2.0, .12, 5.05, 0, 1): box(0, 0, 0, 1.25, .14, 1.45, BL2, .12); box(0, -.06, .1, 1.05, .08, 1.25, mat('#ffd6e4', .6, 0, .0, .0, .02), .08); plush(0, -.2, .18, .95, '#dc9a5e', 'r'); obj(lathe([(.16*math.sin(pi/2*i/8), .16*math.cos(pi/2*i/8)) for i in range(9)], mat('#ffcb1f', .25, coat=.3), 20), (0, -.55, .46)); obj(lathe([(.16*math.sin(pi/2*i/8), -.16*math.cos(pi/2*i/8)) for i in range(9)], WH, 20), (0, -.55, .46)); [ball(x, -.11, z, .035, WH, (1, .3, 1)) for x, z in ((-.4, 1.2), (.4, 1.2), (-.4, .25), (.4, .25))]
for x in (-1.62, 5.72):   # 灯笼串
    for i in range(5): ball(x, -1.35, 3.55-i*.52, .24, mat('#ff5a52', .6, 0, .03, .002, .04, emit=.35), (1, 1, .9)); [cyl(x, -1.35, 3.55-i*.52+s*.2-.03, .1, .06, DW) for s in (-1, 1)]
    tube([(x, -1.35, 3.95), (x, -1.35, 1.0)], .02, YL)
'''
CATSET = r'''
with grp(-4.06, 2.99, 1.5, .0, .95): cat_nap()
with grp(-3.8, -1.5, 0, .0, .84): cat_kit(); yarn(-.92, -.43, 0, .24, '#ff6f9f', [(-.95, -.6, .06), (-1.02, -.86, .025), (-.7, -1.05, .025), (-.2, -.95, .025), (.25, -1.05, .025)])
lampglow(-3.6, 1.3, 3.2, 45, '#ffe9cc', .5)
yarn(-3.0, 1.06, .6, .15, '#3fa9ff', [(-3.0, .9, .64), (-3.2, .8, .62), (-3.5, .85, .62)])
'''
tail=r'''
# ================= 右楼：楼下文具店，楼上服装店 =================
C0, C1 = 6.2, 13.0; CM = (C0+C1)/2
box(CM, 3.9, 0, C1-C0, .2, 8, CR, 0); [box(x, 2, 0, .2, 4, 8, mat('#dfe9ff', .7, 0, .0, .0, .04), .02) for x in (C0+.1, C1-.1)]; scatter([(C0-.02, .25+i*.46, .05+j*.46) for i in range(8) for j in range(17)], box(0, 0, 0, .08, .43, .43, mat('#f4f1ff', .3, 0, .04, .004, .03, coat=.25), .03)); box(CM, 2, 0, 6.6, 4, .05, LW, 0); box(CM, 2, 3.75, 6.8, 4.1, .2, CR, .03); box(CM, 3.65, .05, 6.5, .1, 3.6, mat('#ffefd0', .8, emit=.3), 0)
tiles(C0, C1, 0, 0, 3.75, .42, .42, ['#ffffff', '#f4f8ff', '#eaf2ff'], [(6.65, 9.0, 0, 3.0), (9.15, 10.6, -1, 3.0), (10.75, 12.6, 0, 3.0)]); [box(x, 0, 0, .18, .26, 3.05, BL, .04) for x in (6.6, 9.08, 10.68, 12.65)]; box(CM, 0, 3.0, 6.2, .28, .2, BL, .04); [box(x, 0, .05, w, .2, .5, BL, .04) for x, w in ((7.85, 2.3), (11.66, 1.8))]; [box(x, -.02, .55, w, .012, 2.4, glass(), 0) for x, w in ((7.85, 2.3), (11.66, 1.8))]
bk = ['#ff7b7b', '#ffd23f', '#5cc0ff', '#a98bf5', '#6fdc8f', '#ff9cc4', '#ffffff', '#ff9a4d', '#3f7ff0']
for x0, W_ in ((6.75, 2.2), (10.8, 1.75)):
    for z in (.62, 1.22, 1.82, 2.42):
        box(x0+W_/2, .55, z, W_, .5, .06, WD, .02); x = x0+.05
        while x < x0+W_-.15: w = R.uniform(.09, .17); R.random() < .93 and box(x+w/2, .5, z+.06, w*.92, .34, R.uniform(.3, .46), mat(R.choice(bk), .5), .015) and w > .12 and box(x+w/2, .325, z+.2, w*.7, .01, .07, WH, 0); x += w+.012
box(9.9, 2.2, .05, 1.2, .6, 1.1, WD, .05); [box(9.87+s*.36, 1.0*0+.08, .05, .68, .08, 2.9, LW, .03) for s in (-1, 1)]; [box(9.87+s*.36, .03, .75, .48, .05, 1.95, SKYG, .02) for s in (-1, 1)]; [(box(9.87+s*.09, -.02, 1.2, .045, .08, .5, YL, .02), box(9.87+s*.36, .03, .2, .44, .05, .42, WD, .03)) for s in (-1, 1)]; goose(10.9, -.45, 4.75); goose(12.0, -.45, 4.75)
awn2(6.25, 12.95, -.12, 3.62, '#3f86ff', '#fff8ea', 15, 1.05, .55)
with grp(8.3, -.62, 4.2, 0, 1.12):   # 大铅笔
    for me, t, fl in ((lathe([(0, 0), (.3, 0), (.3, 2.5), (0, 2.5)], YL, 6, False), -1.25, 0), (lathe([(.3, 0), (.1, .5), (0, .5)], mat('#ffe0b0', .7), 6, False), 1.25, 0), (lathe([(.1, 0), (0, .2)], IR, 12), 1.75, 0), (lathe([(.31, 0), (.31, .26)], CHR, 24), -1.5, 0), (lathe([(0, -.4), (.24, -.38), (.3, -.28), (.3, 0), (0, 0)], PK, 24), -1.5, 0)): a = -.1; d = Vector((-math.cos(a), 0, -math.sin(a))); obj(me, d*t, (0, -pi/2-a, 0))
box(11.45, -.35, 3.86, 2.5, .14, .8, mat('#fff4dc', .6), .12); box(11.45, -.31, 3.8, 2.66, .1, .92, BL, .15); signword('Paper', 11.45, -.45, 4.02, .95, mat('#2a63e0', .4, emit=.1))
with grp(12.3, -1.0, 0, -.25, 1.1): [box(0, .1-z*.1, z, .95, .05, .5, WD, .02, (-.25, 0, 0)) for z in (.1, .66, 1.2)]; [box(s*.5, .12, 0, .07, .3, 1.75, WD, .02) for s in (-1, 1)]; [box(-.3+i*.3, .02-z*.1, z+.05, .24, .05, .36, mat(R.choice(bk), .5), .01, (-.25, 0, 0)) and box(-.3+i*.3, -.01-z*.1, z+.24, .15, .02, .09, WH, .01, (-.25, 0, 0)) for i in range(3) for z in (.1, .66, 1.2)]
with grp(7.35, -.95, 0, .1, 1): box(0, 0, 0, 1.3, .7, .55, LW, .05); [cyl(-.45+i*.3, -.05+(i % 2)*.15, .5, .07, .75+i*.09, mat(c, .6), seg=6, b=.002) and (cyl(-.45+i*.3, -.05+(i % 2)*.15, 1.25+i*.09, .07, .17, mat('#ffe0b0', .7), .018, seg=6, b=.001), cyl(-.45+i*.3, -.05+(i % 2)*.15, 1.41+i*.09, .02, .05, mat(c, .5), .004, seg=8, b=.0005)) for i, c in enumerate(['#ff7b7b', '#ffd23f', '#5cc0ff', '#ff9cc4'])]
# 楼上服装店
Z = 3.95; tiles(C0, C1, 0, Z+.9, 8.0, .42, .42, ['#8fd8f2', '#a9e3f5', '#7bcdec'], [(6.8, 11.0, Z, 7.1)], '#ffffff'); box(CM, 0, Z, 6.8, .16, .9, CR, .03); box(8.9, 2, Z+.9, 4.4, 3.8, .05, LW, 0); box(8.9, 3.4, Z, 4.4, .1, 4, mat('#ffe3ee', .8, emit=.3), 0); [box(x, 0, Z+.85, .18, .26, 2.35, WD, .04) for x in (6.75, 8.9, 11.05)]; [box(8.9, 0, z, 4.5, .28, .2, WD, .04) for z in (Z+.8, 7.1)]
DR = [(-.14, 0), (-.3, -.1), (-.24, -.28), (-.17, -.27), (-.16, -.55), (-.42, -1.3), (.42, -1.3), (.16, -.55), (.17, -.27), (.24, -.28), (.3, -.1), (.14, 0), (0, -.1)]; SH = [(-.14, 0), (-.4, -.14), (-.46, -.5), (-.32, -.52), (-.28, -.34), (-.28, -.85), (.28, -.85), (.28, -.34), (.32, -.52), (.46, -.5), (.4, -.14), (.14, 0), (0, -.1)]
for x, c, c2 in ((7.35, '#ff7fae', '#ffffff'), (8.35, '#ffd23f', '#ff6b6b'), (10.5, '#7c9bff', '#fff3b0')):
    with grp(x, .5, Z+.9, 0, 1.0): cyl(0, 0, 0, .3, .08, WD); cyl(0, 0, .08, .03, .5, WD, seg=12); obj(lathe([(.5, .35), (.48, .36), (.28, .8), (.155, 1.15), (.2, 1.35), (.21, 1.52), (.12, 1.64), (.06, 1.66)], mat(c, .7, 0, .0, .0, .03, sss=.1), 32)); cyl(0, 0, 1.64, .055, .16, CR, seg=16); ball(0, 0, 1.84, .09, CR); obj(lathe([(.165, 1.11), (.178, 1.15), (.165, 1.2)], mat(c2, .5), 24)); [ball(s*.2, 0, 1.49, .1, mat(c, .7, 0, .0, .0, .03, sss=.1), (1, .8, 1)) for s in (-1, 1)]
with grp(9.55, 1.0, Z+.95): [box(s*.85, 0, 0, .06, .06, 1.95, YL, .02) for s in (-1, 1)]; tube([(-.9, 0, 1.95), (.9, 0, 1.95)], .035, YL); [place(poly(DR if i % 2 else SH, .12, mat(c, .8, 0, .0, .0, .03)), -.62+i*.31, 0, 1.88, .85) for i, c in enumerate(['#5cc0ff', '#ff6b6b', '#ffffff', '#a98bf5', '#6fdc8f'])]
window(12.0, -.18, Z+1.35, 1.0, 1.5, BL, 2, 2); awn2(6.6, 10.85, -.12, 7.5, '#ff5d55', '#ffd94d', 10, .95, .55)
with grp(12.02, -.3, 7.2, .0, .86): box(0, 0, 0, 2.3, .14, .8, mat('#fff4dc', .6), .12); box(0, .04, -.06, 2.46, .1, .92, mat('#ff5d55', .5), .15); signword('Closet', 0, -.1, .17, .86, mat('#ff5d55', .4, emit=.1))
eave(C0-.2, C1+.2, .2, 8.15, .8, BL, rise=.45); box(CM, 2, 8.1, 7, 4.1, .4, CR, .05)
# ================= 前面、两边的小东西 =================
rope(-13.4, -9.6, -3.4, 3)
leafpot(-1.68, -.45, 1.0, BL); leafpot(5.6, -.55, 1.2, OR); leafpot(9.0, -.75, 1.0, PK); leafpot(-5.1, -.75, 1.1, GR2)
box(6.55, -1.9, 0, .85, .6, .5, LW, .04); box(6.55, -2.2, .12, .6, .02, .24, mat('#fff4dc', .6), .02)
for i in range(4):
    for j in range(2): obj(lathe([(.07, 0), (.125, 0), (.135, .01), (.135, .09), (.125, .1), (.07, .1), (.07, 0)], mat(['#ff9cc4', '#ffd23f', '#5cc0ff', '#a98bf5', '#6fdc8f', '#ff9a4d', '#ffffff', '#ff6b6b'][i+j*4], .5), 28), (6.25+i*.2, -2.02+j*.24, .62), (.9, 0, 0))
sandwich(10.6, -1.8, -.1, '#2a63e0', '文具', '#fff3b0')
# 树和山
tree(-4.6, 9.0, 1.5, P_, 1.7, 3.6); tree(-2.6, 7.5, 1.9, Y_, 2.2, 3.0); tree(-5.3, 9.5, 2.3, Y_, 3.0, 3.4); tree(-3.6, 10.5, 2.0, G_, 2.4, 4); tree(-.9, 6.5, 1.5, P_, 2.8, 2.6); tree(-13.9, 2.5, 1.7, P_, 3.2); tree(-14.2, 7, 2.4, Y_, 5); tree(14.9, 3, 1.8, P_, 3.0); tree(15.2, 8, 2.5, G_, 4.5)
for x, y, k, t, h in [(-10.5, 9, 2.4, G_, 6.5), (-7.5, 10, 2.3, Y_, 6.6), (.8, 9, 2.3, G_, 5.6), (3.2, 8, 2.1, Y_, 6.2), (5.7, 9, 2.3, P_, 6.4), (8.5, 10, 2.4, G_, 7.4), (11.5, 9.5, 2.3, Y_, 7.4)]: tree(x, y, k, t, h)
for x in (-3.5, 4, 12, -12): ball(x*2, 34, -2, 13, mat('#8fdc7c', .9, 0, .0, .0, .06), (1.3, .6, .75))
BAM = mat('#58b85a', .4, 0, .08, .008, .05)
for i in range(7): x = 13.5+R.uniform(0, 1.5); y = -1.4+R.uniform(-.6, .8); [cyl(x, y, k*.85, .09, .83, BAM, seg=14, b=.02) for k in range(10)]; [obj(F['leaf2'], (x+R.uniform(-.5, .5), y+R.uniform(-.5, .3), 3+R.random()*5.5), (R.uniform(.2, 1.4), R.uniform(-.3, 1.1), R.random()*6), R.uniform(2.2, 3.4)) for k in range(26)]
for x, y, z, e in [(-10, 1.2, 3.0, 50), (-7, 1.4, 3.0, 30), (-10, 1, 6.6, 50), (7.9, 1.2, 3.2, 40), (11.5, 1.2, 3.2, 40), (8.9, .6, 6.9, 50)]: lampglow(x, y, z, e, '#fff0d6')
light('SUN', (0, 0, 0), 3.1, '#fff0d2', .09, (math.radians(48), 0, math.radians(-38)))
W, H, S = (1180, 500, 18) if Q else (3680, 1560, 40)
setup(W, H, S, (.0, -1, .06), (0, 0, 4.1), 27, ('#cfd6ff', 1.05), '#9fdcf5', '/home/claude/bl/sum_q.png' if Q else '/home/claude/bl/sum.png')
sc = bpy.context.scene; c = sc.camera; c.data.lens = 46; c.location = (.4, -35.6, 7.2); c.rotation_euler = (Vector((0, 0, 4.05))-Vector(c.location)).to_track_quat('-Z', 'Y').to_euler(); c.data.clip_end = 300
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = -.18; sc.view_settings.gamma = 1.04; 
if '--crop' in sys.argv: rr = sc.render; rr.use_border = True; rr.use_crop_to_border = True; rr.border_min_x, rr.border_max_x, rr.border_min_y, rr.border_max_y = .3, .66, .08, .42; rr.resolution_x, rr.resolution_y = 2760, 1170; sc.cycles.samples = 16; rr.filepath = '/home/claude/bl/sum_c.png'
print('objs', len(bpy.data.objects)); render()
'''
claw=claw.replace("box(.62, -.88, .14","""text('抓娃娃', 0, -.9, 3.17, .6, mat('#ff5fa2', .5), SANS, ex=.002).data.bevel_depth = 0; [ball(-.98+i*.28, -.87, 3.31, .04, mat('#fff3c4', .4, emit=2.5)) for i in range(8)]; [ball(-.98+i*.28, -.87, 3.0, .04, mat('#fff3c4', .4, emit=2.5)) for i in range(8)]; [obj(mesh('st', [(math.cos(pi/2+a*pi/5)*(.13, .06)[a % 2]*k, 0, math.sin(pi/2+a*pi/5)*(.13, .06)[a % 2]*k) for a in range(10)], [tuple(range(10))], mat(c, .4)), (x, -.856, z)) for x, z, k, c in ((-.8, .25, 1.1, '#ffffff'), (-.45, .42, .8, '#ffe14d'), (-.15, .22, .9, '#ffffff'), (.95, .7, .7, '#ffe14d'), (-.85, .8, .7, '#ffe14d'), (.14, .45, .6, '#ffffff'))]; box(.95, -.87, .42, .12, .03, .2, CHR, .02); box(.95, -.89, .49, .02, .02, .08, BLK, 0); box(.62, -.88, .14""",1)
gacha=gacha.replace("ball(0, 0, 3.3, .1, YL)","ball(0, 0, 3.3, .1, YL); box(0, -.77, 1.09, .95, .06, .24, mat('#fff4dc', .5), .1); text('一番赏', 0, -.805, 1.215, .52, RD, SANS, ex=.002).data.bevel_depth = 0; obj(lathe([(.97, 0), (1.0, .03), (.97, .06)], YL, 48), (0, 0, 2.07)) if 0 else None; [ball(math.cos(a*pi/9)*.69, -abs(math.sin(a*pi/9))*.69, 1.27, .035, mat('#fff3c4', .4, emit=2)) for a in range(1, 9)]",1)
open('summer.py','w').write(head+word+plush+body+CATS+CATSET+gacha+claw+BOOTH+tail)
