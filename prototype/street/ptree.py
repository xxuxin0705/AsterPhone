# 画的树和云（不是模型），垫在立体街后面：python ptree.py A|B 街.png 出图.png
import sys, math, numpy as np, cv2
MODE, src, out = sys.argv[1:4]; S = 2; W, H = 1160, 2454; w, h = W*S, H*S; R = np.random.default_rng(6)
hx = lambda c: np.array([int(c[i:i+2], 16)/255 for i in (1, 3, 5)], 'f'); G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s*S)
yy, xx = np.mgrid[0:h, 0:w].astype('f'); yy /= S; xx /= S
def noise(s, seed, oc=3):
    r = np.random.default_rng(seed); o = np.zeros((h, w), 'f'); a = 1; t = 0
    for _ in range(oc): o += a*cv2.resize(r.normal(0, 1, (int(H/s)+3, int(W/s)+3)).astype('f'), (w, h), interpolation=cv2.INTER_CUBIC); t += a*a; a *= .5; s = max(3, s/2)
    return o/math.sqrt(t)
def grad(st, y=None): y = yy if y is None else y; return np.stack([np.interp(y, [a for a, _ in st], [hx(c)[i] for _, c in st]) for i in range(3)], -1).astype('f')
def over(img, col, m): m = m[..., None]; return img*(1-m)+col*m
def scal(cx, cy, rx, ry, b=26, seed=0, flat=.0):   # 云朵边：椭圆一圈大小不一的圆
    r = np.random.default_rng(seed); m = np.zeros((h, w), 'uint8'); n = max(7, int(math.pi*(rx+ry)/(b*1.25))); q = []
    for i in range(n): a = 2*math.pi*(i+r.uniform(-.25, .25))/n; wob = r.uniform(.86, 1.06); x, y = cx+math.cos(a)*rx*wob, cy+math.sin(a)*ry*wob*(1-flat*(math.sin(a) > 0)); q.append((x, y)); cv2.circle(m, (int(x*S), int(y*S)), int(b*r.uniform(.72, 1.35)*S), 255, -1, cv2.LINE_AA)
    cv2.fillPoly(m, [np.int32([(x*S, y*S) for x, y in q])], 255); return m.astype('f')/255
def line(img, pts, wd, col, al=1.):   # 粗细会变的线
    m = np.zeros((h, w), 'uint8'); P = np.array(pts, 'f'); t = np.linspace(0, len(P)-1, 60); C = np.stack([np.interp(t, range(len(P)), P[:, k]) for k in (0, 1)], 1)
    k = np.ones(9)/9; C2 = np.stack([np.convolve(np.pad(C[:, j], 4, 'edge'), k, 'valid') for j in (0, 1)], 1); W_ = np.interp(t, np.linspace(0, len(P)-1, len(wd)), wd)
    for a, b_, q in zip(C2, C2[1:], W_): cv2.line(m, tuple(np.int32(a*S)), tuple(np.int32(b_*S)), 255, max(1, int(q*S)), cv2.LINE_AA)
    return over(img, hx(col), m.astype('f')/255*al), m.astype('f')/255
def cloud(img, cx, cy, k, seed):
    m = np.zeros((h, w), 'f'); r = np.random.default_rng(seed)
    for dx, dy, q in ((-120, 14, 46), (-62, -18, 62), (10, -44, 78), (84, -14, 60), (136, 16, 42), (0, 14, 62)): m = np.maximum(m, scal(cx+dx*k, cy+dy*k, q*k*.72, q*k*.62, q*k*.36, seed*10+int(q)))
    m *= np.clip((cy+50*k-yy)/(10*k), 0, 1); sh = np.clip((yy-(cy+6*k)+noise(60*k, seed)*14*k)/(7), 0, 1); col = hx('#ffffff')*(1-sh[..., None])+hx('#d9ebfa')*sh[..., None]
    return over(img, col, m)
