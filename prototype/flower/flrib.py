# 单边丝带：结在瓶颈一侧，一个垂着的环 + 两条长带子；r3 在右边，r4 是它的左右翻面。画白的，手机里再染：python flrib.py
import math
from PIL import Image, ImageDraw
O='/home/claude/asterphone/phone/assets/flower/'; S=3; W,H=420,620; X,Y=90,130; im=Image.new('RGBA',(W*S,H*S)); LN=(196,178,186,255); P2=lambda P:[((X+x)*S,(Y+y)*S) for x,y in P]
def bz(*p,n=40): return [tuple(sum(c*q[i] for c,q in zip(((1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3),p)) for i in (0,1)) for t in [k/n for k in range(n+1)]]
def shape(P,f):
    t=Image.new('RGBA',im.size); d=ImageDraw.Draw(t); q=P2(P); d.polygon(q,fill=f+(255,)); d.line(q+q[:2],fill=LN,width=5*S//2,joint='curve'); im.alpha_composite(t)
def fold(P,w=2): ImageDraw.Draw(im).line(P2(P),fill=(214,200,208,255),width=w*S,joint='curve')
def strip(c,w0,w1,f,ph):   # 飘着的带子：宽窄慢慢变，像转了一点身；末尾剪成燕尾
    L,R=[],[]; n=len(c)
    for i,(x,y) in enumerate(c): a,b=c[max(0,i-1)],c[min(n-1,i+1)]; dx,dy=b[0]-a[0],b[1]-a[1]; l=math.hypot(dx,dy) or 1; t=i/(n-1); w=(w0+(w1-w0)*min(1,t*1.6))*(1-.34*math.sin(t*6.6+ph)**2*min(1,(1-t)*5)); L.append((x-dy/l*w,y+dx/l*w)); R.append((x+dy/l*w,y-dx/l*w))
    shape(L+[c[-5]]+R[::-1],f); fold([(a[0]*.72+b[0]*.28,a[1]*.72+b[1]*.28) for a,b in zip(L[3:-7],R[3:-7])])
strip(bz((-2,6),(-34,130),(46,210),(-4,400),n=46),13,22,(243,236,241),.4)
strip(bz((6,4),(56,70),(8,190),(70,250),n=24)[:-1]+bz((70,250),(96,276),(92,300),(104,338),n=16),13,22,(255,252,253),1.5)
o=bz((0,-8),(34,-66),(118,-96),(168,-40))+bz((168,-40),(200,2),(176,62),(132,62))+bz((132,62),(84,60),(40,34),(0,12)); shape(o,(255,252,253))
shape(bz((16,2),(50,-32),(100,-46),(136,-16))+bz((136,-16),(156,6),(146,34),(122,34))+bz((122,34),(84,32),(44,20),(16,6)),(228,214,222)); fold(bz((18,-20),(56,-66),(112,-78),(150,-42)))
shape(bz((-19,-20),(-8,-29),(8,-29),(20,-21))+bz((22,19),(9,31),(-7,31),(-21,20)),(255,252,253)); fold([(-7,-17),(-4,0),(-8,18)]); fold([(8,-15),(5,2),(9,16)])
im=im.resize((W,H),1); b=im.getbbox(); c=im.crop(b); ax,ay=X-b[0],Y-b[1]
c.save(O+'r3.webp',quality=90,alpha_quality=90,method=6); c.transpose(Image.FLIP_LEFT_RIGHT).save(O+'r4.webp',quality=90,alpha_quality=90,method=6); print('RIB',c.size,'结在',ax,ay,'翻面',c.width-ax,ay)
