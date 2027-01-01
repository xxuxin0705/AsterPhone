# 毛茸茸的小猫：先用圆球和圆条融成一个身体，再按身上每一点的朝向长毛、上花纹
import numpy as np, bpy, math
from skimage.measure import marching_cubes
from mathutils import Vector
from lib import *
FUR = []; FACES = []
NR = np.random.default_rng(7)
lin = lambda h: np.array(rgb(h)[:3])
class Body:
    def __init__(s): s.p = []; s.fr = {}
    def ell(s, tag, c, r, k=.08, fur=1, flow=(1, 0, -.2), roll=0): s.p.append(('e', tag, np.array(c, float), np.array(r, float), k, fur, flow, roll)); return s
    def leg(s, tag, pts, rs, k=.06, fur=.6, flow=(0, 0, -1), flat=1):
        for a, b, r0, r1 in zip(pts, pts[1:], rs, rs[1:]): s.p.append(('c', tag, np.array(a, float), np.array(b, float), r0, r1, k, fur, flow if flow != 'along' else tuple(np.array(b)-np.array(a)), flat))
        return s
    def chain(s, tag, pts, rs, k=.06, fur=.6, n=9, flat=0):
        p = np.array(pts, float); q = np.vstack([2*p[0]-p[1], p, 2*p[-1]-p[-2]]); w = np.array([rs[0], *rs, rs[-1]], float); C = []; W = []
        for i in range(1, len(q)-2):
            for t in np.arange(n)/n: b = np.array([-t+2*t*t-t**3, 2-5*t*t+3*t**3, t+4*t*t-3*t**3, -t*t+t**3])/2; C.append(b@q[i-1:i+3]); W.append(b@w[i-1:i+3])
        C = np.array(C+[p[-1]]); W = np.array(W+[rs[-1]]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); s.p.append(('h', tag, C, W, L, flat, k, fur)); return s
    def along(s, q, P):   # 到这条线的距离、走到线的哪里、那里的方向
        C, W, L = q[2], q[3], q[4]; best = np.full(len(P), 9.); u = np.zeros(len(P)); T = np.zeros((len(P), 3))
        for a, b, r0, r1, l0, l1 in zip(C, C[1:], W, W[1:], L, L[1:]):
            B = b-a; t = np.clip((P-a)@B/(B@B), 0, 1); d = np.linalg.norm(P-a-t[:, None]*B, axis=1)-(r0+(r1-r0)*t); k = d < best; best[k] = d[k]; u[k] = (l0+(l1-l0)*t)[k]; T[k] = B/np.linalg.norm(B)
        return best, u, T
    def turn(s, H, M): s.H, s.M = np.array(H, float), M; [s.fr.__setitem__(id(q), 1) for q in s.p if q[1] in ('head', 'ear', 'muz')]
    def one(s, q, P):
        if id(q) in s.fr: P = (P-s.H)@s.M+s.H
        if q[0] == 'h':
            d = s.along(q, P)[0]
            if q[5]: e = -P[:, 2]+.004; h = np.clip(.5+.5*(d-e)/.07, 0, 1); d = e*(1-h)+d*h+.07*h*(1-h)   # 压在地上的那面是平的
            return d
        if q[0] == 'e':
            d = P-q[2]; c, w = math.cos(q[7]), math.sin(q[7]); d = np.stack([d[:, 0]*c+d[:, 2]*w, d[:, 1], -d[:, 0]*w+d[:, 2]*c], 1); n = np.linalg.norm(d/q[3], axis=1); m = np.linalg.norm(d/q[3]**2, axis=1); return n*(n-1)/np.maximum(m, 1e-6)
        a, b, r0, r1, fl = q[2], q[3], q[4], q[5], q[9]; S = np.array([1, 1/fl, 1]); X = (P-a)*S; B = (b-a)*S; t = np.clip(X@B/(B@B), 0, 1); return (np.linalg.norm(X-t[:, None]*B, axis=1)-(r0+(r1-r0)*t))*min(1, fl)
    def sdf(s, P):
        D = None
        for q in s.p:
            d = s.one(q, P); k = q[4] if q[0] == 'e' else q[6]
            if D is None: D = d
            else: h = np.clip(.5+.5*(D-d)/k, 0, 1); D = D*(1-h)+d*h-k*h*(1-h)
        return D
    def near(s, P): return np.argmin(np.stack([s.one(q, P) for q in s.p]), 0)
    def grad(s, P):
        e = .004; g = np.stack([s.sdf(P+np.eye(3)[i]*e)-s.sdf(P-np.eye(3)[i]*e) for i in range(3)], 1); return g/np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def front(s, x, z, off=.0):   # 从镜头这边看过去，碰到身体的那一点
        y = -2.0
        for _ in range(200):
            d = float(s.sdf(np.array([[x, y, z]]))[0]); y += max(d*.7, .0004)
            if d < .001: break
        return Vector((x, y-off, z))
