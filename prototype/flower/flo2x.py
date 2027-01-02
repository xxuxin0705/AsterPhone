# 花店里面的底稿：python flo.py heads|pots|shop|desk [--q]。画法照旧走 illA2.py
import sys; WHAT = sys.argv[1]; Qk = '--q' in sys.argv; PT_ = int(sys.argv[2]); sys.argv = ['x']
from lib import *
import numpy as np, json, os
reset(); R.seed(3); os.makedirs('fl', exist_ok=True)
pm = lambda c, r=.7: mat(c, r, 0, .0, .0, .0)
# ---- 花：一圈圈花瓣 ----
IDX = [0]
def petal(L, W, t0, t1, r0, z0, cup=.25, tip=.55, notch=0, wave=0, tw=.2, nu=14, nt=16, ph=0):
    """从花心往外长一片：t0→t1 是张开的角度（0 朝上，90 摊平）；tip 越小越尖"""
    v = []; r, z = r0, z0; c0 = 1-min(.62, (.35+.75*tip)*W/L) if tip > .3 else .42; ts = [math.sin(i/nt*pi/2)**1.0 for i in range(nt+1)]; p_ = 0
    for i, t in enumerate(ts):
        a = math.radians(t0+(t1-t0)*t); ds = (t-p_)*L; p_ = t; r += math.sin(a)*ds; z += math.cos(a)*ds
        w = W*(.38+.62*math.sin(pi/2*min(1, t/c0)))*(1 if t <= c0 else max(.0, 1-((t-c0)/(1-c0))**2)**(.5 if tip > .3 else .95))+.004
        for j in range(nu+1):
            s = j/nu*2-1; c = cup*s*s*w+tw*s*w; nt_ = -notch*.13*L*math.exp(-(s/.34)**2)*max(0, (t-.72)/.28)**2; wv = wave*t**3
            fr = wv*.035*L*math.sin(s*9+ph); dz = wv*.05*L*math.cos(s*7+ph); v.append((r-math.cos(a)*c+math.sin(a)*(nt_+fr)+math.cos(a)*-dz, s*w, z+math.sin(a)*c+math.cos(a)*(nt_+fr)+math.sin(a)*dz))
    return v, [(i*(nu+1)+j, i*(nu+1)+j+1, (i+1)*(nu+1)+j+1, (i+1)*(nu+1)+j) for i in range(nt) for j in range(nu)]
def rings(M, spec):
    for q, (n, c, kw) in enumerate(spec):
        for i in range(n):
            k = dict(kw); k['ph'] = R.uniform(0, 6); k['L'] *= R.uniform(.95, 1.05); v, f = petal(**k); a = i/n*2*pi+q*.9+R.uniform(-.05, .05); me = mesh('pt', v, f, pm(c), True); o = obj(me); o.matrix_world = M @ Matrix.Rotation(a, 4, 'Z'); m_ = o.modifiers.new('s', 'SOLIDIFY'); m_.thickness = .02; IDX[0] += 1; o.pass_index = 10+IDX[0]*7 % 97
def put(o, M): o.matrix_world = M @ o.matrix_basis; return o
G1, G2, G3 = '#8ccf7a', '#6db868', '#a9dc8c'
def leafy(M, L, W, c=G2, a=(20, 60)): v, f = petal(L=L, W=W, t0=a[0], t1=a[1], r0=.03, z0=0, cup=.2, tip=.1); o = obj(mesh('lf', v, f, pm(c), True)); o.matrix_world = M
P = lambda L, W, t0, t1, r0=.08, z0=0, **k: dict(L=L, W=W, t0=t0, t1=t1, r0=r0, z0=z0, **k)
def core(M, r, z, c, s=(1, 1, 1)): put(ball(0, 0, z, r, pm(c), s), M)
def rose(M, C=('#ec6f93', '#f4849f', '#fb9bb2', '#ffb3c4', '#ffc8d3')): core(M, .2, .5, '#e2608a', (1, 1, 1.3)); core(M, .34, .1, '#ec6f93'); rings(M, [(2, C[0], P(.56, .34, 8, -14, .17, .25, cup=.9, tip=1, tw=.5)), (3, C[1], P(.66, .44, 4, 16, .25, .12, cup=.7, tip=1, tw=.35)), (4, C[2], P(.74, .55, -4, 38, .21, .1, cup=.45, tip=1)), (5, C[3], P(.88, .62, 12, 74, .26, 0, cup=.28, tip=1)), (5, C[4], P(1.02, .68, 34, 106, .26, -.08, cup=.16, tip=1))])
def peony(M): core(M, .3, .05, '#ffb35e'); rings(M, [(7, '#ffd68f', P(.34, .06, 0, 30, .04, .1, tip=.9)), (5, '#ff9db6', P(.62, .4, -10, 20, .18, .05, cup=.5, tip=1, notch=.8)), (6, '#ffb0c4', P(.8, .5, 2, 46, .22, 0, cup=.4, tip=1, notch=.8)), (7, '#ffc6d4', P(.98, .55, 20, 78, .24, -.05, cup=.25, tip=1, notch=.8)), (7, '#ffdde6', P(1.14, .6, 42, 106, .24, -.1, cup=.15, tip=1, notch=.8))])
def carn(M): core(M, .22, .3, '#ef7d5c'); rings(M, [(4, '#f58a68', P(.5, .28, -10, 20, .06, .16, cup=.5, tip=1, wave=1.5)), (6, '#fa9a78', P(.68, .36, 4, 48, .1, .08, cup=.35, tip=1, wave=1.6)), (8, '#ffae8e', P(.84, .38, 24, 78, .12, 0, tip=1, wave=1.7)), (9, '#ffc7ae', P(.96, .4, 48, 104, .12, -.06, tip=1, wave=1.7))])
def daisy(M): rings(M, [(12, '#fffdf7', P(.84, .165, 84, 98, .24, 0, cup=.1, tip=1)), (12, '#fff3e6', P(.84, .15, 90, 102, .22, -.05, cup=.1, tip=1))]); put(ball(0, 0, .03, .33, pm('#ffd257'), (1, 1, .55)), M)
def cosmos(M): rings(M, [(8, '#d79bea', P(.98, .3, 82, 95, .12, 0, cup=.12, tip=.9, notch=.9))]); put(ball(0, 0, .03, .17, pm('#ffd257'), (1, 1, .6)), M); rings(M, [(8, '#b974d4', P(.34, .1, 78, 84, .12, .025, tip=.2))])
def sunf(M):
    core(M, .56, -.1, '#e09a2a', (1, 1, .3))
    rings(M, [(15, '#ffcf3f', P(.66, .15, 78, 92, .5, .03, cup=.12, tip=.12)), (15, '#ffb92e', P(.72, .15, 88, 102, .48, -.04, cup=.12, tip=.12))]); put(ball(0, 0, 0, .55, pm('#a8714b'), (1, 1, .36)), M)
    for i in range(70): a = i*2.39996; q = .5*math.sqrt(i/70); put(ball(math.cos(a)*q, math.sin(a)*q, .18*math.sqrt(max(0, 1-(q/.56)**2))+.01, .035, pm('#c98f5c' if i > 30 else '#8a5a3c')), M)