if MODE == 'A':
    img = grad([(0, '#86cdf3'), (700, '#bfe6f8'), (1100, '#e6f6fa')])
    img = cloud(img, 250, 420, 1.05, 3); img = cloud(img, 890, 330, .8, 4); img = cloud(img, 1090, 640, 1.0, 5)
    for cx, cy, rx, ry, c in ((200, 1330, 420, 260, '#dcf0d2'), (1010, 1230, 380, 250, '#d3ecc8')): img = over(img, hx(c), scal(cx, cy, rx, ry, 46, int(cx)))
    img = over(img, hx('#b9df9f'), scal(40, 1420, 150, 130, 34, 21)); img = over(img, hx('#b9df9f'), scal(1120, 1130, 190, 150, 36, 22))
    def tree(img, blobs, trunk, seed, pal):
        dk, dk2, md, lt, hi, ln = map(hx, pal); D = np.zeros((h, w), 'f')
        for cx, cy, rx, ry in blobs: D = np.maximum(D, scal(cx, cy, rx, ry, 34, seed+int(cx)))
        r = np.random.default_rng(seed); x0, x1 = min(b[0]-b[2] for b in blobs), max(b[0]+b[2] for b in blobs); y0, y1 = min(b[1]-b[3] for b in blobs), max(b[1]+b[3] for b in blobs); hole = np.zeros((h, w), 'f')
        for i in range(5): hole = np.maximum(hole, scal(r.uniform(x0+80, x1-80), r.uniform(y0+(y1-y0)*.35, y1-50), r.uniform(12, 26), r.uniform(9, 17), 8, seed+50+i))
        sky = img.copy(); t = np.clip((yy-y0)/(y1-y0)+noise(150, seed)*.08, 0, 1)[..., None]; img = over(img, dk2*(1-t)+dk*t, D); edge = np.clip(D-cv2.erode(D, np.ones((3*S, 3*S))), 0, 1); img = over(img, ln, edge*.55)
        for p, wd in trunk: img, tm = line(img, p, wd, '#a9bfa0'); tm2 = np.roll(tm, -int(5*S), 1)*tm; img = over(img, hx('#efe7e4'), tm2*(noise(26, seed+9) > .25)*.9); img = over(img, hx('#6d6a58'), np.clip(tm-cv2.erode(tm, np.ones((2*S+1, 2*S+1))), 0, 1)*.55)
        img = over(img, sky, hole); hr = np.clip(cv2.dilate(hole, np.ones((5*S, 5*S)))-hole, 0, 1)*D; img = over(img, md, hr)
        C = []   # 亮的一朵朵：上面多、下面少，从后往前叠
        for cx, cy, rx, ry in blobs:
            for i, a in enumerate((-2.75, -2.1, -1.5, -.95, -.35, -1.9, -1.1, -2.6, -.5, .6, 2.5)): q = r.uniform(.74, .86) if i < 5 else r.uniform(.28, .5); a += r.uniform(-.12, .12); C.append((cx+math.cos(a)*rx*q, cy+math.sin(a)*ry*q, rx*r.uniform(.26, .4), ry*r.uniform(.2, .3), r.uniform(.45, 1) if i < 5 else r.uniform(0, .8)))
        for i, (cx, cy, rx, ry, q) in enumerate(sorted(C, key=lambda c: c[1])):
            m = scal(cx, cy, rx, ry, max(13, min(26, rx*.2)), seed+100+i, .35); sdw = G(np.roll(m, int(9*S), 0), 5)*(1-m)*D; img = img*(1-sdw[..., None]*.13)
            g = np.clip((yy-(cy-ry))/(2*ry)+noise(40, seed+i)*.07, 0, 1); top = lt if q < .6 else hi; col = top*(1-np.clip((g-.62)*5, 0, 1)[..., None])+md*np.clip((g-.62)*5, 0, 1)[..., None]; img = over(img, col, m); e = np.clip(m-cv2.erode(m, np.ones((2*S+1, 2*S+1))), 0, 1); img = over(img, ln, e*.35)
            for _ in range(2): x, y = cx+r.uniform(-.5, .5)*rx, cy+r.uniform(-.5, .2)*ry; sg = np.zeros((h, w), 'uint8'); [cv2.ellipse(sg, (int((x+j*9)*S), int(y*S)), (int(5*S), int(3.6*S)), 0, 10, 170, 255, int(1.6*S), cv2.LINE_AA) for j in range(r.integers(1, 4))]; img = over(img, ln, sg.astype('f')/255*.5)
        return img
    GP = ('#5f9f5a', '#86bf6c', '#a4d47c', '#bfe78e', '#d4f0a0', '#4d8a4c'); PP = ('#e38bab', '#f0a5bf', '#f8bdd0', '#fdd3e0', '#ffe4ec', '#c9708f')
    img = tree(img, [(1060, 820, 220, 200), (900, 700, 180, 140), (1130, 1000, 140, 160)], [([(1010, 1300), (1000, 1050), (960, 820)], (44, 34, 14)), ([(1002, 1040), (1070, 900), (1110, 800)], (24, 16, 7))], 7, GP)
    img = tree(img, [(330, 640, 280, 190), (90, 760, 190, 210), (590, 740, 170, 120)], [([(330, 1000), (340, 800), (300, 640)], (54, 40, 14)), ([(338, 800), (440, 690), (500, 640)], (26, 17, 7)), ([(334, 820), (230, 720), (150, 690)], (26, 17, 7))], 11, GP)
    img = tree(img, [(20, 1040, 120, 150), (40, 1180, 90, 90)], [([(30, 1600), (30, 1300), (40, 1080)], (40, 34, 16))], 31, PP)
    for i in range(16): x, y = R.uniform(0, W), R.uniform(300, 1000); m = np.zeros((h, w), 'uint8'); cv2.ellipse(m, (int(x*S), int(y*S)), (int(6*S), int(3*S)), R.uniform(0, 180), 0, 360, 255, -1, cv2.LINE_AA); img = over(img, hx('#8cc46e'), m.astype('f')/255*.85)
