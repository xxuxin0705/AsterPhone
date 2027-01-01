# 把街拆成几层：天空以外的整条街（加高一截）、没有猫的底、橘猫、小灰甩尾巴、八样东西各自的轮廓
import sys, os, json, math; what = sys.argv[1].split(','); sys.argv = ['x']
src = open('summer.py').read(); src = src[:src.index("if '--crop'")]
src = src.replace("    a = set(bpy.data.objects); yield; e = bpy.data.objects.new('g', None); link(e)", "    a = set(bpy.data.objects); yield; e = bpy.data.objects.new('g', None); link(e); GR.append(((round(x, 2), round(y, 2)), e))").replace("def grp(", "def grp(", 1)
GR = []; exec(src)
import numpy as np, cat3; from bpy_extras.object_utils import world_to_camera_view as w2c
W, H, UP = 3680, 2040, 480; sc.render.resolution_x, sc.render.resolution_y = W, H; c.data.sensor_fit = 'HORIZONTAL'; c.data.shift_y = UP/2/W; rr = sc.render; rr.use_border = True; rr.use_crop_to_border = True; sc.cycles.seed = 3; D = '/home/claude/bl/ly/'; os.makedirs(D, exist_ok=True)
def rb(x0, y0, x1, y1, name, spp=48): rr.border_min_x, rr.border_max_x, rr.border_min_y, rr.border_max_y = x0/W, x1/W, 1-y1/H, 1-y0/H; sc.cycles.samples = spp; rr.filepath = D+name+'.png'; render(); print('OK', name, flush=True)
g = lambda *k: next(e for q, e in GR if q == k); tree_ = lambda e: {e, *e.children_recursive}; ALL = list(bpy.data.objects)
def only(s_):
    for o in ALL: o.visible_camera = o.type != 'LIGHT' and (s_ is None or o in s_)
def hide(s_):
    for o in ALL: o.visible_camera = o.type != 'LIGHT' and o not in s_
bpy.context.view_layer.update(); px = lambda x, y, z: (lambda v: (v.x*W, (1-v.y)*H))(w2c(sc, c, Vector((x, y, z))))
nap, kit = tree_(g(-4.06, 2.99)), tree_(g(-3.8, -1.5)); THING = {'flower': (-10.35, -1.36), 'photo': (-7.1, -1.35), 'post': (-2.35, -1.45), 'booth': (-.35, -1.0), 'gacha': (1.95, -1.05), 'claw': (4.15, -1.0), 'paper': (8.3, -.62), 'closet': (12.02, -.3)}
def bbox(s_, pad=14):
    P = [];
    for o in s_:
        if o.type in ('MESH', 'CURVE', 'FONT') and not (o.parent and o.parent.instance_type == 'VERTS'): P += [px(*(o.matrix_world @ Vector(b))) for b in o.bound_box]
    a = np.array(P); return [int(a[:, 0].min()-pad), int(a[:, 1].min()-pad), int(a[:, 0].max()+pad), int(a[:, 1].max()+pad)]
info = {k: bbox(tree_(g(*v))) for k, v in THING.items()}; info['nap'] = bbox(nap, 20); info['kit'] = bbox(kit, 26); info['bulb'] = []
e = g(-.35, -1.0); info['bulb'] += [px(*(e.matrix_world @ Vector((-1.05+i*.3, -.8, 2.78)))) for i in range(8)]; e = g(4.15, -1.0); info['bulb'] += [px(*(e.matrix_world @ Vector((-.98+i*.28, -.87, z)))) for z in (3.31, 3.0) for i in range(8)]; e = g(-7.1, -1.35); info['flash'] = px(*(e.matrix_world @ Vector((-.78, -.35, 1.14))))
json.dump(info, open(D+'info.json', 'w')); print(info, flush=True)
if 'mask' in what:
    for k, v in THING.items(): only(tree_(g(*v))); rb(*info[k], 'm_'+k, 12)
if 'plate' in what: hide(nap | kit); rb(1080, 900+UP, 1540, 1410+UP, 'plate')
if 'bare' in what: only(None); [setattr(o, 'hide_render', True) for o in nap | kit]; rb(1080, 900+UP, 1540, 1410+UP, 'bare')
if 'nap' in what: only(nap); rb(*info['nap'], 'nap', 64)
if 'kit' in what:
    only(kit); B, me, h, fo, v0, Q0 = cat3.FUR[1]; tail = next(q for q in B.p if q[1] == 'tail'); N = 20; so = next(o for o in ALL if o.data is me)
    def warp(P, f):
        d, u, _ = B.along(tail, P); t = u/tail[4][-1]; w = 1-np.clip(d/.16, 0, 1)**2; a = t**1.5*w; s_ = np.sin(f-1.5*t); return P+np.stack([a*.15*s_-a*.02, 0*a, -a*.05*s_*s_], 1)
    W0 = [(warp(v0, 2*pi*i/N), warp(Q0.reshape(-1, 3), 2*pi*i/N)) for i in range(N)]
    for i, (a, b) in enumerate(W0): me.vertices.foreach_set('co', a.ravel().astype('f')); me.update(); h.attributes['position'].data.foreach_set('vector', b.ravel().astype('f')); h.update_tag(); fo.update_tag(); rb(*info['kit'], f'kit{i:02}', 64)
def swap(i): [setattr(o, 'hide_render', True) for o in cat3.FACES[i+1]]; [setattr(o, 'hide_render', False) for o in cat3.FACES[i]]
if 'face' in what: swap(0); only(nap); rb(*info['nap'], 'wake', 64); swap(2); only(kit); rb(*info['kit'], 'happy', 64)
if 'top' in what: only(None); rb(0, 0, W, UP+12, 'top', 36)