def lily(M):
    core(M, .14, .0, '#dff0b8')
    rings(M, [(3, '#ffe9ec', P(1.3, .34, 24, 112, .07, 0, cup=.3, tip=.15)), (3, '#ffdbe2', P(1.25, .3, 30, 118, .07, -.03, cup=.3, tip=.15))])
    for i in range(6): a = i*pi/3+.3; p = [(0, 0, 0), (math.cos(a)*.14, math.sin(a)*.14, .5), (math.cos(a)*.34, math.sin(a)*.34, .84)]; put(tube(p, .02, pm('#cfe8a8')), M); put(ball(*p[2], .065, pm('#f08a4b'), (1.5, .8, .8)), M)
def tulip(M, C=('#ff8f8f', '#ffa9a4')): rings(M, [(3, C[0], P(1.5, .52, 66, -22, .05, 0, cup=.5, tip=.5)), (3, C[1], P(1.42, .54, 74, -16, .08, -.03, cup=.45, tip=.5))])
def hyd(M):
    core(M, .76, 0, '#8fabee')
    for i in range(40):
        z = 1-i/40*1.3; a = i*2.39996; q = math.sqrt(max(0, 1-z*z)); d = Vector((math.cos(a)*q, math.sin(a)*q, z)); m = M @ Matrix.Translation(d*.84) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(R.random()*6, 4, 'Z') @ Matrix.Scale(.34, 4); c = R.choice(['#9db9f7', '#b3c8fb', '#c6bffa', '#a6d2fb']); k0 = IDX[0]; rings(m, [(4, c, P(.8, .44, 74, 94, .1, 0, cup=.1, tip=1))]); put(ball(0, 0, .07, .15, pm('#fff3c0')), m)
def lav(M):
    put(tube([(0, 0, -1), (0, 0, 1.7)], .045, pm(G2)), M)
    for j in range(8):
        n = 5 if j < 6 else 3; w = .25*(1-.085*j)
        for i in range(n): a = i*2*pi/n+j*.63; o = put(ball(math.cos(a)*w, math.sin(a)*w, -.05+j*.235, .135*(1-.05*j), pm(['#a98be8', '#bfa6f5', '#9c7ee0'][(i+j) % 3]), (1, 1, 1.25)), M); IDX[0] += 1; o.pass_index = 10+IDX[0]*7 % 97
    put(ball(0, 0, 1.84, .1, pm('#bfa6f5'), (1, 1, 1.5)), M)
def gyp(M):
    put(tube([(0, 0, -.95), (0, 0, -.2)], .035, pm(G2)), M); tips = [(-.72, .35), (-.42, .78), (0, 1.02), (.42, .8), (.74, .38), (-.2, .4), (.24, .44)]
    for bx, bz in tips:
        put(tube([(0, 0, -.35), (bx*.45, 0, bz*.4-.05), (bx, 0, bz)], .02, pm(G1)), M)
        for i in range(6):
            a = i*pi/3+R.uniform(-.3, .3); q = R.uniform(.2, .3) if i else .02; x, z = bx+math.cos(a)*q, bz+math.sin(a)*q*.85+.06; y = R.uniform(-.25, .05); put(tube([(bx*.85, 0, bz*.8), (x, y, z)], .012, pm(G1)), M); m = M @ Matrix.Translation((x, y-.05, z)) @ Matrix.Rotation(1.35+R.uniform(-.3, .3), 4, 'X') @ Matrix.Scale(.2, 4); rings(m, [(6, '#ffffff', P(.72, .3, 72, 95, .1, 0, tip=1))]); put(ball(0, 0, .06, .2, pm('#ffe9b0')), m)
def euc(M):
    put(tube([(0, 0, -.95), (.06, 0, .4), (-.03, 0, 1.75)], .04, pm('#a0b585')), M)
    for j in range(8):
        for s in (-1, 1): k = .30*(1-.06*j); o = ball(0, 0, 0, k, pm(['#9fcfb4', '#b6dec6', '#8cc0a4'][j % 3]), (1, .12, .86)); o.location = (s*k*.92+.02, -.06-.01*j, -.5+j*.3+(.13 if s > 0 else 0)); o.rotation_euler = (.25, s*-.55, s*.25); IDX[0] += 1; o.pass_index = 10+IDX[0]*7 % 97; bpy.context.view_layer.update(); put(o, M)
    o = ball(-.03, -.05, 1.9, .14, pm('#b6dec6'), (.7, .15, 1.2)); put(o, M)
