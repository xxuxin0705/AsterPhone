import sys; sys.path.insert(0, '.')
from lib import *
Q = '--q' in sys.argv; reset(); F = flowers(); ALT = '--b' in sys.argv
C1, C2, C3, CW, CA, CT = '#a3826a', '#7f6350', '#b3937b', '#fff0dc', '#dba5a0', '#fff8ea'
GR = mat(C1, .38, 0, .03, .003, .06, coat=.3); CR = mat('#fff3dc', .6, 0, .04, .004, .06, bump=.1); ST = mat('#ffeaca', .75, 0, .06, .006, .1, bump=.25); WD = mat('#b08a6b', .55, 0, .14, .008, .16, 9, bump=.2); BR = mat('#d9a24a', .28, 1, .03); IR = mat('#2b2a33', .4, .6, .03); TC = mat('#e3b7a2', .75, 0, .12, .01, .12, bump=.2); ZN = mat('#e9ece6', .4, .1, .08, .01, .1)
# 地面
gr = mat('#b98a72', .85, 0, .0, .0, .15); box(-.05, .1, -.5, 8.3, 6.9, .42, mat('#cdb09a', .9), .2); cob = []
for j in range(25):
    for i in range(22):
        x = -4.0+i*.39+(j % 2)*.195; y = -3.2+j*.27
        if x < 3.95: cob.append((x, y, -.11+R.uniform(-.008, .008)))
c = box(0, 0, 0, .365, .245, .16, mat('#e0c8b2', .82, 0, .12, .006, .1, 7, bump=.2), .028); scatter(cob, c)
# 楼身
box(0, 1.6, 2.95, 5.7, 3.1, 1.1, mat(CW, .85, 0, .0, .0, .045, 2.2, bump=.12), 0); box(2.8, 1.6, 0, .1, 3.1, 2.95, mat(CW, .85, 0, .0, .0, .045, 2.2, bump=.12), 0)
BK = mat('#dd8468', .8, 0, .24, .014, .16, 8, bump=.45); W1, W2 = (-1.35, .95), (1.35, .95)

# 屋顶：一片片圆头瓦，前面一个小老虎窗
E0, RG, YF, YB = 3.98, 6.1, -.5, 3.7; YM = (YF+YB)/2; an = math.atan2(RG-E0, YM-YF); SL = math.hypot(RG-E0, YM-YF); RF = mat('#d9a29c', .75, 0, .10, .008, .1, 8, bump=.15)
def shingle(sg):
    w, L = .30, .36; v = []; n = 10
    for z in (0, .05): v += [(-w/2, L*.55, z), (w/2, L*.55, z)]+[(w/2*math.cos(pi*k/n), -L*.25*math.sin(pi*k/n)-.05, z) for k in range(n+1)]
    m = len(v)//2; ring = [0]+list(range(m-1, 1, -1))+[1]; f = [tuple(ring), tuple(a+m for a in reversed(ring))]+[(ring[(q+1) % m], ring[q], ring[q]+m, ring[(q+1) % m]+m) for q in range(m)]
    R_ = Matrix.Rotation(sg*an+sg*.06, 4, 'X') @ (Matrix.Identity(4) if sg > 0 else Matrix.Rotation(pi, 4, 'Z')); return bevel(obj(mesh('sh', [tuple(R_ @ Vector(p)) for p in v], f, RF)), .012, 2)
for sg in (1, -1):
    pts = []
    for q in range(12):
        t = .1+q*.262; y = (YF if sg > 0 else YB)+sg*math.cos(an)*t; z = E0+math.sin(an)*t
        for k in range(21):
            x = -3.13+k*.312+(q % 2)*.156
            if x > 3.16 or (sg > 0 and abs(x) < .72 and 4.35 < z < 5.45): continue
            pts.append((x, y, z+.03+R.uniform(-.004, .004)))
    scatter(pts, shingle(sg))
v = [(x, y, z) for x in (-3.1, 3.1) for y, z in ((YF, E0-.02), (YB, E0-.02), (YM, RG-.02))]; obj(mesh('rf', v, [(0, 2, 1), (3, 4, 5), (0, 3, 5, 2), (1, 2, 5, 4), (0, 1, 4, 3)], mat('#cf9a94', .8)))
v = [(x, y, z) for x in (-2.86, 2.86) for y, z in ((.05, 3.9), (3.15, 3.9), (YM, RG-.5))]; obj(mesh('gb', v, [(0, 2, 1), (3, 4, 5)], mat(CW, .85, 0, .0, .0, .045, 2.2, bump=.12)))
for x in (-3.15, 3.15):
    for sg in (1, -1): y0 = YF if sg > 0 else YB; box(x, (y0+YM)/2, (E0+RG)/2-.09, .1, SL+.06, .2, CR, .02, (sg*an, 0, 0))