def furmat(rough=.62):
    if 'fur' in bpy.data.materials: return bpy.data.materials['fur']
    m = bpy.data.materials.new('fur'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; p = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); a = n.new('ShaderNodeAttribute'); a.attribute_name = 'col'; l.new(a.outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .75; p.inputs['Specular IOR Level'].default_value = .15; return m
def furry(B, color, lo, hi, n=90000, L=.085, bare=(), step=.016, rad=.0036):
    ax = [np.arange(a, b, step) for a, b in zip(lo, hi)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); V = np.concatenate([B.sdf(c) for c in np.array_split(G.reshape(-1, 3), 20)]).reshape(G.shape[:3]); v, f, _, _ = marching_cubes(V, 0, spacing=(step,)*3); v = v+np.array(lo)
    me = mesh('catskin', [tuple(x) for x in v], [tuple(int(i) for i in t[::-1]) for t in f], furmat(), True); N = B.grad(v); c = color(v, N, B.near(v)); at = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([c*.93, np.ones((len(c), 1))], 1).ravel()); obj(me)
    t = v[f]; ar = np.linalg.norm(np.cross(t[:, 1]-t[:, 0], t[:, 2]-t[:, 0]), axis=1); i = NR.choice(len(f), n, p=ar/ar.sum()); a = NR.random((n, 2)); fl = a.sum(1) > 1; a[fl] = 1-a[fl]; P = t[i, 0]+(t[i, 1]-t[i, 0])*a[:, :1]+(t[i, 2]-t[i, 0])*a[:, 1:]
    for q, r in bare: P = P[np.linalg.norm(P-np.array(q), axis=1) > r]
    N = B.grad(P); K = B.near(P); fur = np.array([q[5] if q[0] == 'e' else q[7] for q in B.p])[K]; W = np.array([q[6] if q[0] == 'e' else (0, 0, -1) if q[0] == 'h' else q[8] for q in B.p], float)[K]
    for j, q in enumerate(B.p):
        if q[0] == 'h': k_ = K == j; W[k_] = B.along(q, P[k_])[2]*(-1 if q[1] == 'body' else 1)+np.array([0, 0, -.35]) if k_.any() else W[k_]   # 背上的毛从头往尾巴顺
    W = W/np.linalg.norm(W, axis=1, keepdims=True)
    for j, q in enumerate(B.p):   # 脸上的毛从鼻子往外散
        if q[1] == 'head': k_ = K == j; W[k_] = P[k_]-(q[2]+np.array([0, -q[3][1], -.06])); W[k_] /= np.linalg.norm(W[k_], axis=1, keepdims=True)
    T = W-(W*N).sum(1, keepdims=True)*N; C = color(P, N, K); m = len(P)
    clump = np.stack([np.sin(P[:, 0]*31+P[:, 2]*17), np.sin(P[:, 1]*29+P[:, 0]*13), np.sin(P[:, 2]*27+P[:, 1]*19)], 1)*.22; J = NR.normal(0, .16, (m, 3))+clump
    ln = (L*fur*NR.uniform(.65, 1.15, m))[:, None]; d0 = N*.62+T*.75+J; d0 /= np.linalg.norm(d0, axis=1, keepdims=True); d1 = N*.25+T*1.0+J*1.3-np.array([0, 0, .18]); d1 /= np.linalg.norm(d1, axis=1, keepdims=True)
    Q = np.stack([P-N*.004, P+d0*ln*.35, P+(d0*.55+d1*.45)*ln*.7, P+(d0*.4+d1*.6)*ln], 1)
    h = bpy.data.hair_curves.new('fur'); h.add_curves([4]*m); h.attributes['position'].data.foreach_set('vector', Q.ravel().astype('f'))
    ra = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); ra.data.foreach_set('value', np.tile([rad, rad*.9, rad*.6, rad*.12], m).astype('f'))
    tone = NR.uniform(.9, 1.08, (m, 1, 1))*np.array([.9, .97, 1.04, 1.08])[None, :, None]; cc = np.clip(C[:, None]*tone, 0, 1); at = h.attributes.new('col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([cc, np.ones((m, 4, 1))], 2).ravel().astype('f'))
    h.materials.append(furmat()); o_ = link(bpy.data.objects.new('fur', h)); FUR.append((B, me, h, o_, v.copy(), Q.copy()))
def mixc(c, d, w): w = np.clip(w, 0, 1)[:, None]; return c*(1-w)+d*w
sm = lambda x, a, b: np.clip((x-a)/(b-a), 0, 1)**2*(3-2*np.clip((x-a)/(b-a), 0, 1))
def ears(B, H, r, roll, k=1, sp=.62):
    """H 头中心，r 头半径；返回头上坐标换算"""
    c, s = math.cos(roll), math.sin(roll); at = lambda x, z, y=0: (H[0]+x*c-z*s, H[1]+y, H[2]+x*s+z*c)
    for q in (-1, 1): B.leg('ear', [at(q*r*.58, r*.62, .02), at(q*r*.82, r*1.34, .0)], [r*.43, r*.07], .05, .33, (q*.2, 0, 1), .5)
    return at
def inner(x, z, N):   # 耳朵里面才是粉的
    x = np.abs(x); t = np.clip(((x-.58)*.24+(z-.62)*.72)/(.24**2+.72**2), 0, 1); return sm(.6-np.hypot(x-.58-.24*t, z-.62-.72*t)/(.43-.36*t), -.05, .12)*(t < .82)*(z > .72)*(N[:, 1] < -.3)
def face(B, at, H, r, shut, ln, pk, look=(0, 0)):
    """眼睛、鼻子、嘴、腮红、胡子，都贴着脸放"""
    g = lambda x, z, o=.0: B.front(at(x*r, z*r)[0], at(x*r, z*r)[2], o); k = r/.3
    dk = mat('#2c2024', .12, 0, .0, .0, .0, coat=1); wh = mat('#ffffff', .3, emit=1.0)
    for q in (-1, 1):
        if shut: tube([g(q*.47-.17, .0, .03), g(q*.47-.1, -.085, .035), g(q*.47, -.12, .035), g(q*.47+.1, -.085, .035), g(q*.47+.17, .0, .03)], .0115*k, ln, 3)
        else: e = g(q*.46, .0, .006); ball(*e, .066*k, dk, (.92, .5, 1.12)); a = g(q*.46+look[0]-.07, .075, .0); ball(a.x, e.y-.03*k, a.z, .02*k, wh, (1, .5, 1)); a = g(q*.46+.08, -.09, .0); ball(a.x, e.y-.028*k, a.z, .010*k, wh, (1, .5, 1))
        for j in range(3): a = g(q*.55, -.27-.07*j, .01); d = at(q*1.28*r, (-.13-.17*j)*r); tube([a, ((a.x+d[0])/2, a.y-.05, (a.z+d[2])/2+.01), (d[0], a.y-.0, d[2])], .0032*k, mat('#fff7ee', .5), 1)
    n = g(0, -.2, .016); ball(*n, .026*k, pk, (1.35, .7, .9))
    for q in (-1, 1): tube([g(0, -.27, .026), g(q*.05, -.36, .026), g(q*.14, -.36, .026), g(q*.19, -.29, .024)], .0075*k, ln, 2)
def bare(B, at, r, shut, W=None):
    g = lambda x, z: tuple(B.front(at(x*r, z*r)[0], at(x*r, z*r)[2])); L =  [(g(0, -.2), .03*r/.3)]+([] if shut else [(g(q*.46, 0), .066*r/.3) for q in (-1, 1)]); return L if W is None else [(tuple((np.array(p)-W.H)@W.M.T+W.H), k) for p, k in L]
class Loc:   # 头转过去以后，眼睛鼻子还按正脸的坐标摆
    def __init__(s, B): s.B = Body(); s.B.p = [q for q in B.p if id(q) in B.fr]; s.B.turn(B.H, B.M)   # 只看头，不然眼睛会长到前面的爪子上
    def front(s, x, z, off=.0):
        B = s.B; y = -1.2
        for _ in range(200):
            d = float(B.sdf((np.array([[x, y, z]])-B.H)@B.M.T+B.H)[0]); y += max(d*.7, .0004)
            if d < .001: break
        return Vector((x, y-off, z))
def faceturn(B, at, H, r, shut, ln, pk, two=True):
    if two: faceturn(B, at, H, r, not shut, ln, pk, False); [setattr(o, 'hide_render', True) for o in FACES[-1]]   # 另一副表情先藏着，点它的时候用
    a = set(bpy.data.objects); face(Loc(B), at, H, r, shut, ln, pk); T = Matrix.Translation(Vector(B.H)) @ Matrix(B.M.tolist()).to_4x4() @ Matrix.Translation(-Vector(B.H))
    for o in set(bpy.data.objects)-a: o.matrix_world = T @ Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)
    FACES.append(list(set(bpy.data.objects)-a))
