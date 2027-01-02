# 手绘质感：树按一团团亮暗画，墙平涂加大笔触，亮处暖、影子偏蓝灰
import sys, numpy as np, cv2, OpenEXR
src, out, WHAT, TIME, PXS = sys.argv[1:6]; PXS = float(PXS); NIGHT = TIME == 'night'; CAT = WHAT == 'cat'; fs = [OpenEXR.File(s_) for s_ in src.split(',')]; g = {}
for p in fs[0].parts:
    n_ = p.name().split('.')[1]
    if n_ in ('Noisy Image',): continue
    v_ = [(lambda c_: np.stack([c_[k].pixels for k in c_], -1) if len(c_) > 1 else next(iter(c_.values())).pixels)({k: q for k, q in next(z for z in f_.parts if z.name() == p.name()).channels.items()}) for f_ in fs]; g[n_] = np.concatenate([x.astype('f') for x in v_], 1)
if WHAT == 'street':   # 前排花那一条后来单独重渲的
    for p in OpenEXR.File(f's3/{TIME}_strip.exr').parts:
        n_ = p.name().split('.')[1]
        if n_ in g: c_ = p.channels; v_ = np.stack([c_[k].pixels for k in c_], -1) if len(c_) > 1 else next(iter(c_.values())).pixels; g[n_][-len(v_):] = v_
fs = None
C = g['Combined'].astype('f'); alb = g['Diffuse Color'].astype('f'); IX = np.squeeze(g['Object Index']).round().astype(int); D = g['Diffuse Direct'].astype('f'); I = g['Diffuse Indirect'].astype('f'); E = g['Emission'].astype('f'); Z = np.squeeze(g['Depth']).astype('f'); N = g['Normal'].astype('f')
H, W = Z.shape; K = PXS*1.55; rng = np.random.default_rng(2); A = np.clip(C[..., 3:4], 0, 1)
den = lambda a, h: cv2.bilateralFilter(a, 0, h, 3*K+1)
lum = lambda a: a @ np.array([.3, .59, .11], 'f'); srgb = lambda x: np.where(x < .0031308, x*12.92, 1.055*np.clip(x, 1e-6, None)**(1/2.4)-.055).astype('f'); inv = lambda x: np.where(x < .04045, x/12.92, ((np.clip(x, 0, None)+.055)/1.055)**2.4).astype('f'); hx = lambda h: np.array([int(h[i:i+2], 16)/255 for i in (1, 3, 5)], 'f')
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def noise(sx, sy, seed, oc=4):
    r = np.random.default_rng(seed); o = np.zeros((H, W), 'f'); a = 1; t = 0
    for _ in range(oc):
        h, w = max(2, int(H/(sy*K))+3), max(2, int(W/(sx*K))+3); q = cv2.resize(r.normal(0, 1, (h, w)).astype('f'), (W+int(2*sx*K), H+int(2*sy*K)), interpolation=cv2.INTER_CUBIC)[:H, :W]; o += a*q; t += a*a; a *= .55; sx /= 2; sy /= 2
        if min(sx, sy)*K < 1.5: break
    return (o/np.sqrt(t)).astype('f')
def strokes(n, L, Wd, ang, seed):   # 每个像素归哪一笔
    r = np.random.default_rng(seed); ids = np.zeros((H, W), 'f'); cx = r.uniform(0, W, n); cy = r.uniform(0, H, n)
    for i in range(n):
        x, y = cx[i], cy[i]; th = ang[min(int(y), H-1), min(int(x), W-1)]+r.normal(0, .22); l = L*K*r.uniform(.6, 1.4); w = Wd*K*r.uniform(.6, 1.3); u = np.array([np.cos(th), np.sin(th)]); v = np.array([-u[1], u[0]]); t = np.linspace(-1, 1, 7); pr = np.sqrt(np.clip(1-t**4, 0, 1)); bend = r.normal(0, .12)*l
        P = np.concatenate([[np.array([x, y])+u*l*a+v*(w*p*r.uniform(.75, 1.15)+bend*a*a) for a, p in zip(t, pr)], [np.array([x, y])+u*l*a+v*(-w*p*r.uniform(.75, 1.15)+bend*a*a) for a, p in zip(t[::-1], pr)]]); cv2.fillPoly(ids, [np.round(P*8).astype(np.int32)], float(i+1), cv2.LINE_8, 3)
    return ids.astype(int), cx.astype(int).clip(0, W-1), cy.astype(int).clip(0, H-1)