for k in range(21): o = obj(lathe([(.11, 0), (.125, .02), (.125, .3), (.11, .33)], RF, 16), (-3.15+k*.3, YM, RG+.01), (0, pi/2, 0))
tube([(-3.2, YF-.05, E0-.03), (3.2, YF-.05, E0-.03)], .055, CR)
# 老虎窗
DW = mat(CW, .85, 0, .0, .0, .045, 2.2, bump=.12); box(0, .55, 4.35, 1.3, 1.5, 1.05, DW, .02)
v = [(x, y, z) for y in (-.28, 1.6) for x, z in ((-.66, 5.38), (.66, 5.38), (0, 5.95))]; obj(mesh('dg', v, [(0, 1, 2), (3, 5, 4)], DW))
for sg in (-1, 1): 
    a2 = math.atan2(.62, .78); o = box(sg*.42, .5, 5.6, 1.06, 1.85, .09, RF, .03, (0, sg*a2, 0)); box(sg*.42, -.46-sg*.004, 5.58, 1.1, .09, .15, CR, .025, (0, sg*a2, 0))
box(0, -.2, 4.5, .72, .06, .8, mat('#ffd9a0', .5, emit=.55), .0)
for dx in (-.4, .4): box(dx, -.25, 4.44, .1, .12, .94, CR, .02)
for z in (4.42, 5.3): box(0, -.27, z, 1.0, .18, .1, CR, .025)
box(0, -.24, 4.5, .05, .06, .82, CR, .01); box(0, -.236, 4.9, .74, .06, .05, CR, .01)
box(0, -.46, 4.3, 1.0, .26, .2, WD, .02)
for k in range(7): bunch(F, -.42+k*.14, -.48, 4.46, 'blossom', ['#fbd0d8', '#fff6ea', '#f9b9c6'], .12, 8, .13, .62, 10, False)
for k in range(12): obj(F['leaf2'], (R.uniform(-.48, .48), -.61, 4.44-R.random()*.22), (1.9+R.uniform(-.4, .4), R.uniform(-.6, .6), 1.57+R.uniform(-.6, .6)), R.uniform(.5, .8))
# 烟囱
box(1.9, 2.1, 5.3, .5, .5, 1.5, DW, .03); box(1.9, 2.1, 6.75, .66, .66, .14, CR, .03); cyl(1.9, 2.1, 6.88, .13, .26, TC, .11)
# 一楼木门面
for x in (-2.72, .72, 2.5): box(x, .02, 0, .26, .34, 3.1, GR, .03); box(x, -.02, 0, .34, .42, .34, GR, .03); box(x, -.02, 2.86, .34, .42, .14, GR, .03)
box(-.1, -.02, 3.0, 5.62, .4, .84, GR, .04); box(-.1, -.06, 3.82, 5.86, .56, .12, GR, .03); box(-.1, -.06, 2.94, 5.7, .46, .08, GR, .02)
box(-.1, -.24, 3.1, 3.3, .1, .74, mat(C2, .42, coat=.25), .06); box(-.1, -.28, 3.15, 3.18, .05, .64, mat('#8c6e5a', .42, coat=.25), .04)
FT = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'; TM = mat('#ffe9a8', .4, 0, .02, .002, .02, emit=.3); TY = mat('#d3bff5', .4, 0, .02, .002, .02, emit=.3)
def word(t, x, y, z, size, m, font):
    from fontTools.ttLib import TTFont
    ft = TTFont(font); cm = ft.getBestCmap(); gs = ft['glyf']; hm = ft['hmtx']; n = text(t[0], 0, 0, 0, size, m, font); n.data.align_x = 'LEFT'; n.data.bevel_depth = 0; bpy.context.view_layer.update(); g = gs[cm[ord(t[0])]]; u = n.dimensions.x/(g.xMax-g.xMin); bpy.data.objects.remove(n)
    w = [hm[cm[ord(c)]][0]*u for c in t]; p = x-sum(w)/2
    for q, (c, a) in enumerate(zip(t, w)): o = text(c, p, y-.003*(q % 2), z, size, m, font); o.data.align_x = 'LEFT'; o.data.align_y = 'BOTTOM_BASELINE'; p += a
