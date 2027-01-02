import re, sys, math, numpy as np, cv2
src = open('ptree.py').read(); i = src.index("if MODE == 'A':"); head = src[:i].replace("MODE, src, out = sys.argv[1:4]; S = 2; W, H = 1160, 2454", "S = 1; W, H = 3600, 1560").replace("w, h = W*S, H*S", "w, h = int(W*S), int(H*S)")
head = head.replace("yy /= S", "yy = yy/S+240"); head = head.replace("int(y*S)", "int((y-240)*S)").replace("(x*S, y*S) for x, y in q", "(x*S, (y-240)*S) for x, y in q")
exec(head)
# 云
S = 2; W, H = 420, 168; w, h = W*S, H*S; yy, xx = np.mgrid[0:h, 0:w].astype('f'); yy = yy/S+240; xx /= S; O = []
for sd, k_ in ((3, .88), (4, .74), (5, .84)):
    a = cloud(np.zeros((h, w, 3), 'f'), 210, 240+112, k_, sd); b_ = cloud(np.ones((h, w, 3), 'f'), 210, 240+112, k_, sd); al = 1-(b_-a).max(-1); c = a/np.maximum(al, 1e-3)[..., None]; c[al < .02] = 1; O.append(np.dstack([c[..., ::-1], al]))
cv2.imwrite('s3/clouds.png', (np.hstack(O).clip(0, 1)*255).round().astype('uint8'))
