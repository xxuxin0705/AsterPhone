# 夜里版：同一条街，换灯光
import sys, math; Q_ = '--q' in sys.argv; sys.argv = ['x']
src = open('summer.py').read(); src = src[:src.index("if '--crop'")]; exec(src)
import lib
def find(*hexes): return [m for k, m in lib._m.items() if isinstance(k, tuple) and k[0] in hexes]
def glow(ms, e, c=None):
    for m in ms:
        t = m.node_tree; p = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED'); hs = next(x for x in t.nodes if x.type == 'HUE_SAT'); s = p.inputs['Emission Color']
        if c: [t.links.remove(l) for l in list(s.links)]; s.default_value = rgb(c)
        elif not s.links: t.links.new(hs.outputs['Color'], s)
        p.inputs['Emission Strength'].default_value = e
# 月光 + 夜空的蓝
for o in bpy.data.objects:
    if o.type == 'LIGHT':
        if o.data.type == 'SUN': o.data.energy = .55; o.data.color = rgb('#8ea6ff')[:3]
        else: o.data.energy *= 2.0; o.data.color = rgb('#ffc98a')[:3]
wn = sc.world.node_tree.nodes; bg = [n for n in wn if n.type == 'BACKGROUND'][0]; bg.inputs[0].default_value = rgb('#4a55b8'); bg.inputs[1].default_value = .42
glow([SKYG], .95, '#ffb556')                                   # 窗户
glow(find('#ffe9c9', '#ffefd0'), .7, '#ffc27a'); glow(find('#dff0ff'), .45, '#ffd9a8'); glow(find('#ffe3ee'), .5, '#ffc9b0'); glow(find('#ffc6dc'), .6)
glow(find('#ff5a52'), 1.15, '#ff3a26')                          # 灯笼
glow([m for k, m in lib._m.items() if isinstance(k, tuple) and k[0] in ('#fff3c4', '#fff0c8') and k[4]], 9, '#ffd98a')   # 小灯泡、招牌灯
glow([m for k, m in lib._m.items() if isinstance(k, tuple) and k[0] == '#fff3c4' and k[4] == 2.2], .8, '#ffe2b0'); glow(find('#ff6fa3'), .9, '#ff3f8c'); glow([m for k, m in lib._m.items() if isinstance(k, tuple) and k[0] in ('#2a63e0', '#ff5d55') and k[4]], .9)   # 招牌的字
glow(find('#bfe9ff'), 1.4); glow(find('#fffdf5'), 3)
light_ = lambda x, y, z, e, c='#ffbf7a', s=.25: lampglow(x, y, z, e, c, s)
for x, y, z, e in [(-11.2, -2.1, 5.3, 14), (-9.6, -2.1, 5.3, 14), (10.9, -1.2, 4.9, 12), (12.0, -1.2, 4.9, 12), (-9.9, -1.9, 7.3, 14), (12.0, -1.5, 8.2, 10), (-.35, -3.1, 2.2, 40), (4.15, -3.0, 2.4, 32), (-3.9, -3.0, 1.5, 42), (1.95, -2.4, 2.4, 40), (-2.35, -2.6, 2.4, 30), (-8.9, -1.6, 2.6, 60), (-6.8, -1.6, 2.4, 40), (7.8, -1.5, 2.8, 55), (11.6, -1.5, 2.8, 50), (8.9, -1.4, 6.6, 45)]: light_(x, y, z, e)
for x in (-1.62, 5.72): [light_(x, -1.75, 3.5-i*1.0, 12, '#ff5030') for i in range(3)]
# 电线杆上的路灯、楼梯扶手和屋檐下的小串灯（只有晚上亮）
B = mat('#ffe2a0', .4, emit=12)
for s_ in (-1, 1): ball(-5.15+s_*.42, -2.2, 6.1, .2, B); light_(-5.15+s_*.42, -2.5, 5.7, 90, '#ffcf96', .2)
pts = [(x, .5+i*.55, 1.12+i*.3-.10*(i % 2)) for x in (-5.3, -2.15) for i in range(13)]+[(-1.9+i*.45, -1.12, 3.72-.10*math.sin(i*pi/2)**2) for i in range(18)]+[(-12.2+i*.42, -1.28, 3.78) for i in range(16)]+[(6.4+i*.42, -1.2, 3.02+.0) for i in range(0)]
scatter(pts, ball(0, 0, 0, .05, B))
[light_(x, 1.2+i*1.6, 1.6+i*.87, 26) for x in (-4.9, -2.5) for i in range(4)]
for m in lib._m.values(): hasattr(m, 'cycles') and setattr(m.cycles, 'emission_sampling', 'NONE')   # 灯泡只管亮，不拿去算照明
sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 2; sc.cycles.adaptive_threshold = .06; sc.cycles.use_light_tree = True
W, H, UP = 3680, 2040, 480; rr = sc.render; rr.resolution_x, rr.resolution_y = W, H; rr.resolution_percentage = 32 if Q_ else 60; c.data.sensor_fit = 'HORIZONTAL'; c.data.shift_y = UP/2/W; sc.cycles.samples = 24 if Q_ else 72; sc.cycles.sample_clamp_indirect = 4
print('READY', len([o for o in bpy.data.objects if o.type == 'LIGHT']), flush=True); rr.filepath = '/home/claude/bl/night.png'; render()
