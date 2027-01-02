# 竖屏一页一栋用的街：python st2.py day|night [--q]。猫不画在街上（影子留着），另外出
import sys; MODE = sys.argv[1]; Qk = '--q' in sys.argv; sys.argv = ['x']
t = open('trees.py').read(); t = t[:t.index("W,UP,DN=")]; t = t[t.index("s=open("):]
t = t.replace("exec(s)\n", """r("    a = set(bpy.data.objects); yield; e = bpy.data.objects.new('g', None); link(e)", "    a = set(bpy.data.objects); yield; e = bpy.data.objects.new('g', None); link(e); GR.append(((round(x, 2), round(y, 2)), e))"); GR = []; exec(s)\n""", 1); exec(t)
if MODE == 'night':
    n = open('night.py').read(); n = n[n.index("import lib"):n.index("W, H, UP = 3680")]; exec(n)
    for x in (-12, -7.5, -3, 1.5, 6, 10.5): lampglow(x, -10.4, 2.3, 55, '#ffcf96', .3)
import numpy as np
W, UP, DN = 3680, 480, 760; H = 1560+UP+DN; rr = sc.render; rr.resolution_x, rr.resolution_y = W, H; c.data.sensor_fit = 'HORIZONTAL'; c.data.shift_y = (UP-DN)/2/W
g = lambda *k: next(e for q, e in GR if q == k); nap, kit = [{e, *e.children_recursive} for e in (g(-4.06, 2.99), g(-3.8, -1.5))]; ALL = list(bpy.data.objects); O = '/home/claude/bl/s2/'; import os; os.makedirs(O, exist_ok=True)
def cam(f): [setattr(o, 'visible_camera', o.type != 'LIGHT' and f(o)) for o in ALL]
def rb(x0, y0, x1, y1, name, spp, pc=100): rr.resolution_percentage = pc; rr.use_border = rr.use_crop_to_border = True; rr.border_min_x, rr.border_max_x, rr.border_min_y, rr.border_max_y = x0/W, x1/W, 1-y1/H, 1-y0/H; sc.cycles.samples = spp; rr.filepath = O+MODE+'_'+name+'.png'; render(); print('OK', name, flush=True)
if Qk: rb(0, 0, W, H, 'q', 16, 25); sys.exit()
if MODE == 'night': cam(lambda o: o in nap); rb(1224, 1403, 1466, 1585, 'nap', 64); cam(lambda o: o in kit); rb(1130, 1611, 1465, 1896, 'kit', 64)
cam(lambda o: o not in nap and o not in kit); rb(0, 0, W, H, 'street', 32 if MODE == 'day' else 56, 80)
cam(lambda o: True); [setattr(o, 'hide_render', True) for o in nap | kit]; rb(1080, 1380, 1540, 1900, 'bare', 40, 80)