def coat(B, H, M, r, O, O2, W, PK_, body, limb, belly, mark, one=False):
    """花纹顺着身体走：body / limb 是条纹疏密，belly 是白肚皮的高度"""
    tag = np.array([q[1] for q in B.p]); HP = np.array(H)
    def col(P, N, K):
        t = tag[K]; C = np.tile(O, (len(P), 1)); u = np.zeros(len(P))
        for j, q in enumerate(B.p):
            if q[0] == 'h' and (K == j).any(): u[K == j] = B.along(q, P[K == j])[1]
        if one:   # 一整套花纹：条纹垂直于脊背，从背上一路连到大腿、手臂根，到小腿才换成一圈一圈
            bd = next(q for q in B.p if q[1] == 'body'); v = .66-(P[:, 0]+.24)+.10*(P[:, 2]-.45)   # 只看前后位置，大腿鼓出来也不会错位
            dn = np.where(np.isin(t, ['arm', 'leg']), sm(u, .2, .27), 0); ring = np.where(np.isin(t, ['arm', 'leg']), sm(np.sin(u*limb), .35, .65)*dn, 0); up_ = sm(np.sin(v*body+.3), .35, .6)*sm(P[:, 2], belly+.04, belly+.17)*(1-dn)*(1-sm(P[:, 0], .44, .48))
            C = mixc(C, O2, np.where(np.isin(t, ['body', 'thigh', 'arm', 'leg']), np.maximum(ring, up_), 0))
        w = .5*np.sin(P[:, 1]*9+P[:, 2]*7); C = mixc(C, O2, np.where(np.isin(t, ['body', 'thigh']) & (not one), sm(np.sin(np.hypot(P[:, 0]+.45, P[:, 2]*.8)*body+w*.5), .35, .65)*sm(P[:, 2], belly+.08, belly+.2), 0)); C = mixc(C, O2, np.where(np.isin(t, ['arm', 'leg']) & (not one), sm(np.sin(u*limb+1), .4, .7), 0)); C = mixc(C, O2, np.where(t == 'tail', sm(np.sin(u*limb*.72), .1, .4)*(sm(u, .14, .18) if one else 1), 0))
        C = mixc(C, W, np.where(t == 'body', sm(belly-P[:, 2], -.05, .05), 0)); C[t == 'paw'] = W
        for j, q in enumerate(B.p):
            if q[1] in ('arm', 'leg'): k_ = K == j; C[k_] = mixc(C[k_], W, sm(u[k_], q[4][-1]-.11, q[4][-1]-.05))
            if q[1] == 'tail' and mark: k_ = K == j; C[k_] = mixc(C[k_], W, sm(u[k_], q[4][-1]-.15, q[4][-1]-.08))
        d = (P-HP)@M; n_ = N@M; x = d[:, 0]/r; z = d[:, 2]/r; hd = np.isin(t, ['head', 'muz']); st = np.maximum(sm(np.cos(x*13), .45, .7)*sm(z, .36, .48)*(np.abs(x) < .62), sm(np.sin(z*16+1), .5, .75)*sm(np.abs(x), .74, .86)*(z < .25)*(1-sm(d[:, 1]/r, -.1, .15) if one else 1)); C = mixc(C, O2, np.where(hd, st, 0)); wm = sm(1-np.sqrt((x/.6)**2+((z+.48)/.44)**2), -.05, .22)
        if mark: wm = np.maximum(wm, sm(.13-np.abs(x), -.03, .05)*sm(.42-z, 0, .15))
        C = mixc(C, W, np.where(hd, wm, 0)); return mixc(C, PK_, np.where(t == 'ear', inner(x, z, n_), 0))
    return col