def lay(img, S, thr, amt, jit=0, seed=0):
    ids, cx, cy = S; r = np.random.default_rng(seed); sm = cv2.GaussianBlur(img, (0, 0), 1.2*K+.3); col = np.concatenate([np.zeros((1, 3), 'f'), sm[cy, cx]]); col = col*(1+r.normal(0, jit, (len(col), 1)))+r.normal(0, jit*.35, (len(col), 3)); p = col[ids].astype('f')
    w = (1-ss(thr*.6, thr, np.abs(p-img).max(-1)))*(ids > 0)*amt; w = w[..., None]; return img*(1-w)+p*w

G = lambda a, s_: cv2.GaussianBlur(a.astype('f'), (0, 0), max(.3, s_*K)); mix = lambda a, b_, t: a*(1-t[..., None])+b_*t[..., None]

cat, flo, hed = [(IX == i).astype('f') for i in (2, 3, 4)]; near = (Z < 1e5).astype('f'); PX = PXS; txt = (IX == 5).astype('f')
d = den(lum(D), .25); d = d/(np.percentile(d[near > 0], 92) if not CAT else 2.2); N_ = G(N, .8); sun = np.array([-.457, -.586, .669], 'f'); sun /= np.linalg.norm(sun); nl = (N_*sun).sum(-1)
a = srgb(den(alb, .07)); a = np.where(txt[..., None] > 0, a, cv2.medianBlur(a.astype('f'), 3))
base = cv2.medianBlur((lum(alb) < .03).astype('uint8'), 5) > 0; cs = srgb(np.clip(den(C[..., :3], .1), 0, 1)); a = mix(a, cs, (base & (lum(C[..., :3]) > .03)).astype('f'))
# 颜色：粉嫩一点，黑的变成暖棕
hsv = cv2.cvtColor(np.clip(a, 0, 1).astype('f'), cv2.COLOR_RGB2HSV); s_, v_ = hsv[..., 1], hsv[..., 2]; hsv[..., 1] = s_*np.where(s_ > .5, .74, .86); hsv[..., 2] = 1-(1-v_)*.52; c = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB); dk = 1-ss(.10, .30, lum(a)); c = mix(c, hx('#7d6a70')+a*.35, dk*.85); w_ = (1-ss(.06, .18, a.max(-1)-a.min(-1)))*ss(.6, .8, lum(a)); c = mix(c, np.broadcast_to(hx('#fffaf3'), c.shape), w_*.75)
# 影子：一块平平的，边上软一点，同色系深一档
wob = noise(16, 14, 2, 3)*.035; l = G(d, 1.6)+wob; sh = 1-ss(.27, .34, l); fs = 1-ss(.06, .2, G(nl, 1.5)+wob); S_ = np.maximum(sh*.9, fs*.55); S_ = np.where(cat > 0, S_*.35, S_)*(0 if NIGHT and not CAT else 1); cw = c*hx('#dfd3d9'); cw = c*np.array([.93, .90, .955], 'f')*(1-.0); img = mix(c, cw, S_); hi = (0 if NIGHT else 1)*ss(.74, .82, G(nl, 1.2)+wob)*(1-sh)*(1-w_); img = mix(img, 1-(1-img)*.72, hi*.55)
# 草地：浅绿打底，几大块深绿影子，几撮小草
gr_ = ((N[..., 2] > .9) & (a[..., 1] > a[..., 0]*1.15) & (a[..., 1] > a[..., 2]*1.3) & (IX == 0) & (np.arange(H)[:, None] > H*.77)).astype('f'); gm = G(cv2.morphologyEx(gr_, cv2.MORPH_CLOSE, np.ones((3, 3))), .5); yn = noise(230, 48, 95, 2)+noise(16, 9, 93, 2)*.10; gd = ss(-.02, .05, yn)
GC = mix(np.broadcast_to(hx('#c3e992'), (H, W, 3)), hx('#9ccc7a'), gd*.85); GC = mix(GC, hx('#86bd6c'), sh*(.0 if NIGHT else .8)); img = mix(img, GC, gm); tuft = np.zeros((H, W), 'uint8'); r = np.random.default_rng(4)
for _ in range(70):
    x, y = r.uniform(0, W), r.uniform(H*.845, H)
    for k in range(r.integers(3, 7)): x1 = x+k*7*PX; cv2.line(tuft, (int(x1), int(y)), (int(x1+r.normal(0, 4)*PX), int(y-r.uniform(9, 20)*PX)), 255, max(1, int(2*PX)), cv2.LINE_AA)