# ---- 第二排：细枝条、小朵的 ----
BR = '#a9806a'
def wee(M, x, y, z, k, col, n=5, L=.8, Wd=.36, heart='#ffd257', tilt=1.3, notch=0, tip=1, h=.16): m = M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(tilt+R.uniform(-.25, .25), 4, 'X') @ Matrix.Rotation(R.uniform(0, 6), 4, 'Z') @ Matrix.Scale(k, 4); rings(m, [(n, col, P(L, Wd, 70, 96, .1, 0, tip=tip, notch=notch, cup=.2))]); put(ball(0, 0, .06, h, pm(heart), (1, 1, .7)), m)
def bez(p, n=14): return [tuple(sum(c*q[i] for c, q in zip(((1-t)**3, 3*t*(1-t)**2, 3*t*t*(1-t), t**3), p)) for i in range(3)) for t in [k/n for k in range(n+1)]]
def stick(M, p, r, c): q = bez(p); put(tube(q, r, pm(c)), M); return q
def ranun(M): core(M, .26, .22, '#ffd9a0'); rings(M, [(5, '#ff9fb4', P(.52, .36, -6, 6, .2, .12, cup=.8, tip=1)), (6, '#ffaec0', P(.62, .42, 4, 24, .3, .08, cup=.6, tip=1)), (7, '#ffbdcc', P(.7, .46, 12, 44, .36, .04, cup=.45, tip=1)), (8, '#ffccd8', P(.78, .48, 26, 72, .38, 0, cup=.3, tip=1)), (9, '#ffdbe4', P(.86, .5, 48, 100, .36, -.05, cup=.2, tip=1))])
def clem(M):
    rings(M, [(6, '#a796ee', P(1.1, .34, 74, 98, .1, 0, cup=.2, tip=.35)), (6, '#c0b2f8', P(.95, .09, 76, 90, .12, .03, cup=.1, tip=.3))]); put(ball(0, 0, .06, .17, pm('#ffe9b0'), (1, 1, .8)), M)
    for i in range(14): a = i*2*pi/14; put(tube([(0, 0, .08), (math.cos(a)*.3, math.sin(a)*.3, .2)], .02, pm('#ffe9b0')), M)
def lotus(M): core(M, .24, .1, '#c9dd8a', (1, 1, .9)); rings(M, [(5, '#ffb9cb', P(1.1, .36, 10, -6, .2, .02, cup=.5, tip=.35)), (7, '#ffcbd8', P(1.2, .4, 42, 20, .2, 0, cup=.4, tip=.35)), (8, '#ffdde6', P(1.25, .42, 72, 50, .2, -.05, cup=.35, tip=.35)), (6, '#ffeaf0', P(1.2, .4, 92, 80, .18, -.1, cup=.3, tip=.35))])
def cherry(M):
    q = stick(M, [(0, 0, 0), (-.1, 0, 1.5), (.75, 0, 2.3), (.55, 0, 4.1)], .05, BR); s1 = stick(M, [q[5], (-.3, -.05, 2.1), (-.75, -.05, 2.3), (-1.0, -.05, 2.95)], .035, BR); s2 = stick(M, [q[9], (.9, -.05, 2.9), (1.15, -.05, 3.0), (1.25, -.05, 3.35)], .03, BR)
    for S, ks in ((q, (6, 8, 10, 11, 13, 14)), (s1, (5, 8, 11, 14)), (s2, (8, 14))):
        for k in ks:
            for j in range(R.choice((2, 2, 3))): x, y, z = S[k]; wee(M, x+R.uniform(-.24, .24), -.12-.05*j, z+R.uniform(-.16, .2), R.uniform(.26, .32), R.choice(['#ffe3ea', '#fff0f3', '#ffd3de']), notch=1, heart='#f0a04b', h=.13)
    for x, z in ((-1.02, 3.1), (.53, 4.28), (-.45, 2.55), (1.3, 3.55)): put(ball(x, -.05, z, .1, pm('#ffc3d1'), (.8, .8, 1.15)), M)
def plum(M):
    K_ = '#8a5f50'; sg = lambda p, r: put(tube(p, r, pm(K_)), M)
    sg([(0, 0, 0), (.08, 0, .8), (-.12, 0, 1.45), (.28, 0, 2.15), (.12, 0, 2.8), (.5, 0, 3.5), (.45, 0, 4.15)], .05); sg([(-.12, 0, 1.45), (-.55, 0, 1.95), (-.72, 0, 2.6), (-1.12, 0, 3.05)], .036); sg([(.28, 0, 2.15), (.8, 0, 2.4), (1.05, 0, 2.95)], .034); sg([(.12, 0, 2.8), (-.2, 0, 3.2), (-.25, 0, 3.6)], .026)
    for x, z, k in ((-.1, 1.62, .36), (-.58, 2.1, .38), (-.8, 2.72, .36), (.36, 2.3, .36), (.9, 2.5, .36), (.12, 2.95, .38), (.5, 3.45, .35), (-.22, 3.35, .3)):
        m = M @ Matrix.Translation((x, -.16, z)) @ Matrix.Rotation(1.35+R.uniform(-.2, .2), 4, 'X') @ Matrix.Rotation(R.uniform(0, 6), 4, 'Z') @ Matrix.Scale(k, 4); rings(m, [(5, R.choice(['#ff8ba4', '#ff9db2', '#ffb0c0']), P(.82, .5, 66, 92, .08, 0, tip=1, cup=.28))]); put(ball(0, 0, .08, .12, pm('#ffd257'), (1, 1, .7)), m)
        for i in range(9): a = i*2*pi/9; e = (math.cos(a)*.34, math.sin(a)*.34, .22); put(tube([(0, 0, .08), e], .016, pm('#ffe9b0')), m); put(ball(*e, .045, pm('#ffd257')), m)
    for x, z in ((-1.13, 3.08), (1.06, 3.0), (.45, 4.18), (-.26, 3.66), (.62, 3.85), (-.5, 1.85), (1.0, 2.75)): put(ball(x, -.05, z, .11, pm('#ff8ba4')), M); put(ball(x, -.04, z-.09, .06, pm('#9c5a52')), M)