def skull(B, H, r, yaw, pitch, roll):
    B.ell('head', H, (r*1.1, r*.94, r*.94), .07, .55); at = ears(B, H, r, 0); B.ell('muz', at(0, -.29*r, -r*.77), (.44*r, .22*r, .27*r), .05, .35)
    M = np.array(Euler((0, 0, math.radians(yaw))).to_matrix() @ Euler((math.radians(pitch), 0, 0)).to_matrix() @ Euler((0, math.radians(roll), 0)).to_matrix()); B.turn(H, M); return at, M
def cat_nap():   # 橘猫：团成一团，下巴搁在爪子上，尾巴绕到前面来
    H = (-.36, -.2, .285); r = .3; B = Body()
    B.chain('body', [(.33, -.02, .225), (.2, .07, .262), (.03, .12, .285), (-.18, .07, .27), (-.34, -.02, .22)], [.26, .28, .283, .25, .2], .1, 1.05, flat=1)
    at, M = skull(B, H, r, 10, 12, -15)
    B.ell('thigh', (.25, -.13, .19), (.26, .19, .19), .1, 1.0, (.5, 0, -1), 0).ell('paw', (-.1, -.41, .07), (.12, .1, .07), .03, .42, (-1, -.3, 0))
    B.chain('tail', [(.44, -.06, .1), (.495, -.2, .095), (.45, -.34, .088), (.31, -.42, .08), (.14, -.45, .08), (-.0, -.44, .085)], [.1, .09, .085, .085, .085, .078], .04, .85)
    furry(B, coat(B, H, M, r, lin('#ffb95e'), lin('#f08a2c'), lin('#fff6ea'), lin('#ffb9c4'), 33, 36, .0, True), (-.95, -.7, -.15), (.95, .6, .95), 190000, .08, bare(Loc(B), at, r, True, B)); faceturn(B, at, H, r, True, mat('#6b3a1e', .6), mat('#ff8f9f', .4))