img = mix(img, np.where(gd[..., None] > .5, hx('#b9e08c'), hx('#8abf6e')), tuft.astype('f')/255*gm*.9)
# 树篱、软团子：两三档平涂
t_ = G(nl, 1)*.6+G(d, 3)*.35+wob; HC = mix(np.broadcast_to(hx('#8cc078'), (H, W, 3)), hx('#a9d685'), ss(.20, .27, t_)); HC = mix(HC, hx('#c6ea96'), ss(.52, .60, t_)); img = mix(img, HC, hed)
if not NIGHT: img = mix(img, hx('#fff3c4'), ss(.5, 1., lum(E))*.8)
elif not CAT:   # 夜里：原来的颜色往月光蓝靠一点再压暗（不整片乘紫，黄的会变灰褐）；灯光平滑地晕开，从月光蓝先过一道粉再到暖黄，中间不发灰
    D2 = den(D, .5); wl = np.clip(D2[..., 0]-D2[..., 2]*.55, 0, None); wl = np.log1p(G(wl, 5)*6)*.5+np.log1p(G(wl, 22)*6)*.5; wl = np.clip(wl/np.percentile(wl[near > 0], 92), 0, 1.15)
    wl = wl+(.85*np.exp(-(((np.arange(W)[None]-1683)/105)**2+((np.arange(H)[:, None]-806)/110)**2)/2)*ss(695, 715, np.arange(H)[:, None])).astype('f')   # 屋檐以上照不到。墙上小熊那幅画，旁边没灯，单独打一束
    day_ = np.clip(np.where(gm[..., None] > .5, GC, np.where(hed[..., None] > 0, HC, c)), 0, 1); grn = G(np.maximum(gm, hed), .5); moon = day_*.62+lum(day_)[..., None]*hx('#b9c4ff')*.38
    hot = ss(.08, .42, day_[..., 0]-day_[..., 2])*(1-grn); tone = mix(np.broadcast_to(hx('#8188d2'), day_.shape), hx('#a67bab'), hot); moon = mix(moon, day_, hot*.8); tone = mix(tone, mix(np.broadcast_to(hx('#a6a4e6'), day_.shape), hx('#d79fb4'), hot), flo*.9)   # 黄、橙、红的配玫瑰色的夜色，配蓝的会发灰；花亮一点
    base_ = mix(moon*tone, (day_*.8+lum(day_)[..., None]*hx('#b9c4ff')*.2)*hx('#5a96ac'), grn); rose = day_*hx('#dba6bd'); warm = np.clip(day_*hx('#ffe6c4')*1.02, 0, 1)
    img = mix(base_, rose, ss(.10, .62, wl)); img = mix(img, warm, ss(.42, 1.02, wl))
    le = lum(E); en_ = srgb(np.clip(E/np.maximum(E.max(-1, keepdims=True), 1e-3), 0, 1)); img = mix(img, np.clip(en_*.72+hx('#fff3d0')*.28, 0, 1)*(.55+.45*lum(c)[..., None]), ss(.03, .25, le)); img = mix(img, np.broadcast_to(hx('#fff4cf'), img.shape), ss(1.2, 3., le)); gl = G(np.clip(le, 0, 4)*(le > .9), 10)+G(np.clip(le, 0, 4)*(le > .9), 26)*.8; img = 1-(1-np.clip(img, 0, 1))*(1-np.clip(gl, 0, 1)[..., None]*hx('#ffc874')*.5)