def fern(M):
    q = stick(M, [(0, 0, 0), (-.15, 0, 1.6), (.1, 0, 2.9), (1.1, 0, 3.7)], .035, '#8db56a')
    for k in range(4, 15):
        x, y, z = q[k]; d = Vector(q[min(14, k+1)])-Vector(q[k-1]); d.normalize(); n = Vector((d.z, 0, -d.x)); l = .95*math.sin(min(1, (16-k)/9)*pi/2)*(.55+.45*min(1, (k-3)/3))
        for s in (-1, 1):
            e = lambda t: Vector((x, -.02, z))+n*s*l*t+d*l*(.35*t-.28*t*t)
            put(tube([tuple(e(t/5)) for t in range(6)], .018, pm('#8db56a')), M)
            for t in range(1, 10):
                p = e(t/9.3); w = .17*(1.1-t/11); v = (n*s*.55+d*.85).normalized(); o = ball(0, 0, 0, 1, pm(['#a5d37f', '#8fc672', '#bfe296'][(t+k) % 3]), (w*.42, .03, w)); o.rotation_euler = (0, math.atan2(v.x, v.z), 0); o.location = (p.x, -.05, p.z); bpy.context.view_layer.update(); put(o, M)
def delph(M):
    put(tube([(0, 0, 0), (0, 0, 3.6)], .045, pm(G2)), M)
    for j in range(13):
        z = .95+j*.2; w = .36*(1-.055*j); n = 4 if j < 8 else 3
        for i in range(n): a = i*2*pi/n+j*.75; x, y = math.cos(a)*w, math.sin(a)*w; y < .2 and (wee(M, x, y-.1, z, .31*(1-.035*j), ['#a9c4fb', '#93b2f6', '#c5d6ff'][(i+j) % 3], heart='#fff6e0', h=.14, tilt=1.45) if j < 9 else put(ball(x, y-.05, z, .11-.006*(j-9), pm(['#c5d6ff', '#b9dca6'][j > 10]), (1, 1, 1.2)), M))
    put(ball(0, 0, 3.62, .07, pm('#b9dca6'), (1, 1, 1.5)), M)
def berry(M):
    for p, ks in (([(0, 0, 0), (-.05, 0, 1.3), (-.5, 0, 2.2), (-.95, 0, 3.2)], (7, 9, 11, 14)), ([(0, 0, .6), (.05, 0, 1.7), (.05, 0, 2.5), (.2, 0, 3.7)], (8, 10, 12, 14)), ([(0, 0, .4), (.2, 0, 1.4), (.8, 0, 2.0), (1.15, 0, 2.7)], (8, 11, 14))):
        q = stick(M, p, .035, BR)
        for k in ks:
            x, y, z = q[k]; s = R.choice((-1, 1)); x += s*.1
            for i in range(R.choice((3, 4, 5))): a = i*2.4; put(ball(x+math.cos(a)*.13, -.1-.03*i, z+math.sin(a)*.13, R.uniform(.11, .145), pm(R.choice(['#ffb3c6', '#ffd3dc', '#ffc2cf'])), (1, 1, 1)), M); IDX[0] += 1
            o = ball(0, 0, 0, 1, pm(G2), (.07, .03, .17)); o.rotation_euler = (0, -s*.9, 0); o.location = (x-s*.26, -.05, z-.06); bpy.context.view_layer.update(); put(o, M)
def orchid(M):
    q = stick(M, [(0, 0, 0), (-.25, 0, 1.9), (-.05, 0, 3.6), (1.35, 0, 3.3)], .045, G2)
    for k, s in ((5, .44), (7, .45), (9, .42), (11, .38)):
        x, y, z = q[int(k)]; m = M @ Matrix.Translation((x+(.2 if int(k) % 2 else -.16), -.2, z)) @ Matrix.Rotation(1.4, 4, 'X') @ Matrix.Rotation(pi/2, 4, 'Z') @ Matrix.Scale(s, 4)
        rings(m, [(3, '#fff3f8', P(1.0, .32, 80, 98, .08, -.06, tip=.8))]); 
        for a in (pi/2, -pi/2): v, f = petal(**P(1.0, .62, 74, 92, .06, .02, cup=.15, tip=1)); o = obj(mesh('pt', v, f, pm('#ffffff'), True)); o.matrix_world = m @ Matrix.Rotation(a+.0, 4, 'Z'); IDX[0] += 1; o.pass_index = 10+IDX[0]*7 % 97
        put(ball(-.16, 0, .12, .2, pm('#f08ab4'), (1.3, .8, .8)), m); put(ball(0, 0, .2, .09, pm('#ffd257')), m)
    for k, s in ((13, .14), (14, .1)): x, y, z = q[k]; put(ball(x, -.1, z-.06, s, pm('#e6f0c4'), (.85, .85, 1.2)), M)
def pod(M):
    put(tube([(0, 0, 0), (0, 0, 1.2)], .07, pm(G2)), M); obj_ = obj(lathe([(0, 1.1), (.12, 1.12), (.3, 1.45), (.62, 1.85), (.66, 1.95), (.6, 2.02), (0, 2.02)], pm('#a8d08c'), 48)); m = M @ Matrix.Translation((0, 0, 1.1)) @ Matrix.Rotation(.42, 4, 'X') @ Matrix.Translation((0, 0, -1.1)); put(obj_, m)
    for i in range(13): a = i*2.39996; q = .5*math.sqrt(i/13); put(ball(math.cos(a)*q, math.sin(a)*q, 2.03, .068, pm('#6f9a5e'), (1, 1, .5)), m)
