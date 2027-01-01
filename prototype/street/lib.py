import bpy, math, random
from mathutils import Vector, Matrix, Euler
R = random.Random(5); pi = math.pi
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def rgb(h):
    h = h.lstrip('#'); h = ''.join(x*2 for x in h) if len(h) == 3 else h; c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c) + (1,)
_m = {}
def mat(c, rough=.6, metal=0, var=.12, hue=.012, noise=.10, nscale=6, emit=0, sss=0, coat=0, bump=.0, obj=False, trans=0):
    k = (c, rough, metal, var, emit, sss, coat, bump, obj, trans, noise)
    if k in _m: return _m[k]
    m = bpy.data.materials.new(str(k)); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; p = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if coat: p.inputs['Coat Weight'].default_value = coat
    if sss: p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Radius'].default_value = (.06, .03, .02)
    if trans: p.inputs['Transmission Weight'].default_value = trans
    oi = n.new('ShaderNodeObjectInfo'); hs = n.new('ShaderNodeHueSaturation')
    def rng(a, b, src):
        r = n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = a; r.inputs['To Max'].default_value = b; l.new(src, r.inputs['Value']); return r.outputs['Result']
    tx = n.new('ShaderNodeTexNoise'); tx.inputs['Scale'].default_value = nscale; tx.inputs['Detail'].default_value = 5; tc = n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'], tx.inputs['Vector'])
    mu = n.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; l.new(rng(1-var, 1+var, oi.outputs['Random']), mu.inputs[0]); l.new(rng(1-noise, 1+noise, tx.outputs[0]), mu.inputs[1])
    l.new(mu.outputs[0], hs.inputs['Value']); l.new(rng(.5-hue, .5+hue, oi.outputs['Random']), hs.inputs['Hue'])
    if obj: l.new(oi.outputs['Color'], hs.inputs['Color'])
    else: hs.inputs['Color'].default_value = rgb(c)
    l.new(hs.outputs['Color'], p.inputs['Base Color'])
    if emit: l.new(hs.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = emit
    if bump:
        b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .02; l.new(tx.outputs[0], b.inputs['Height']); l.new(b.outputs['Normal'], p.inputs['Normal'])
    _m[k] = m; return m
def glass():
    if 'glass' in _m: return _m['glass']
    m = bpy.data.materials.new('glass'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; out = next(x for x in n if x.type == 'OUTPUT_MATERIAL'); g = n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .03; t = n.new('ShaderNodeBsdfTransparent'); f = n.new('ShaderNodeLayerWeight'); pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 4; l.new(f.outputs['Facing'], pw.inputs[0]); mm = n.new('ShaderNodeMapRange'); mm.inputs['To Min'].default_value = .035; mm.inputs['To Max'].default_value = .5; l.new(pw.outputs[0], mm.inputs['Value']); x = n.new('ShaderNodeMixShader'); l.new(mm.outputs[0], x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); l.new(x.outputs[0], out.inputs['Surface']); _m['glass'] = m; return m
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh(name, v, f, m=None, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    if m: me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    return me
def obj(me, loc=(0, 0, 0), rot=(0, 0, 0), s=1, col=None):
    o = bpy.data.objects.new(me.name, me); o.location = loc; o.rotation_euler = rot; o.scale = (s, s, s) if not hasattr(s, '__len__') else s
    if col: o.color = col
    return link(o)
def bevel(o, w, seg=3):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons)); w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); return o
CV = [(-.5, -.5, -.5), (.5, -.5, -.5), (.5, .5, -.5), (-.5, .5, -.5), (-.5, -.5, .5), (.5, -.5, .5), (.5, .5, .5), (-.5, .5, .5)]; CF = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
def box(x, y, z, w, d, h, m, b=.02, rot=(0, 0, 0)):
    """x,y 中心，z 底"""
    o = obj(mesh('box', [(a*w, c*d, e*h) for a, c, e in CV], CF, m), (x, y, z+h/2), rot); return bevel(o, min(b, w*.45, d*.45, h*.45)) if b else o
def lathe(pr, m, seg=32, smooth=True, close=True):
    v = []; f = []
    for r, z in pr: v += [(r*math.cos(2*pi*i/seg), r*math.sin(2*pi*i/seg), z) for i in range(seg)]
    for j in range(len(pr)-1): f += [(j*seg+i, j*seg+(i+1) % seg, (j+1)*seg+(i+1) % seg, (j+1)*seg+i) for i in range(seg)]
    return mesh('lathe', v, f, m, smooth)
