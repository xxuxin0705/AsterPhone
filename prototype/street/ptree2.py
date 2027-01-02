# 绘本画法的树（整条街一长条，透明底）和三朵云：坐标 1 像素 = 街上 1.15；左右各多 200 像素留给视差
import re, sys, math, numpy as np, cv2
src = open('ptree.py').read(); i = src.index("if MODE == 'A':"); head = src[:i].replace("MODE, src, out = sys.argv[1:4]; S = 2; W, H = 1160, 2454", "S = 1; W, H = 3600, 1560").replace("w, h = W*S, H*S", "w, h = int(W*S), int(H*S)")
head = head.replace("yy /= S", "yy = yy/S+240"); head = head.replace("int(y*S)", "int((y-240)*S)").replace("(x*S, y*S) for x, y in q", "(x*S, (y-240)*S) for x, y in q")
exec(head)
tr = src[src.index("    def tree(img, blobs, trunk"):src.index("    img = tree(img, [(1060")]; tr = "\n".join(l[4:] for l in tr.split("\n")); tr = tr.replace("int(y*S)", "int((y-240)*S)")
GP_ = src[src.index("    GP = ('#5f9f5a'"):]; 
# 线、枝干的坐标也挪一下
_line = line
def line(img, pts, wd, col, al=1.): return _line(img, [(x, y-240) for x, y in pts], [q for q in wd], col, al)
exec(tr)
GP = ('#5f9f5a', '#86bf6c', '#a4d47c', '#bfe78e', '#d4f0a0', '#4d8a4c'); PP = ('#e38bab', '#f0a5bf', '#f8bdd0', '#fdd3e0', '#ffe4ec', '#c9708f')
SKY = np.array([1., 0, 1.], 'f'); img = np.zeros((h, w, 3), 'f')+hx('#e6f6fa'); AL = np.zeros((h, w), 'f')
X = 200+103   # 第一页的 x 换到整条街
def far(cx, cy, rx, ry, b, c, sd):
    global img, AL; m = scal(cx, cy, rx, ry, b, sd); img = over(img, hx(c), m); AL = np.maximum(AL, m)
for cx, cy, rx, ry, c in ((X-60, 1400, 420, 330, '#dcf0d2'), (X+1060, 1310, 330, 330, '#d3ecc8'), (X+1900, 1260, 600, 400, '#dcf0d2'), (X+2960, 1300, 520, 420, '#d3ecc8')): far(cx, cy, rx, ry, 46, c, int(cx))
far(X+20, 1440, 190, 170, 34, '#b9df9f', 21); far(X+1130, 1190, 210, 200, 36, '#b9df9f', 22); far(X+3050, 1380, 220, 260, 36, '#b9df9f', 23)
def T(blobs, trunk, seed, pal):
    global img, AL; before = img.copy(); D = np.zeros((h, w), 'f')
    img = tree(img, blobs, trunk, seed, pal); d = ss_(np.abs(img-before).max(-1)); AL = np.maximum(AL, d)
ss_ = lambda d: np.clip(d*14, 0, 1)
sh = lambda P, dx, dy=0: [(a+dx, b+dy, *c) for a, b, *c in P]; tk = lambda L, dx, dy=0: [([(a+dx, b+dy) for a, b in p], wd) for p, wd in L]
T1 = [([(0, 620), (-4, 200), (-10, 0)], (52, 38, 14)), ([(-2, 200), (90, 70), (150, 10)], (26, 17, 7)), ([(-4, 230), (-100, 110), (-170, 70)], (26, 17, 7))]
T(sh([(1060, 820, 200, 190), (900, 712, 165, 125), (1120, 1000, 130, 150)], X), [([(X+1010, 1400), (X+1000, 1050), (X+960, 820)], (44, 34, 14)), ([(X+1002, 1040), (X+1070, 900), (X+1110, 800)], (24, 16, 7))], 7, GP)
T(sh([(330, 650, 265, 180), (90, 770, 180, 200), (580, 750, 160, 112)], X), tk(T1, X+330, 640), 11, GP)
T(sh([(10, 1040, 125, 150), (40, 1180, 90, 90)], X), [([(X+30, 1700), (X+30, 1300), (X+40, 1080)], (40, 34, 16))], 31, PP)
T(sh([(1560, 760, 190, 150), (1420, 860, 130, 120)], X), tk(T1, X+1540, 760), 41, GP)
T(sh([(1960, 700, 150, 130), (2080, 790, 140, 120)], X), tk(T1, X+2000, 740), 43, PP)
T(sh([(2420, 600, 200, 170), (2250, 720, 150, 140), (2600, 660, 150, 130)], X), tk(T1, X+2420, 620), 47, GP)
T(sh([(2960, 560, 210, 180), (3130, 720, 170, 180), (2800, 640, 120, 110)], X), tk(T1, X+2960, 620), 53, GP)
T(sh([(3080, 1080, 140, 170)], X), [([(X+3070, 1750), (X+3070, 1380), (X+3080, 1100)], (40, 34, 16))], 59, PP)
k = G(AL, 1.5)[..., None]; cv2.imwrite('s3/trees.png', (np.dstack([img[..., ::-1], AL]).clip(0, 1)*255).round().astype('uint8')); print(w, h)
# 云
S = 2; W, H = 420, 168; w, h = W*S, H*S; yy, xx = np.mgrid[0:h, 0:w].astype('f'); yy = yy/S+240; xx /= S; O = []
for sd, k_ in ((3, .88), (4, .74), (5, .84)):
    a = cloud(np.zeros((h, w, 3), 'f'), 210, 240+112, k_, sd); b_ = cloud(np.ones((h, w, 3), 'f'), 210, 240+112, k_, sd); al = 1-(b_-a).max(-1); c = a/np.maximum(al, 1e-3)[..., None]; c[al < .02] = 1; O.append(np.dstack([c[..., ::-1], al]))
cv2.imwrite('s3/clouds.png', (np.hstack(O).clip(0, 1)*255).round().astype('uint8'))