def blade(M):
    for p, w in (([(0, 0, 0), (-.2, 0, 1.6), (-.35, 0, 3.0), (.45, 0, 4.3)], .15), ([(0, .05, 0), (.25, .05, 1.2), (.7, .05, 2.2), (1.35, .05, 2.1)], .13), ([(0, .05, 0), (-.25, .05, 1.0), (-.5, .05, 1.9), (-1.15, .05, 2.3)], .12)):
        q = bez(p, 22); v = []
        for i, a in enumerate(q): b_, c_ = Vector(q[max(0, i-1)]), Vector(q[min(22, i+1)]); d = (c_-b_).normalized(); n = Vector((d.z, 0, -d.x)); t = i/22; k = w*min(1, .45+t*2.2)*math.sqrt(max(0, 1-max(0, (t-.35)/.65)**2)); A_ = Vector(a); v += [tuple(A_-n*k), tuple(A_+Vector((0, -.06, 0))), tuple(A_+n*k)]
        f = [(i*3+j, i*3+j+1, i*3+j+4, i*3+j+3) for i in range(22) for j in range(2)]; o = obj(mesh('bd', v, f, pm(R.choice(['#8cc07a', '#7db573'])), False)); o.matrix_world = M; IDX[0] += 1; o.pass_index = 10+IDX[0]*7 % 97
def muguet(M):
    q = stick(M, [(0, 0, 0), (-.1, 0, 1.2), (.0, 0, 2.3), (.75, 0, 2.75)], .035, G1)
    for s, L_ in ((-1, 2.0), (1, 1.6)): leafy(M @ Matrix.Rotation(pi if s < 0 else 0, 4, 'Z') @ Matrix.Translation((.0, .1*s, 0)), L_, .34, G2, (6, 34))
    for i, k in enumerate((5, 7, 8, 10, 11, 12, 14)):
        x, y, z = q[k]; s = -1 if i % 2 else 1; e = (x+s*.24, -.12, z-.14); put(tube([(x, 0, z), (x+s*.18, -.08, z+.04), e], .015, pm(G1)), M); g = .17*(1-.05*i); o = obj(lathe([(0, 0), (g*.7, -.02*g), (g, -.6*g), (g*.86, -1.15*g), (g*1.12, -1.5*g), (g*.9, -1.42*g)], pm('#ffffff'), 32)); o.location = e; bpy.context.view_layer.update(); put(o, M)
def spray(M):
    T = [(-.85, 2.1, .30), (-.35, 2.75, .34), (.4, 2.55, .36), (.95, 1.95, .30), (.05, 1.95, .34)]; put(tube([(0, 0, 0), (0, 0, .9)], .045, pm(G2)), M)
    for x, z, k in T: stick(M, [(0, 0, .8), (x*.2, 0, 1.3), (x*.8, 0, z*.7), (x, 0, z)], .03, G2); m = M @ Matrix.Translation((x, -.15, z)) @ Matrix.Rotation(1.15, 4, 'X') @ Matrix.Scale(k*1.25, 4); rings(m, [(3, '#ff8fab', P(.6, .44, 0, 10, .18, .15, cup=.8, tip=1)), (5, '#ffa6bc', P(.75, .55, 6, 46, .22, .05, cup=.4, tip=1)), (6, '#ffbccc', P(.92, .58, 32, 96, .22, 0, cup=.2, tip=1))])
    for x, z in ((-.75, 2.75), (.9, 2.65), (-.05, 3.25)): stick(M, [(x*.4, 0, 1.6), (x*.6, 0, 2.0), (x, 0, z-.4), (x, 0, z-.1)], .022, G2); put(ball(x, -.05, z, .12, pm('#ffa6bc'), (.85, .85, 1.25)), M); put(ball(x, -.04, z-.12, .08, pm(G2)), M)
    for s, z in ((-1, .95), (1, 1.15), (-1, 1.35)): leafy(M @ Matrix.Translation((0, -.05, z)) @ Matrix.Rotation(pi if s < 0 else 0, 4, 'Z'), .6, .19, G2, (40, 75))
FL2 = [ranun, clem, plum, cherry, fern, delph, berry, orchid, pod, blade, muguet, spray]
FL = [rose, tulip, daisy, sunf, hyd, carn, lily, lav, gyp, cosmos, peony, euc]; UP = {tulip: .28, lav: 0, gyp: 0, euc: 0, hyd: .9}
# ---- 桶、花瓶 ----
def bucket(x, y, z, c, c2, k=1): obj(lathe([(0, 0), (.5*k, 0), (.68*k, 1.12*k), (.74*k, 1.14*k), (.74*k, 1.22*k), (.64*k, 1.22*k), (.5*k, .3*k)], pm(c), 48), (x, y, z)); obj(lathe([(.535*k, .2*k), (.575*k, .2*k), (.6*k, .34*k), (.56*k, .34*k)], pm(c2), 48), (x, y, z))
VP = [[(0, 0), (.5, 0), (.78, .5), (.72, 1.1), (.42, 1.5), (.46, 1.78), (.52, 1.84), (.4, 1.8)], [(0, 0), (.48, 0), (.5, .1), (.56, 1.9), (.6, 1.96), (.5, 1.94)], [(0, 0), (.4, 0), (.9, .42), (.98, .8), (.7, 1.18), (.56, 1.24), (.6, 1.32), (.48, 1.3)], [(0, 0), (.42, 0), (.5, .7), (.34, 1.3), (.56, 1.85), (.64, 1.9), (.5, 1.86)]]
def sm(p, n=5):   # 轮廓拐弯处磨圆
    for _ in range(2): p = [p[0]]+[q for a, b in zip(p, p[1:]) for q in ((a[0]*.75+b[0]*.25, a[1]*.75+b[1]*.25), (a[0]*.25+b[0]*.75, a[1]*.25+b[1]*.75))]+[p[-1]]
    return p
def vase(i, x, y, z, c, k=1): obj(lathe([(a*k, b*k) for a, b in sm(VP[i])], pm(c, .35), 64), (x, y, z))
WD, WD2, CR, PK, MN, PL = '#e0ac78', '#cf9763', '#fff2dd', '#ffb9c9', '#bfe5d0', '#fff9ef'
def roll(x, y, z, c, r=.36, h=.3, rot=(0, 0, 0)):
    for a, b, q in ((r, h, c), (r*.45, h+.02, '#fff6e6')): cyl(x, y, z, a, b, pm(q), seg=40, rot=rot, b=.03)