word('Flower', -.46, -.32, 3.29, 1.12, TM, '/home/claude/bl/f/grand-hotel.ttf')
def doodle(x, y, z, k, m, m2):
    c = []
    for i in range(61): a = i/60*2*pi; q = .17+.085*abs(math.sin(a*2.5))**.7*1.0; c.append((x+math.cos(a+.3)*q*k, y, z+.1*k+math.sin(a+.3)*q*k))
    tube(c, .019*k, m2); tube([(x+math.cos(a/12*2*pi)*.058*k, y, z+.1*k+math.sin(a/12*2*pi)*.058*k) for a in range(14)], .017*k, m)
    tube([(x+.01*k, y, z-.12*k), (x+.035*k, y, z-.24*k), (x-.01*k, y, z-.38*k)], .017*k, m)
    tube([(x+.02*k, y, z-.3*k), (x+.12*k, y, z-.2*k), (x+.21*k, y, z-.2*k), (x+.14*k, y, z-.31*k), (x+.02*k, y, z-.3*k)], .016*k, m)
doodle(1.05, -.33, 3.5, 1.0, TM, TY)
box(-1.0, .05, 0, 3.2, .2, .62, GR, .02); box(-1.0, -.06, .6, 3.3, .36, .08, CR, .02)
for x in (-1.9, -1.0, -.1): box(x, -.07, .12, .76, .04, .38, mat(C3, .38, coat=.3), .02)
box(-1.0, .1, .68, 3.1, .012, 2.26, glass(), 0)
for x in (-1.72, -.28): box(x, .08, .68, .06, .1, 2.26, GR, .012)
box(-1.0, .08, 2.3, 3.16, .1, .06, GR, .012)
# 门（开着一半）
box(1.6, .3, .04, 1.56, .5, .07, ST, .02)
dx = bpy.data.objects.new('door', None); link(dx); dx.location = (2.34, .1, .1); dx.rotation_euler = (0, 0, .0)
for o in [box(-.74, 0, 0, 1.44, .08, .7, GR, .02), box(-.74, 0, 2.55, 1.44, .08, .22, GR, .02), box(-1.38, 0, .7, .16, .08, 1.86, GR, .02), box(-.1, 0, .7, .16, .08, 1.86, GR, .02), box(-.74, .0, .7, 1.14, .01, 1.86, glass(), 0), box(-.74, -.05, .14, 1.0, .04, .42, mat(C3, .38, coat=.3), .02), ball(-1.36, -.1, 1.25, .055, BR), box(-.74, 0, 1.62, 1.14, .05, .05, GR, .01)]: o.parent = dx
# 店里
box(0, 2.5, 0, 5.6, .1, 3.0, mat('#f6ead6', .8), 0); box(0, 1.3, -.02, 5.6, 2.5, .05, mat('#d9b58f', .5), 0); box(-2.8, 1.3, 0, .1, 2.5, 3, mat('#f2e2c8', .8), 0); box(0, 1.3, 2.98, 5.6, 2.5, .04, mat('#f6e6cf', .8), 0)
for z in (.9, 1.55, 2.15):
    box(-1.0, 2.2, z, 3.3, .4, .06, WD, .01)
    for k in range(7):
        x = -2.45+k*.48; cyl(x, 2.15, z+.06, .11, .2, R.choice([TC, ZN, CR]), .14); bunch(F, x, 2.15, z+.24, R.choice(['hyd', 'blossom', 'rose']), ['#ff9fb4', '#ffe09a', '#fff', '#b79be8'], .13, 4, .1, .7, 7, False)
