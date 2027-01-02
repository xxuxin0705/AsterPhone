# 不放树，换背景：python bgs.py sea|town|hill [--q]
import sys; BG = sys.argv[1]; Qk = '--q' in sys.argv; sys.argv = ['x'] + (['--q'] if Qk else [])
t = open('soft.py').read(); i = t.index("W, UP, DN = 3680"); head, tail = t[:i], t[i:]
a = '"+s[i:]\nexec(s)'; assert a in head; head = head.replace(a, '"+s[i:]\ni = s.index("for x, y, k, t, h in [(-4.6, 9.0"); j = s.index("]: tree(", i); s = s[:i]+"for x, y, k, t, h in ["+s[j:]\nexec(s)', 1)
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
exec(tail.replace("bl/soft_q.png", "bl/bg_"+BG+"_q.png").replace("bl/soft.png", "bl/bg_"+BG+".png"))