def scissors(x, y, z, rz):
    for s in (-1, 1):
        o = obj(mesh('bl', [(0, -.06, 0), (1.0, -.0, 0), (0, .09, 0), (0, -.06, .05), (1.0, 0, .05), (0, .09, .05)], [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], pm('#c9d3e0', .3))); o.location = (x, y, z); o.rotation_euler = (0, 0, rz+s*.14)
        a = rz+pi+s*-.28; cx, cy = x+math.cos(a)*.42, y+math.sin(a)*.42; tube([(cx+math.cos(t*pi/6)*.22, cy+math.sin(t*pi/6)*.16, z+.04) for t in range(13)], .06, pm('#ff8fa6'))
def can(x, y, z, k, c):
    cyl(x, y, z, .6*k, 1.0*k, pm(c), .52*k, 48); tube([(x-.5*k, y, z+.25*k), (x-1.0*k, y, z+.7*k), (x-1.3*k, y, z+1.15*k)], .09*k, pm(c)); ball(x-1.36*k, y, z+1.2*k, .17*k, pm(c), (.7, 1, 1)); tube([(x+.45*k, y, z+.85*k), (x+1.05*k, y, z+1.0*k), (x+1.0*k, y, z+.35*k), (x+.55*k, y, z+.2*k)], .07*k, pm(c)); tube([(x-.45*k, y, z+1.0*k), (x, y, z+1.45*k), (x+.45*k, y, z+1.0*k)], .06*k, pm(c))
def hang(x, y, z, cs):   # 倒挂的干花
    tube([(x, y, z), (x, y, z-.5)], .02, pm('#c9a27c'))
    for i in range(9): a = R.uniform(-.5, .5); l = R.uniform(1.0, 1.5); e = (x+math.sin(a)*l, y-R.uniform(.05, .3), z-.5-math.cos(a)*l); tube([(x, y, z-.45), e], .02, pm('#a9c08c')); ball(*e, R.uniform(.12, .18), pm(R.choice(cs)))
    cyl(x, y, z-.62, .1, .16, pm('#ff9db0'), b=.02)
# ---- 可以染色的花瓶（都画成白的，颜色在手机里染） ----
def rev(pts, mod=None, nu=120, col='#ffffff'):
    p = sm(pts); v = []
    for a, b in p:
        for j in range(nu): t = j/nu*2*pi; r_, z_ = mod(a, b, t) if mod else (a, b); v.append((math.cos(t)*r_, math.sin(t)*r_, z_))
    o = obj(mesh('vs', v, [(i*nu+j, i*nu+(j+1) % nu, (i+1)*nu+(j+1) % nu, (i+1)*nu+j) for i in range(len(p)-1) for j in range(nu)], pm(col, .35), True)); return o
WH = '#ffffff'
def V0(): rev([(0, 0), (.5, 0), (.52, .1), (.44, .18), (.86, .6), (.9, 1.05), (.62, 1.5), (.44, 1.62), (.5, 1.82), (.56, 1.9), (.44, 1.84)], lambda r, z, t: (r*(1+.025*math.cos(t*16)*(z < .7 and z > .2)), z)); [ball(math.cos(a)*q, math.sin(a)*q, z, .045, pm('#f2b3c0'), (1, 1, 1)) for a, z, q in ((-1.9, 1.15, .87), (-1.3, 1.0, .89), (-1.6, .8, .9), (-2.3, .85, .89), (-1.0, 1.25, .83), (-1.55, 1.35, .76), (-2.15, 1.38, .74), (-.75, .88, .9))]
def V1(): rev([(0, 0), (.3, 0), (.58, .3), (.62, .75), (.4, 1.25), (.16, 1.75), (.13, 2.4), (.16, 2.72), (.2, 2.76), (.12, 2.7)])
def V2(): rev([(0, 0), (.62, 0), (.6, .1), (.42, .68), (.56, .78), (.56, .86), (.36, 1.15), (.48, 1.5), (.48, 1.58), (.32, 1.86), (.42, 2.16), (.44, 2.22), (.32, 2.16)])
def V3():
    rev([(0, 0), (.55, 0), (.95, .3), (1.05, .72), (.85, 1.15), (.45, 1.36), (.44, 1.5), (.36, 1.58), (.5, 2.0), (.56, 2.06), (.42, 2.0)], lambda r, z, t: (r*(1+.045*abs(math.cos(t*5))*(z < 1.3)), z))
    for s in (-1, 1): tube([(s*.44, 0, 1.92), (s*.72, 0, 1.96), (s*.86, 0, 1.76), (s*.74, 0, 1.55), (s*.5, 0, 1.5)], .065, pm(WH)); ball(s*.64, -.05, 1.44, .12, pm(WH))