def ball(x, y, z, r, m, s=(1, 1, 1)):
    pr = [(r*math.sin(pi*i/16), -r*math.cos(pi*i/16)) for i in range(17)]; return obj(lathe(pr, m, 24), (x, y, z), s=s)
def cyl(x, y, z, r, h, m, r2=None, seg=24, rot=(0, 0, 0), b=.01):
    r2 = r if r2 is None else r2; return obj(lathe([(0, 0), (r-b, 0), (r, b), (r2, h-b), (r2-b, h), (0, h)], m, seg), (x, y, z), rot)
def tube(pts, r, m, res=3):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res; s = c.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u = True; s.order_u = 3
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    c.materials.append(m); return link(bpy.data.objects.new('t', c))
def scatter(points, child):
    """同一个小东西放到很多点上，只占一份内存"""
    p = obj(mesh('pts', points, [])); child.parent = p; child.location = (0, 0, 0); p.instance_type = 'VERTS'; return p
def text(s, x, y, z, size, m, font, rot=(pi/2, 0, 0), ex=.02):
    c = bpy.data.curves.new('tx', 'FONT'); c.body = s; c.font = bpy.data.fonts.load(font); c.size = size; c.extrude = ex; c.bevel_depth = .006; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.materials.append(m); o = link(bpy.data.objects.new('tx', c)); o.location = (x, y, z); o.rotation_euler = rot; return o
def light(kind, loc, e, c, size=1, rot=(0, 0, 0)):
    d = bpy.data.lights.new('l', kind); d.energy = e; d.color = rgb(c)[:3]
    if kind == 'SUN': d.angle = size
    elif kind == 'AREA': d.size = size
    else: d.shadow_soft_size = size
    o = link(bpy.data.objects.new('l', d)); o.location = loc; o.rotation_euler = rot; return o
def setup(W, H, spp, cam, look, width, sky, bg, out, tilt=0):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .03; s.cycles.max_bounces = 7; s.cycles.transparent_max_bounces = 12; s.cycles.sample_clamp_indirect = 6
    s.render.resolution_x = W; s.render.resolution_y = H; s.render.resolution_percentage = 100; s.render.filepath = out; s.render.image_settings.file_format = 'PNG'; s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; s.render.use_persistent_data = False
    c = bpy.data.cameras.new('c'); c.lens = 85; c.sensor_width = 36; c.sensor_fit = 'HORIZONTAL'; o = link(bpy.data.objects.new('c', c)); d = Vector(cam).normalized(); dist = width/(36/85); o.location = Vector(look)+d*dist; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); s.camera = o
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; n = w.node_tree.nodes; l = w.node_tree.links; n.clear(); ou = n.new('ShaderNodeOutputWorld'); a = n.new('ShaderNodeBackground'); a.inputs[0].default_value = rgb(sky[0]); a.inputs[1].default_value = sky[1]; b = n.new('ShaderNodeBackground'); b.inputs[0].default_value = rgb(bg); lp = n.new('ShaderNodeLightPath'); x = n.new('ShaderNodeMixShader'); l.new(lp.outputs['Is Camera Ray'], x.inputs[0]); l.new(a.outputs[0], x.inputs[1]); l.new(b.outputs[0], x.inputs[2]); l.new(x.outputs[0], ou.inputs[0])
    s.view_settings.view_transform = 'AgX'; s.view_settings.exposure = .38
    try: s.view_settings.look = 'AgX - Punchy'
    except Exception as e: print(e)