# 线：同色系的深色，像蜡笔，断断续续
def ed(x): x = G(x, .45); gx, gy = cv2.Sobel(x, cv2.CV_32F, 1, 0), cv2.Sobel(x, cv2.CV_32F, 0, 1); m_ = np.sqrt(gx*gx+gy*gy); return m_.max(-1) if m_.ndim == 3 else m_
zl = np.log(np.minimum(Z, 200)); zl = cv2.morphologyEx(zl.astype('f'), cv2.MORPH_CLOSE, np.ones((7, 7))) if NIGHT else zl; ez = ss(.02, .05, ed(zl.astype('f')));
if NIGHT:   # 玻璃后面的远近是花的，会描成一片黑点：碎的去掉
    n_, lb, st_, _ = cv2.connectedComponentsWithStats((ez > .1).astype('uint8')); ez = ez*(st_[:, 2:4].max(1) > 26)[lb]
ea = ss(.45, .9, ed(a.astype('f'))); en = ss(1.5, 2.8, ed(N_.astype('f'))); e_ = np.maximum(ez, np.maximum(ea, en*.55)); ix = ss(.5, 1, ed(IX.astype('f'))); e_ = np.maximum(e_, ix); dens = G(e_, 9); e_ = e_*np.clip(1.25-dens*3.2, .06, 1)*(1-flo*.72)*(1-G(cv2.dilate(txt, np.ones((3, 3))), .4))*(1-cv2.dilate(flo, np.ones((5, 5)))*.35); e_ = cv2.GaussianBlur(cv2.dilate(e_.astype('f'), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2, 2))), (0, 0), .7*PX); e_ = np.clip(e_*1.25, 0, 1)*np.clip(.80+noise(13, 13, 77, 2)*.22+noise(2.2, 2.2, 78, 1)*.10, .25, 1)
nb = cv2.erode(img.astype('f'), np.ones((5, 5))); lc = nb*.56+(hx('#2c2a66') if NIGHT and not CAT else hx('#8a6552'))*.17; img = mix(img, lc, e_*.88*near)
rr_ = np.random.default_rng(9); gn = cv2.GaussianBlur(rr_.normal(0, 1, (H, W)).astype('f'), (0, 0), .9)*.9+cv2.GaussianBlur(rr_.normal(0, 1, (H, W)).astype('f'), (0, 0), 3)*3; img = np.clip(img*(1+gn[..., None]*.008), 0, 1)
AL = A[..., 0]
if CAT: AL = ss(.25, .75, G(AL, .5))
# 边上的颜色往外延一点，缩小时不会带黑边
k_ = G(AL*(AL > .9), 1.2)[..., None]; ext = np.stack([G(img[..., i]*(AL > .9)*AL, 1.2) for i in range(3)], -1)/np.maximum(k_, 1e-3); img = np.where((AL > .9)[..., None] | (k_ < .02), img, ext)
cv2.imwrite(out, (np.dstack([img[..., ::-1], AL]).clip(0, 1)*255).round().astype('uint8')); print('ok', W, H)