else:
    img = grad([(0, '#8fd3f5'), (520, '#c8ecf9'), (950, '#f6fdfb'), (1600, '#ffffff')]); wash = np.clip(noise(260, 1)*.5+.3, 0, 1)*np.clip((700-yy)/500, 0, 1)*.5; 
    for c_ in ((230, 300, 1.15, 3), (900, 250, .9, 4), (640, 470, .8, 6), (1120, 520, .9, 5)): k_ = cloud(img, *c_); img = img*.25+G(k_, 2.5)*.75
    def dabs(img, pts, cols, r0, r1, seed, al=1.):   # 一点一点的叶子
        r = np.random.default_rng(seed); cv = (img*255).astype('uint8').copy()
        for (x, y), c in zip(pts, cols):
            q = r.uniform(r0, r1); n = r.integers(5, 8); a0 = r.uniform(0, 6.3); cv2.fillPoly(cv, [np.int32([((x+math.cos(a0+j*2*math.pi/n)*q*r.uniform(.6, 1.15))*S, (y+math.sin(a0+j*2*math.pi/n)*q*.78*r.uniform(.6, 1.15))*S) for j in range(n)])], [int(v*255) for v in c], cv2.LINE_AA)
        return cv.astype('f')/255
    def mass(cx, cy, rx, ry, n, r, p=.5): a = r.uniform(0, 2*math.pi, n); q = r.uniform(0, 1, n)**p*(1+r.normal(0, .07, n)); w_ = 1+.14*np.sin(a*5+cx)+.08*np.sin(a*9+cy); return np.stack([cx+np.cos(a)*q*rx*w_, cy+np.sin(a)*q*ry*w_], 1)
    jit = lambda c, n, r, s_=.035: np.clip(np.array(c)[None]+r.normal(0, s_, (n, 1))*np.array([1, .7, 1])+r.normal(0, s_*.5, (n, 3)), 0, 1)
    def tree(img, blobs, br, seed, pal):
        teal, dk, md, lt, yl = map(hx, pal); r = np.random.default_rng(seed)
        for cx, cy, rx, ry in blobs: m = np.exp(-(((xx-cx)/rx)**2+((yy-cy)/ry)**2)**2*1.1)*np.clip(.62+noise(38, seed+int(cx))*.35, 0, 1); t = np.clip(.5+(yy-cy)/ry*.4+noise(90, seed+5)*.3, 0, 1)[..., None]; img = over(img, yl*(1-t)*.55+md*(1-t)*.45+teal*t, m*.95)   # 水彩底
        for cx, cy, rx, ry in blobs: n = int(rx*ry/17); p = mass(cx, cy+ry*.15, rx*1.0, ry*.95, n, r); c = np.where(r.random((n, 1)) < .5, jit(teal, n, r), jit(md, n, r)); img = dabs(img, p, c, 2.5, 6.5, seed+1)
        for p, wd in br:
            img, tm = line(img, p, wd, '#9a7470'); up = np.clip(tm-np.roll(tm, int(max(2, wd[0]*.28)*S), 0), 0, 1); img = over(img, hx('#5f7f84'), np.clip(tm-np.roll(tm, -int(max(2, wd[0]*.45)*S), 0), 0, 1)*.55); img = over(img, hx('#ffc3dc'), up*(noise(22, seed+3) > .1)*.95)
        for cx, cy, rx, ry in blobs:
            for k in range(17):
                a = r.uniform(0, 6.3); q = r.uniform(.1, .75); ux, uy = cx+math.cos(a)*rx*q, cy+math.sin(a)*ry*q; s_ = (uy-cy)/ry+r.normal(0, .25); c0 = yl if s_ < -.45 else lt if s_ < -.05 else md if s_ < .35 else dk; fx, fy = rx*r.uniform(.2, .34), ry*r.uniform(.16, .26); n = int(fx*fy/5.5); w1 = np.exp(-(((xx-ux)/fx)**2+((yy-uy)/fy)**2)**2)*np.clip(.55+noise(16, seed+k)*.5, 0, 1); img = over(img, c0, w1*.75); img = dabs(img, mass(ux, uy, fx, fy, n, r, .55), jit(c0, n, r), 2.2, 5.6, seed+20+k)
            n = int(rx*ry/520); img = dabs(img, mass(cx, cy, rx*1.12, ry*1.12, n, r, .2), jit(lt, n, r, .06), 2.5, 5.5, seed+40)
        return img
    GP = ('#5fc0a0', '#3a9f5c', '#74cc62', '#a8e06a', '#e0f58c'); PP = ('#d99ac6', '#e0709c', '#f598ba', '#ffb9cf', '#ffe0ea')
    img = tree(img, [(1010, 1180, 240, 150), (150, 1380, 220, 180)], [], 3, ('#bfe6e2', '#b5e0cf', '#c9ecc9', '#dcf3cf', '#eefad8'))
    img = tree(img, [(1040, 840, 210, 170), (880, 700, 200, 130), (1120, 1000, 130, 120)], [([(1020, 1300), (1000, 1060), (940, 860), (860, 720)], (46, 34, 22, 8)), ([(1000, 1040), (1080, 880), (1150, 800)], (24, 16, 7)), ([(950, 880), (1010, 760), (1030, 660)], (18, 11, 5))], 7, GP)
    img = tree(img, [(330, 660, 320, 180), (80, 770, 200, 200), (590, 720, 190, 130), (290, 480, 200, 110)], [([(350, 1000), (345, 800), (280, 640), (180, 560)], (56, 42, 22, 8)), ([(345, 800), (450, 680), (600, 640)], (28, 18, 7)), ([(320, 760), (200, 740), (60, 690)], (26, 17, 7)), ([(300, 680), (340, 560), (330, 470)], (18, 11, 5))], 11, GP)
    img = tree(img, [(20, 1060, 120, 150)], [([(20, 1600), (30, 1300), (40, 1060)], (36, 28, 12))], 31, PP)
if src == '-': cv2.imwrite(out, (cv2.resize(np.clip(img, 0, 1), (1334, round(H*1334/W)), interpolation=cv2.INTER_AREA)[..., ::-1]*255).round().astype('uint8')); sys.exit()
img = cv2.resize(np.clip(img, 0, 1), (W, H), interpolation=cv2.INTER_AREA)
m = cv2.imread(src, cv2.IMREAD_UNCHANGED).astype('f')/255; m = cv2.cvtColor(m, cv2.COLOR_BGRA2RGBA); hh = round(m.shape[0]*W/m.shape[1]); m = cv2.resize(m, (W, hh), interpolation=cv2.INTER_CUBIC if m.shape[1] < W else cv2.INTER_AREA).clip(0, 1); oy = 146; hh = min(hh, H-oy); a = m[:hh, :, 3:]; c = m[:hh, :, :3]; g_ = c.mean(-1, keepdims=True); c = np.clip(g_+(c-g_)*1.08, 0, 1); img[oy:oy+hh] = img[oy:oy+hh]*(1-a)+c*a; oh = oy+hh
if oh < H: img[oh:] = img[oh-1:oh]
cv2.imwrite(out, (img[..., ::-1]*255).round().astype('uint8')); print('ok')