def V4(): rev([(0, 0), (.56, 0), (.58, .06), (.2, .16), (.16, .22), (.26, .36), (.26, .42), (.14, .55), (.3, .66), (.36, 1.3), (.44, 1.9), (.72, 2.3), (.86, 2.36), (.87, 2.42), (.7, 2.34)], lambda r, z, t: (r*(1+.035*math.cos(t*8)*max(0, (z-1.9)/.55)), z+.065*math.cos(t*8)*max(0, (z-1.9)/.55)))
def V5(): rev([(0, 0), (.6, .0), (.58, .06), (.16, .2), (.13, .28), (.24, .42), (.13, .56), (.2, .64), (.72, .9), (.78, 1.25), (.55, 1.62), (.3, 1.76), (.32, 2.1), (.46, 2.36), (.48, 2.38), (.34, 2.3)])
def V6(): rev([(0, 0), (.34, 0), (.4, .1), (.72, .75), (.7, 1.15), (.36, 1.7), (.24, 2.0), (.34, 2.3), (.4, 2.34), (.26, 2.26)], lambda r, z, t: (r*(1+.06*abs(math.sin(t*5+z*2.2))), z))
def V7(): rev([(0, 0), (.48, 0), (.5, .08), (.46, .14), (.95, .5), (1.0, .8), (.8, 1.12), (.46, 1.32), (.4, 1.5), (.46, 2.1), (.52, 2.16), (.38, 2.1)])
def V8(): rev([(0, 0), (.56, 0), (.6, .08), (.6, 1.35), (.44, 1.66), (.42, 1.84), (.62, 2.02), (.86, 2.1), (.9, 2.13), (.5, 2.0)], lambda r, z, t: (r*(1+.10*math.sin(t*2+.6)*(z > 1.9)), z+.13*math.sin(t*2+.6)*max(0, (z-1.8)/.3)))
def V9(): rev([(0, 0), (.44, 0), (.46, .1), (.48, .5), (.64, 1.6), (.62, 1.9), (.42, 2.12), (.44, 2.24), (.5, 2.28), (.38, 2.22)])
VS = [V0, V1, V2, V3, V4, V5, V6, V7, V8, V9]
PTS = {}
def floorless(): pass
W, H = 1260, 2800
if WHAT == 'heads':
    for i, f in enumerate(FL): cx, cz = (i % 4)*3.2, -(i//4)*3.2; M = Matrix.Translation((cx, 0, cz+(-.62 if f in (lav, gyp, euc) else -.5 if f is tulip else 0))) @ Matrix.Rotation(UP.get(f, 1.28), 4, 'X') @ Matrix.Scale(.95 if f not in (lily, tulip) else .9, 4); f(M)
    W, H = 4096, 1024; z_ = -3.2*PT_; cam = ((4.8, -30, z_), (4.8, 0, z_), 12.8)
elif WHAT == 'pots':
    for i, (c, c2) in enumerate((('#fffaf0', '#ffb9c9'), ('#a9c8f7', '#fffaf0'), ('#ffc3cf', '#fffaf0'), ('#bfe5d0', '#fffaf0'))): bucket(i*2.4, 0, 0, c, c2)
    for i, c in enumerate(('#fff6ea', '#bcdcf5', '#ffc6cf', '#ffe3a1')): vase(i, 9.9+i*2.4, 0, -.1, c)
    W, H = 4096, 800; cam = ((8.55, -30, 4.6), (8.55, 0, .9), 19.6)
elif WHAT == 'heads2':
    for i, f in enumerate(FL2): cx, cz = (i % 6)*3.2, -(i//6)*5; up = i not in (0, 1); M = Matrix.Translation((cx, 0, cz+(-2.3 if up else 0))) @ (Matrix.Identity(4) if up else Matrix.Rotation(.62 if f is lotus else 1.25, 4, 'X')); f(M)
    W, H = 3072, 1600; z_ = -5*(PT_//2); x_ = 3.2+9.6*(PT_ % 2); cam = ((x_, -30, z_), (x_, 0, z_), 9.6)
elif WHAT == 'vases':
    for i, f in enumerate(VS):
        n0 = set(bpy.data.objects); f()
        for o in set(bpy.data.objects)-n0: o.location.x += i*2.4
    W, H = 4096, 540; cam = ((10.8, -30, 5.2), (10.8, 0, 1.42), 24)
else:
    # 墙、桌子
    [box(x, .72, z, w, .05, h, pm('#fbe6d2'), 0) for x, z, w, h in ([(0, -2, 15, 24)] if WHAT == 'shop' else [(-5.4, -2, 4.2, 24), (5.4, -2, 4.2, 24), (0, -2, 7, 9), (0, 15.2, 7, 7)])]
    for i in range(9): box(-6.4+i*1.6, .6, -2, 1.6, .1, 24, pm(CR if i % 2 else '#ffebd8'), 0) if WHAT == 'shop' or abs(-6.4+i*1.6) > 3.3 else [box(-6.4+i*1.6, .6, z, 1.6, .1, h, pm(CR if i % 2 else '#ffebd8'), 0) for z, h in ((-2, 9.2), (15.1, 7))]
    box(0, -2.1, 3.3, 14, 5.2, .32, pm(WD), .1); [box(0, -4.66+k*1.05, 3.625, 14, .025, .006, pm(WD2), 0) for k in range(5)]
    box(0, -4.5, -3, 14, .2, 6.3, pm('#ffe1d2'), 0); [box(-5.25+i*2.1, -4.62, .2, 1.7, .08, 2.6, pm('#fff0e4'), .05) for i in range(6)]; box(0, -4.66, 3.0, 14, .1, .3, pm(CR), .04)
    if WHAT == 'shop':
        box(0, .5, 3.6, 7.5, .12, 10.6, pm('#ffe9cf'), .0)
        for x in (-3.72, 3.72): box(x, 0, 3.6, .24, 1.3, 10.7, pm(WD), .05)
        for j, z in enumerate((11.2, 8.2, 5.2)):
            box(0, -.05, z-.2, 7.3, 1.35, .2, pm(WD), .05); box(0, -.72, z-.34, 7.3, .08, .36, pm('#eebd8c'), .04)
            for i in range(4): PTS[f'b{j*4+i}'] = (-2.68+i*1.787, -.15, z)
        n = 15; w = 8.1/n
        for i in range(n): x = -4.05+w*(i+.5); c = pm(PK if i % 2 == 0 else PL); box(x, -.75, 14.35, w, 1.9, .1, c, .01, (.55, 0, 0)); box(x, -1.58, 13.45, w, .1, .45, c, .01); o = cyl(x, -1.53, 13.47, w/2, .1, c, seg=32, rot=(pi/2, 0, 0), b=.01)
        BP = [(-4.6+i*.46, -.1, 16.1-.55*math.sin(pi*i/20)) for i in range(21)]; tube(BP, .03, pm('#fff6ea'))
        for i in range(0, 20, 2): x0, z0, x1, z1 = BP[i][0], BP[i][2], BP[i+1][0]+.14, BP[i+1][2]; o = obj(mesh('fl', [(x0, 0, z0), (x1, 0, z1), ((x0+x1)/2, 0, min(z0, z1)-.72)], [(0, 2, 1)], pm(['#ffb9c9', '#ffe3a1', '#bfe5d0', '#bcd3f9', '#d9c4f5'][i//2 % 5])), (0, -.14, 0)); o.modifiers.new('s', 'SOLIDIFY').thickness = .04
        for x, c in ((-3.3, ['#f0a3b4', '#ffd0a8', '#fff0c4']), (3.3, ['#c7b3ee', '#f0a3b4', '#ffe7b8'])): pass
        box(-.1, -2.9, 3.63, 4.9, 2.3, .03, pm('#fff7ea'), .01, (0, 0, .05)); scissors(2.9, -3.2, 3.64, 2.2); roll(-3.3, -2.0, 3.64, '#ff9fb2'); roll(-3.25, -3.0, 3.64, '#a9c8f7', .3, .26); roll(3.25, -1.7, 3.64, '#ffe08f', .32, .28)
        PTS['paper'] = (-.1, -2.9, 3.68); PTS['count'] = (0, -4.66, 1.5)
    else:
        # 窗
        FW = pm('#fffaf2'); box(-3.25, .5, 7.2, .3, .5, 7.9, FW, .05); box(3.25, .5, 7.2, .3, .5, 7.9, FW, .05); box(0, .5, 14.9, 6.8, .5, .32, FW, .05); box(0, .5, 7.1, 6.8, .5, .3, FW, .05); box(0, .55, 7.2, .2, .3, 7.8, FW, .04); [box(0, .55, z, 6.5, .3, .18, FW, .04) for z in (11.9,)]
        box(0, .05, 6.85, 7.6, 1.3, .28, pm(WD), .08); tube([(-4.3, -.1, 15.7), (4.3, -.1, 15.7)], .09, pm(WD2)); [ball(s*4.35, -.1, 15.7, .2, pm(WD2)) for s in (-1, 1)]
        for s in (-1, 1):   # 纱帘往两边收
            nu, nt = 60, 24; v = []
            for i in range(nt+1):
                t = i/nt; z = 15.7-t*9.6; wd = 1.9-1.15*math.sin(min(1, t/.62)*pi/2)+(.5*max(0, t-.62)/.38); x0 = 4.35-.1*t
                for j in range(nu+1): u = j/nu; v.append((s*(x0-u*wd), -.1+.14*math.sin(u*34)*(.5+.5*wd/1.9), z))
            obj(mesh('cu', v, [(i*(nu+1)+j, i*(nu+1)+j+1, (i+1)*(nu+1)+j+1, (i+1)*(nu+1)+j) for i in range(nt) for j in range(nu)], pm('#ffd3dc'), True)); box(s*3.95, -.15, 9.5, .95, .5, .26, pm('#ff9db0'), .1)
        for i, (x, c) in enumerate(((-2.5, '#e8a07e'), (2.45, '#a9c8f7'))): obj(lathe([(0, 0), (.36, 0), (.48, .62), (.54, .64), (.54, .76), (.44, .76)], pm(c), 40), (x, -.1, 7.13)); [leafy(Matrix.Translation((x, -.1, 7.8)) @ Matrix.Rotation(k*2.4, 4, 'Z'), R.uniform(.8, 1.15), .24, R.choice([G1, G2, G3]), (10, R.uniform(55, 95))) for k in range(13)]
        can(3.3, -1.0, 3.63, 1.0, '#ffd980'); roll(-3.35, -3.3, 3.64, '#ff9fb2'); roll(-2.75, -3.75, 3.64, '#bfe5d0', .28, .24); scissors(2.7, -3.5, 3.64, 2.0)
        for i in range(5): o = ball(R.uniform(-2.2, 2.2), R.uniform(-3.9, -2.9), 3.66, .15, pm(R.choice(['#ffc9d6', '#fff0c4', '#ffb3c6'])), (1, .6, .15))
        PTS['vase'] = (0, -1.9, 3.62); PTS['vl'] = (-3.1, -1.0, 3.62); PTS['count'] = (0, -4.66, 1.5)
    cam = ((0, -34, 13.2), (0, 0, 8.55), 8.6)
light('SUN', (0, 0, 0), 3.1, '#fff1d8', .1, (math.radians(48), 0, math.radians(-30)))
setup(W, H, 24, (0, -1, 0), cam[1], cam[2], ('#cfe0ff', .8), '#ffffff', 'x')
sc = bpy.context.scene; c = sc.camera; c.location = cam[0]; c.rotation_euler = (Vector(cam[1])-Vector(cam[0])).to_track_quat('-Z', 'Y').to_euler(); c.data.sensor_fit = 'HORIZONTAL'; c.data.clip_end = 200
if WHAT in ('heads', 'pots', 'heads2', 'vases'): c.data.type = 'ORTHO'; c.data.ortho_scale = cam[2]
else: c.data.type = 'PERSP'; c.data.sensor_width = 36; c.data.lens = 36*(34-.0)/cam[2]
rr = sc.render; rr.resolution_x, rr.resolution_y = W, H; rr.resolution_percentage = 45 if Qk else 100; rr.film_transparent = True; rr.use_border = False
from bpy_extras.object_utils import world_to_camera_view as w2c
bpy.context.view_layer.update(); json.dump({k: [(lambda q: (q.x*W, (1-q.y)*H))(w2c(sc, c, Vector(p))), W*c.data.lens/36/(Vector(p)-c.location).length] for k, p in PTS.items()}, open('/tmp/j.json', 'w'))
vl = bpy.context.view_layer
for p in ('diffuse_color', 'diffuse_direct', 'diffuse_indirect', 'normal', 'z', 'emit', 'object_index'): setattr(vl, 'use_pass_'+p, True)
for o in bpy.data.objects:
    if o.type == 'LIGHT': o.visible_camera = False
sc.cycles.samples = 24; sc.cycles.max_bounces = 4; im = rr.image_settings; im.media_type = 'MULTI_LAYER_IMAGE'; im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; rr.filepath = f'/home/claude/bl/fl/{WHAT}_p{PT_}.exr'; render(); print('OK', WHAT)