def render(): bpy.ops.render.render(write_still=True)
# ---------- 花 ----------
def petals(rings, seg=(3, 4)):
    """rings: [(片数, 宽, 长, 起始仰角, 往外翻多少, 离中心, 高, 错开)]"""
    v = []; f = []; nu, nv = seg
    for n, w, L, up, curl, r0, z0, off in rings:
        for k in range(n):
            a = 2*pi*(k+off)/n+R.uniform(-.06, .06); base = len(v); r = r0; z = z0; ang = up
            for j in range(nv+1):
                t = j/nv; ww = w*math.sin(pi*(.16+.74*t))**.8
                for i in range(nu+1):
                    u = i/nu-.5; cup = (u*u*4)*w*.35*math.sin(ang if ang > .2 else .2); x = r-cup*.6*math.sin(ang); zz = z+cup*.5; yy = u*ww
                    v.append((x*math.cos(a)-yy*math.sin(a), x*math.sin(a)+yy*math.cos(a), zz))
                r += math.cos(ang)*L/nv; z += math.sin(ang)*L/nv; ang -= curl/nv
            f += [(base+j*(nu+1)+i, base+j*(nu+1)+i+1, base+(j+1)*(nu+1)+i+1, base+(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)]
    return v, f
P = lambda: mat('#ffffff', .55, 0, .10, .01, .05, sss=.12, obj=True)
def flowers():
    pm = P(); F = {}
    F['rose'] = mesh('rose', *petals([(3, .07, .09, 1.5, .2, .012, .02, 0), (4, .10, .11, 1.35, .5, .025, .01, .3), (5, .13, .13, 1.05, .9, .035, 0, .1), (6, .15, .15, .7, 1.0, .04, -.01, .5)]), pm, True)
    F['peony'] = mesh('peony', *petals([(5, .08, .09, 1.45, .1, .015, .03, 0), (7, .11, .12, 1.2, .3, .03, .01, .3), (8, .14, .15, .85, .6, .04, 0, .1), (9, .15, .17, .45, .7, .045, -.02, .5)]), pm, True)
    F['tulip'] = mesh('tulip', *petals([(3, .15, .22, 1.25, -.35, .02, 0, 0), (3, .16, .21, 1.2, -.35, .025, 0, .5)]), pm, True)
    v, f = petals([(13, .05, .15, .15, .25, .03, 0, 0)], (2, 3)); d = mesh('daisy', v, f, pm, True); F['daisy'] = d
    v = []; f = []
    for i in range(70):
        z = 1-i/69*1.35; a = i*2.39996; r = math.sqrt(max(0, 1-z*z)); n = Vector((r*math.cos(a), r*math.sin(a), z)); q = n.to_track_quat('Z', 'Y'); pv, pf = petals([(4, .05, .05, .2, .5, .004, 0, R.random())], (1, 2)); b = len(v)
        v += [tuple(q @ Vector(p)+n*.15) for p in pv]; f += [tuple(b+c for c in g) for g in pf]
    F['hyd'] = mesh('hyd', v, f, pm, True)
    F['blossom'] = mesh('blossom', *petals([(5, .09, .10, .45, .5, .008, 0, 0)], (2, 3)), pm, True)
    lm = mat('#4f8a4a', .5, 0, .28, .02, .12, sss=.08); F['leaf'] = mesh('leaf', *petals([(1, .11, .24, .35, .7, 0, 0, 0)], (2, 4)), lm, True)
    lm2 = mat('#7fae5a', .5, 0, .25, .02, .12, sss=.08); F['leaf2'] = mesh('leaf2', *petals([(1, .09, .2, .5, .6, 0, 0, 0)], (2, 4)), lm2, True)
    F['mid'] = mat('#f2b632', .7); return F
def up(n): return Vector(n).to_track_quat('Z', 'Y').to_euler()
def bunch(F, x, y, z, kind, cols, r=.3, n=11, h=.3, k=1, leaves=16, stem=True):
    gm = mat('#5d8f4e', .6)
    for i in range(n):
        t = math.sqrt((i+.4)/n); a = i*2.39996+R.random()*.4; dx, dy = math.cos(a)*t*r, math.sin(a)*t*r; top = (x+dx, y+dy, z+h+(1-t*t)*r*.55+R.uniform(-.03, .03)); nn = (dx*2.0, dy*2.0-.12, .55); e = up(nn); e.rotate_axis('Z', R.random()*6); sc = k*R.uniform(.85, 1.12)
        obj(F[kind], top, e, sc, rgb(R.choice(cols)))
        if kind == 'daisy': ball(*top, .045*sc, F['mid'], (1, 1, .7))
        if stem and i % 2 == 0: tube([(x+dx*.25, y+dy*.25, z-.05), (x+dx*.7, y+dy*.7, z+h*.6), top], .010, gm, 1)
    for i in range(leaves):
        a = R.random()*6.28; t = R.uniform(.45, 1.1); obj(F[R.choice(['leaf', 'leaf2'])], (x+math.cos(a)*t*r*.8, y+math.sin(a)*t*r*.8, z+R.uniform(.05, h*.95)), (R.uniform(-.5, .5), R.uniform(-.9, .1), a), k*R.uniform(.8, 1.3))
