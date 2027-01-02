# 原来的质感，只把碎叶子的树和树篱换成圆滚滚的软团子：python soft.py [--q]
import sys; Qk = '--q' in sys.argv; sys.argv = ['x']
t = open('trees.py').read(); t = t[t.index("s=open("):t.index("W,UP,DN=")]
HELP = r'''
_cl = {}
def clump(c, balls, seed=0, vx=.035, leaf=0):   # 一堆球融成一团，上亮下暗，零星几片小圆叶
    k = (c, tuple(balls), seed)
    if k in _cl: return _cl[k]
    import bmesh; bm = bmesh.new()
    for x, y, z, q in balls: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=q, matrix=Matrix.Translation((x, y, z)))
    me = bpy.data.meshes.new('cl'); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new('cl', me)); a = o.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = vx; a = o.modifiers.new('s', 'SMOOTH'); a.factor = .6; a.iterations = 3
    tx = bpy.data.textures.new('n', 'CLOUDS'); tx.noise_scale = .16; tx.noise_depth = 1; a = o.modifiers.new('d', 'DISPLACE'); a.texture = tx; a.strength = .035; a.mid_level = .5; a = o.modifiers.new('s2', 'SMOOTH'); a.factor = .5; a.iterations = 2
    bpy.context.view_layer.update(); new = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); new.polygons.foreach_set('use_smooth', [True]*len(new.polygons)); new.materials.clear(); new.materials.append(softm(c)); zs = [b[2] for b in balls]
    L = mesh('lf', [(0, -1, 0), (.5, -.45, .1), (.6, .15, .12), (.3, .7, .05), (0, .95, 0), (-.3, .7, .05), (-.6, .15, .12), (-.5, -.45, .1), (0, 0, .16)], [(8, i, (i+1) % 8) for i in range(8)], softm(c, 1), True); pos = []; RR = random.Random(seed)
    vs, ns = new.vertices, new.vertices
    for _ in range(leaf): v = vs[RR.randrange(len(vs))]; v.normal.y < .3 and v.normal.z > -.35 and pos.append((v.co.copy(), (v.normal+Vector((0, 0, .5))).to_track_quat('Z', 'Y').to_euler(), RR.uniform(.05, .085)))
    _cl[k] = (new, L, pos); return _cl[k]
_sm = {}
def softm(c, lf=0):
    if (c, lf) in _sm: return _sm[c, lf]
    lo, mi, hi = c.split(','); m = bpy.data.materials.new('soft'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; p = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); p.inputs['Roughness'].default_value = .85; p.inputs['Subsurface Weight'].default_value = .15; p.inputs['Subsurface Radius'].default_value = (.12, .12, .06); p.inputs['Specular IOR Level'].default_value = .2
    sp = n.new('ShaderNodeSeparateXYZ'); ge = n.new('ShaderNodeNewGeometry'); l.new(ge.outputs['Normal'], sp.inputs[0]); mr = n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -.9; mr.inputs['From Max'].default_value = .95; mr.inputs['To Min'].default_value = lf*.3; l.new(sp.outputs['Z'], mr.inputs['Value']); cr = n.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].color = rgb(lo); e[1].color = rgb(hi); q = e.new(.5); q.color = rgb(mi); l.new(mr.outputs[0], cr.inputs[0]); l.new(cr.outputs[0], p.inputs['Base Color']); _sm[c, lf] = m; return m
def putc(cl, x, y, z, k, rz=0):
    me, L, pos = cl; obj(me, (x, y, z), (0, 0, rz), k); M_ = Euler((0, 0, rz)).to_matrix(); [obj(L, Vector((x, y, z))+M_ @ (p_*k), (e_.to_matrix().to_4x4() if 0 else (M_ @ e_.to_matrix()).to_euler()), s_*k*1.15) for p_, e_, s_ in pos]
GS, YS, PS = '#2f9a63,#6cc76a,#a9e07c', '#f0b94a,#ffdc6e,#fff0a0', '#e77fae,#ffabc9,#ffd0e0'
def crownb(v):   # 大团打底，外面一圈圈小团
    RR = random.Random(v+3); B = [(0, 0, .1, .74), (-.5, 0, -.05, .5), (.5, 0, -.05, .5), (0, 0, .5, .52)]
    for i in range(46): z = 1-2*(i+.5)/46; a = i*2.39996+v; q = math.sqrt(1-z*z); d = RR.uniform(.86, 1.0); B.append((math.cos(a)*q*.98*d, math.sin(a)*q*.72*d, .12+z*.88*d, RR.uniform(.2, .31)))
    return B
'''
t = t.replace("exec(s)\n", """
i = s.index("def bush("); j = s.index("\\n", i); s = s[:i]+HELP.strip()+"\\ndef bush(x, y, z, k=1, rz=0): putc(clump(GS, [(-.44+i*.11, (i % 3-1)*.09, .02+(i*7 % 5)*.035, .135+.02*(i % 3)) for i in range(9)], 3, .02), x, y, z, k, rz); box(x, y, z-.2*k, 1.0*k, .28*k, .22*k, mat('#2f9a63', .9), .05, (0, 0, rz))"+s[j:]
i = s.index("for x, y, k, t, h in [(-4.6, 9.0"); s = s[:i]+"_n = [0]\\ndef tree(x, y, k, kind, h=2.2, z=0): tube([(x, y, z), (x+.05*k, y, z+h*.5), (x, y, z+h+.3*k)], .13*k, mat('#a8705a', .8, 0, .05)); _n[0] += 1; putc(clump({id(P_): PS, id(Y_): YS, id(G_): GS}[id(kind)], crownb(_n[0] % 3), _n[0] % 3), x, y, z+h+.62*k, k*1.12, 0)\\n"+s[i:]
exec(s)
""", 1); exec(t)
W, UP, DN = 3680, 480, 760; H = 1560+UP+DN; rr = sc.render; rr.resolution_x, rr.resolution_y = W, H; rr.resolution_percentage = 45 if Qk else 90; c.data.sensor_fit = 'HORIZONTAL'; c.data.shift_y = (UP-DN)/2/W
rr.use_border = rr.use_crop_to_border = True; rr.border_min_x, rr.border_max_x, rr.border_min_y, rr.border_max_y = 118/W, 1452/W, 0, 1
sc.cycles.samples = 16 if Qk else 32; rr.filepath = '/home/claude/bl/soft_q.png' if Qk else '/home/claude/bl/soft.png'; render(); print('OK')
