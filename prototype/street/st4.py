# 不放树，换背景：python bgs.py sea|town|hill [--q]
import sys; MODE = sys.argv[1]; BG = 'none'; Qk = '--q' in sys.argv; sys.argv = ['x'] + (['--q'] if Qk else [])
t = open('soft.py').read(); i = t.index("W, UP, DN = 3680"); head, tail = t[:i], t[i:]
a = '"+s[i:]\nexec(s)'; assert a in head; head = head.replace(a, '"+s[i:]\ni = s.index("for x, y, k, t, h in [(-4.6, 9.0"); j = s.index("]: tree(", i); s = s[:i]+"for x, y, k, t, h in ["+s[j:]\nexec(s)', 1)
RF = """
_rf = {}
def rflower(kind):   # 圆花瓣的花，朝前开
    if kind in _rf: return _rf[kind]
    import bmesh; bm = bmesh.new(); D_ = lambda *s_: Matrix.Diagonal((*s_, 1))
    if kind == 'tulip': P_l = [(Matrix.Translation((math.cos(a)*.075, math.sin(a)*.05, .1)) @ D_(.1, .09, .16)) for a in (.5, 2.6, 4.7)]
    else: n_ = 6 if kind == 'daisy' else 5; P_l = [Matrix.Rotation(i*2*math.pi/n_, 4, 'Z') @ Matrix.Translation((.115, 0, .01)) @ D_(.088, .068 if n_ == 6 else .082, .035) for i in range(n_)]
    for m_ in P_l: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1, matrix=m_)
    k_ = len(bm.faces); kind != 'tulip' and bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1, matrix=Matrix.Translation((0, 0, .035)) @ D_(.058, .058, .035))
    me = bpy.data.meshes.new('rflower'); bm.to_mesh(me); bm.free(); me.materials.append(mat('#ffffff', .8, 0, .0, .0, .0, obj=True)); me.materials.append(mat('#ffd25e', .8, 0, .0, .0, .0)); me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); me.polygons.foreach_set('material_index', [0 if i < k_ else 1 for i in range(len(me.polygons))]); _rf[kind] = me; return me
"""
T_ = open('trees.py').read()
def rp(a, b):
    global T_; assert a in T_, a; T_ = T_.replace(a, b, 1)
rp("obj(F[kd], (x+.03, y, h_), (R.uniform(.3, .8), R.uniform(-.3, .3), R.random()*6)", "obj(rflower(kd), (x+.03, y, h_), ((0, R.uniform(-.2, .2), R.random()*6) if kd == 'tulip' else (R.uniform(.7, 1.15), R.uniform(-.25, .25), R.random()*6))")
rp("R.random()*6)), R.uniform(1.1, 1.7)", "R.random()*6)), R.uniform(.62, .9)*(.72 if kd == 'tulip' else 1)")
rp("obj(F['daisy' if i % 3 else 'blossom'], (R.uniform(-13, 13), R.uniform(-18.5, -14.3), .0)", "obj(rflower('daisy' if i % 3 else 'rose'), (R.uniform(-13, 13), R.uniform(-18.5, -14.3), .0)")
rp("# 马路这一边", "exec(RF)\n# 马路这一边")
rp("exec(s)\n", """r("    a = set(bpy.data.objects); yield; e = bpy.data.objects.new('g', None); link(e)", "    a = set(bpy.data.objects); yield; e = bpy.data.objects.new('g', None); link(e); GR.append(((round(x, 2), round(y, 2)), e))"); GR = []\nexec(s)\n""")
open('trees_a.py', 'w').write(T_); assert "open('trees.py')" in head; head = head.replace("open('trees.py')", "open('trees_a.py')")
exec(head)
for o in list(bpy.data.objects):   # 原来垫在后面的绿山包
    if o.type == 'MESH' and o.location.y > 30: bpy.data.objects.remove(o)
pm = lambda c: mat(c, .9, 0, .0, .0, .02); RB = random.Random(7)
if BG == 'sea':
    box(0, 160, 2.2, 700, 240, .1, mat('#7fcdec', .35, 0, .0, .0, .05), 0); box(0, 20, -.3, 200, 18, 2.6, pm('#bfe6a0'), .2)
    for x, y, k in ((-4.0, 90, 2.6), (30, 120, 3)): box(x, y, 2.3, 1.6*k, .5*k, .5*k, pm('#ffffff'), .1*k); place(poly([(-.1*k, 0), (.9*k, 0), (-.1*k, 2.0*k)], .1*k, pm('#fff6e8')), x, y, 2.3+.6*k)