def cat_kit():   # 小灰猫：照真猫扑玩具的照片摆的，前低后高，后腿是 Z 字（膝盖朝前、脚跟朝后悬空、脚尖着地），尾巴接在背的尽头
    H = (-.34, -.24, .53); r = .32; B = Body()
    B.chain('body', [(.36, .14, .47), (.2, .08, .48), (.0, .0, .46), (-.2, -.1, .41)], [.235, .25, .23, .2], .1, 1.0)
    at, M = skull(B, H, r, -33, 13, -7)
    B.chain('arm', [(-.3, -.1, .36), (-.5, -.24, .36), (-.7, -.35, .44), (-.84, -.41, .51)], [.11, .088, .076, .085], .05, .5)
    B.chain('arm', [(-.13, -.16, .38), (-.09, -.23, .24), (-.17, -.33, .13), (-.27, -.4, .075)], [.15, .105, .08, .086], .07, .5)
    B.ell('thigh', (.36, -.03, .42), (.2, .17, .22), .1, .9, (-.1, 0, -1), 0)
    B.chain('leg', [(.36, -.05, .38), (.37, -.09, .27), (.43, -.1, .175), (.395, -.13, .1), (.32, -.18, .078)], [.18, .135, .088, .08, .09], .06, .5)
    B.chain('tail', [(.46, .19, .56), (.6, .24, .66), (.7, .27, .83), (.75, .28, 1.03), (.73, .28, 1.22), (.65, .27, 1.36)], [.12, .078, .07, .068, .066, .058], .07, .7)
    furry(B, coat(B, H, M, r, lin('#c3c1cf'), lin('#82809a'), lin('#fffaf3'), lin('#ffb9c4'), 33, 38, .25, True, True), (-1.1, -.85, -.1), (1.05, .65, 1.55), 190000, .08, bare(Loc(B), at, r, False, B)); faceturn(B, at, H, r, False, mat('#4a3a40', .6), mat('#ff8f9f', .4))