box(1.5, 1.9, 0, 1.5, .5, 1.0, CR, .02); bunch(F, 1.5, 1.8, 1.02, 'peony', ['#fbd0d8', '#fff6ea'], .25, 14, .25, .8, 20, False)
for x in (-1.9, -.4, 1.5): tube([(x, .95, 3), (x, .95, 2.55)], .012, IR); ball(x, .95, 2.42, .12, mat('#ffe2a8', .4, emit=14)); light('POINT', (x, .8, 2.2), 42, '#ffe8c8', .15)
# 雨棚
A1, A2 = mat(CA, .85, 0, .03, .003, .07, 14, sss=.05), mat('#fff8ea', .85, 0, .02, .003, .05, 14, sss=.05); n = 19; aw = 5.9; t = aw/n
for i in range(n):
    x0 = -3.05+i*t; v = []; f = []; K = 10
    for k in range(K+1):
        q = k/K; y = -.28-q*1.02; z = 2.98-q*.44-math.sin(q*pi)*.05
        for u in range(5): w = u/4; v.append((x0+w*t, y, z+math.sin(w*pi)*.03))
    for k in range(1, 7):
        q = k/6; hw = math.sqrt(max(0, 1-q*q)); 
        for u in range(5): w = u/4; v.append((x0+t/2+(w-.5)*t*hw, -1.31-q*.02, 2.54-q*t*.5+math.sin(w*pi)*.03*(1-q)))
    rows = K+7; f = [(j*5+u, j*5+u+1, (j+1)*5+u+1, (j+1)*5+u) for j in range(rows-1) for u in range(4)]
    o = obj(mesh('aw', v, f, A1 if i % 2 == 0 else A2, True)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .025
for x in (-3.0, 2.8): tube([(x, -.1, 2.35), (x, -1.28, 2.55)], .016, BR)

# 门口花架：三层台阶
PK, YE, PU, WH, RE, PE = ['#ff8fae', '#ffb3c6', '#ff6f95'], ['#ffd24a', '#ffe27d'], ['#a98be0', '#c7b0f0', '#8f72cf'], ['#fff6ea', '#ffeef0'], ['#e8394f', '#f2566a'], ['#ffb27a', '#ffc99b']
def bucket(x, y, z, m, k=1): cyl(x, y, z, .17*k, .36*k, m, .23*k, 28); o = obj(lathe([(.232*k, .35*k), (.25*k, .36*k), (.232*k, .375*k)], m, 28), (x, y, z))
for s in range(3): 
    y = -.55-s*.48; h = [.84, .48, .14][s]; 
    for p in range(2): box(-1.35, y+.11-p*.22, h-.07, 2.95, .2, .06, WD, .015)
    for x in (-2.75, -1.35, .05): box(x, y, 0, .08, .4, h-.07, WD, .012)
LV, BL, AP = ['#b9a3de', '#cdbcec', '#e6dcf6'], ['#f9b9c6', '#fbd0d8', '#f29fb3'], ['#ffd0ae', '#ffe2c9', '#fbbd98']; IV = ['#fffaf0', '#fff1e4']
rows = [[('hyd', LV), ('tulip', IV), ('peony', LV), ('daisy', IV), ('hyd', LV)], [('peony', BL), ('rose', BL), ('hyd', BL), ('peony', IV), ('tulip', BL)], [('rose', AP), ('daisy', IV), ('peony', AP), ('rose', BL), ('tulip', AP)]]
for s, row in enumerate(rows):
    for i, (k, c) in enumerate(row): x = -2.5+i*.575+R.uniform(-.03, .03); y = -.55-s*.48; z = [.83, .47, .13][s]; bucket(x, y, z, R.choice([ZN, ZN, TC, CR])); bunch(F, x, y, z+.32, k, c, .25, 24 if k != 'hyd' else 11, .27, .68 if k != 'hyd' else .82, 30)
# 棚下吊花
for x in (-2.3, -1.1, .1): 
    tube([(x, -1.1, 2.5), (x, -1.1, 2.2)], .008, IR); ball(x, -1.1, 2.1, .15, mat('#8a5c38', .9), (1, 1, .75)); bunch(F, x, -1.1, 2.1, 'blossom', ['#fff6ea', '#fbd0d8'], .2, 22, .05, .6, 26, False)
    for k in range(5):
        a = R.random()*6.28; L = R.uniform(.25, .5); q = [(x+math.cos(a)*(.14+j*.02), -1.1+math.sin(a)*(.14+j*.02), 2.12-L*j/5) for j in range(6)]; tube(q, .006, mat('#5d8f4e'), 1)
        for w in q[1:]: obj(F['leaf2'], w, (R.uniform(.8, 1.6), R.uniform(-.5, .5), a+R.random()), .55)
# 门边大盆、黑板、木箱
cyl(.78, -.55, 0, .26, .5, TC, .34, 32); tube([(.78, -.55, .45), (.8, -.55, 1.0), (.78, -.55, 1.35)], .03, WD)
for i in range(230):
    n_ = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(); p = Vector((.78, -.55, 1.62))+n_*.36*R.uniform(.8, 1.05); e = up(n_); e.rotate_axis('Z', R.random()*6); obj(F[R.choice(['leaf', 'leaf2'])], p, e, R.uniform(.55, .85)); 
    if i % 9 == 0: ball(*(p+n_*.05), .055, mat('#f7c46a', .45, sss=.2))
bunch(F, .78, -.6, .5, 'blossom', WH, .26, 9, .05, .8, 10, False)
cb = bpy.data.objects.new('cb', None); link(cb); cb.location = (2.35, -1.5, 0); cb.rotation_euler = (-.16, 0, .22)
for o in [box(0, 0, .08, .78, .05, 1.1, WD, .015), box(0, -.03, .17, .64, .03, .9, mat('#5a4640', .9), .01), text('今日', 0, -.05, .93, .44, mat('#fff6e4', .9), FT, ex=.003), text('鲜花', 0, -.05, .68, .44, mat('#ffc2cf', .9), FT, ex=.003)]: o.parent = cb
fl = obj(F['rose'], (0, -.07, .3), (pi/2, 0, 0), .9, rgb('#f9b9c6')); fl.parent = cb
for x, y, c, k in [(-3.3, -1.3, BL, 'hyd'), (-3.45, -.45, IV, 'peony'), (3.25, -.55, LV, 'hyd')]: cyl(x, y, 0, .24, .44, TC, .31, 32); bunch(F, x, y, .42, k, c, .34, 15 if k == 'hyd' else 26, .26, .86, 44)
box(.45, -2.25, .0, .8, .46, .26, WD, .015)
for i in range(3): bunch(F, .2+i*.25, -2.25, .24, ['tulip', 'daisy', 'blossom'][i], [AP, IV, BL][i], .15, 12, .16, .6, 16)
# 右上垂下来的藤花
def vine(path, w, dens):
    for (a, b) in zip(path, path[1:]):
        a = Vector(a); b = Vector(b); L = (b-a).length
        for i in range(int(L*dens)):
            p = a.lerp(b, R.random())+Vector((R.gauss(0, w), R.uniform(-.2, .0), R.gauss(0, w))); e = (1.57+R.uniform(-.7, .5), R.uniform(-.9, .9), 1.57+R.uniform(-1.2, 1.2))
            if R.random() < .7: obj(F[R.choice(['leaf', 'leaf', 'leaf2'])], p, e, R.uniform(.55, .95))
            else: q = up((R.uniform(-.5, .5), -1, R.uniform(-.1, .6))); obj(F['blossom'], p+Vector((0, -.07, 0)), q, R.uniform(.6, .9), rgb(R.choice(['#f7a8ba', '#fbc6d1', '#fde0e4', '#f391a8'])))
vine([(-2.95, -.15, .9), (-2.85, -.15, 2.2), (-2.8, -.2, 3.4), (-2.6, -.45, 4.05)], .13, 300); vine([(-2.7, -.5, 4.02), (-1.7, -.55, 4.06), (-1.0, -.55, 4.02)], .09, 260)
# 壁灯
for x in (-2.72, 2.5): tube([(x, -.15, 2.55), (x, -.38, 2.62), (x, -.38, 2.5)], .016, IR); cyl(x, -.38, 2.28, .075, .2, mat('#ffe0a0', .4, emit=9), .095, 8); obj(lathe([(.0, .1), (.13, 0)], IR, 8), (x, -.38, 2.47))
for z in (1.1,):
    box(2.93, 1.75, z, .08, 1.0, 1.4, mat('#ffd9a0', .5, emit=.35), 0)
    for dy in (-.55, .55): box(2.94, 1.75+dy, z-.08, .16, .12, 1.6, CR, .02)
    for zz in (z-.14, z+1.4): box(2.96, 1.75, zz, .24, 1.34, .12, CR, .02)
    box(2.96, 1.75, z, .06, .05, 1.4, CR, .01); box(2.96, 1.75, z+.75, .06, 1.0, .05, CR, .01)
ball(3.0, 1.75, 4.9, .0001, CR)
# 光
light('SUN', (0, 0, 0), 6.6, '#ffddb0', .05, (math.radians(56), 0, math.radians(-27))); light('AREA', (5, -6, 5), 200, '#ffe9dc', 5, (math.radians(55), 0, math.radians(40)))
W, H, S = (480, 620, 24) if Q else (1080, 1400, 72)
setup(W, H, S, (.4, -1, .24), (0, -.2, 2.85), 9.1, ('#e3e2f2', .95), '#f7cdb4', '/home/claude/bl/round_q%s.png' % ('b' if ALT else '') if Q else ('/home/claude/bl/sign%s.png' if '--sign' in sys.argv else '/home/claude/bl/round%s.png').replace('%s', '{}').format('b' if ALT else '')); print('objs', len(bpy.data.objects))
if '--sign' in sys.argv: c = bpy.context.scene.render; c.use_border = True; c.use_crop_to_border = True; c.border_min_x, c.border_max_x, c.border_min_y, c.border_max_y = .2, .8, .46, .6
render()