elif BG == 'town':
    for y, z0, cs, rs, n, h0, h1 in ((26, 2, ['#dbe8fb', '#e6e4fa', '#dff0f8'], ['#b9cdf0', '#c6c4ee', '#b5dbea'], 15, 9.0, 13.2), (16, 2, ['#fbe6dc', '#fdf0d6', '#f9dfe6', '#e3f1e6'], ['#f2b8b0', '#f3cf9a', '#eab3c6', '#a9d6c0'], 13, 6.2, 8.8)):
        x = -24 if y > 20 else -20
        while x < 24:
            w = RB.uniform(2.6, 4.2); h = RB.uniform(h0, h1); c_, r_ = RB.choice(cs), RB.choice(rs); xm = x+w/2; box(xm, y, 0, w, 3, h, pm(c_), .12)
            if RB.random() < .6: [box(xm, y+s_*.85, h+.42, w+.3, 2.0, .22, pm(r_), .06, (-s_*.55, 0, 0)) for s_ in (-1, 1)]; box(xm, y, h, w*.98, 1.8, .7, pm(c_), .1)
            else: box(xm, y, h, w+.3, 3.3, .3, pm(r_), .08); RB.random() < .6 and (cyl(xm+.4, y, h+.3, .45, .9, pm(r_), b=.06), obj(lathe([(.55, 0), (0, .5)], pm(c_), 24), (xm+.4, y, h+1.2)))
            k = max(2, int(w/1.1))
            for i in range(k):
                z = h-1.3
                while z > 3: box(x+(i+.5)*w/k, y-1.5, z, .42, .08, .62, pm('#fffaf0' if y > 20 else '#cfe6f6'), .05); z -= 1.45
            x += w+RB.uniform(.0, .35)
elif BG == 'hill':
    for x, y, r_, zs, c_ in ((-26, 60, 26, .44, '#cdeadb'), (4, 66, 28, .42, '#d6ecf0'), (34, 60, 26, .46, '#cdeadb'), (-9, 36, 15, .50, '#bfe6b4'), (16, 38, 17, .50, '#c9e9ac'), (-30, 36, 14, .5, '#c9e9ac')): ball(x, y, 1.0, r_, pm(c_), (1.25, .6, zs))
    for x, y, z, k in ((-10.5, 28.5, 7.2, .9), (13.5, 29, 8.4, .95), (17, 29, 8.0, .7)): box(x, y, z, 1.3*k, 1.0*k, .9*k, pm('#fff8ee'), .06); [box(x, y+s_*.32*k, z+1.05*k, 1.5*k, .8*k, .12*k, pm('#f4b5aa'), .03, (-s_*.7, 0, 0)) for s_ in (-1, 1)]

import cat3
g = lambda *k: next(e for q, e in GR if q == k); nap, kit = [{e, *e.children_recursive} for e in (g(-4.06, 2.99), g(-3.8, -1.5))]
if MODE == 'night':
    n = open('night.py').read(); n = n[n.index("import lib"):n.index("W, H, UP = 3680")]; exec(n)
    for x in (-12, -7.5, -3, 1.5, 6, 10.5): lampglow(x, -10.4, 2.3, 55, '#ffcf96', .3)
GRN = {m for m in bpy.data.materials if m.name.startswith('soft')}; FN = {m.name.split('.')[0] for m in F.values()} | {'rflower'}; bpy.context.view_layer.update()
for o in bpy.data.objects:
    n = o.data.name.split('.')[0] if o.type == 'MESH' else ''; o.pass_index = 2 if o in nap or o in kit else 5 if o.type == 'FONT' and max(o.dimensions) < 2 and o.dimensions.y < .55 else 4 if n and any(s.material in GRN for s in o.material_slots) else 3 if n in FN else 0
    if MODE == 'day' and o.type == 'LIGHT' and o.data.type != 'SUN': o.data.energy *= .5
ALL = list(bpy.data.objects); cam = lambda f: [setattr(o, 'visible_camera', o.type != 'LIGHT' and f(o)) for o in ALL]
W, UP, DN = 3680, 480, 760; H = 1560+UP+DN; rr = sc.render; rr.resolution_x, rr.resolution_y = W, H; c.data.sensor_fit = 'HORIZONTAL'; c.data.shift_y = (UP-DN)/2/W; rr.use_border = rr.use_crop_to_border = True; vl = bpy.context.view_layer; sc.cycles.max_bounces = 4
for p in ('diffuse_color', 'diffuse_direct', 'diffuse_indirect', 'normal', 'z', 'emit', 'object_index'): setattr(vl, 'use_pass_'+p, True)
im = rr.image_settings; im.media_type = 'MULTI_LAYER_IMAGE'; im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; import os; os.makedirs('s3', exist_ok=True)
def rb(x0, y0, x1, y1, name, spp, pc=80): rr.resolution_percentage = pc; rr.border_min_x, rr.border_max_x, rr.border_min_y, rr.border_max_y = x0/W, x1/W, 1-y1/H, 1-y0/H; sc.cycles.samples = spp; rr.filepath = f'/home/claude/bl/s3/{MODE}_{name}.exr'; render(); print('OK', name, flush=True)
if MODE == 'day' and not os.path.exists('s3/day_happy.exr'):
    NB, KB = (1224, 1403, 1466, 1585), (1130, 1611, 1465, 1896)
    def swap(i): [setattr(o, 'hide_render', True) for o in cat3.FACES[i+1]]; [setattr(o, 'hide_render', False) for o in cat3.FACES[i]]
    cam(lambda o: o in nap); rb(*NB, 'nap', 48, 120); swap(0); rb(*NB, 'wake', 48, 120); cam(lambda o: o in kit); rb(*KB, 'kit', 48, 120); swap(2); rb(*KB, 'happy', 48, 120)
cam(lambda o: o not in nap and o not in kit); 
rb(0, 2030, W, H, 'strip', 20 if MODE == 'day' else 24)
