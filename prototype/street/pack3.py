# 绘本版拼成手机里用的图：python pack3.py day|night
import sys, json, subprocess, numpy as np
from PIL import Image, ImageFilter
M=sys.argv[1]; NT=M=='night'; N='-n' if NT else ''; D='/home/claude/bl/'; O='/home/claude/asterphone/phone/assets/street/'; S=.8; op=lambda p: Image.open(D+p).convert('RGBA'); info=json.load(open(D+'ly/info.json')); rd=round
def save(im,n,q=88): im.save(O+n+N+'.webp',quality=q,alpha_quality=92,method=6)
def tint(im,t): a=np.asarray(im).astype(float).copy(); a[...,:3]=a[...,:3]*np.array(t); return Image.fromarray(a.clip(0,255).astype('uint8'))
st=op(f's3/p_street_{M}.png'); dy=op('s3/p_street_day.png')
from PIL import ImageDraw, ImageFont
for im_ in ((st,) if M=='day' else (st,)):   # 门上的小牌子字太小，直接写
    c_=im_.getpixel((680,1224)); L=Image.new('RGBA',(68*4,31*4),(0,0,0,0)); d_=ImageDraw.Draw(L); d_.rectangle((60,40,216,92),fill=c_); d_.text((138,64),'OPEN',font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc',66),fill=(70,160,125,255) if M=='day' else (60,110,100,255),anchor='mm'); im_.alpha_composite(L.resize((68,31),1),(669,1217))
def cat(n,x0,y0,x1,y1):   # 裁掉四周 20 的空边，缩到街的大小；夜里照它旁边的光变色
    c=op(f's3/p_{n}.png'); c=c.resize((rd(c.width*S/1.2),rd(c.height*S/1.2)),1); p=rd(20*S); c=c.crop((p,p,p+rd((x1-x0-40)*S),p+rd((y1-y0-40)*S)))
    if NT: b=tuple(int(v*S) for v in (x0,y0,x1,y1)); r=np.asarray(st.crop(b)).astype(float)[...,:3].mean((0,1))/np.asarray(dy.crop(b)).astype(float)[...,:3].mean((0,1)); c=tint(c,r.clip(0,1))
    return c
NB,KB=(1224,1403,1466,1585),(1130,1611,1465,1896); nap=cat('nap',*NB); st.alpha_composite(nap,(rd(1244*S),rd(1423*S)))   # 睡着的猫直接画在街上，上面再盖一只会呼吸的
st.save(D+f's3/full_{M}.png')
for i in range(3): save(st.crop((i*980,0,i*980+984,st.height)),f'street-{i+1}')
for n in ('flower','photo','post','booth','gacha','claw','paper','closet'):
    q=op(f'ly/m_{n}.png'); b=info[n]; w,h=rd(q.width*S),rd(q.height*S); x,y=rd(b[0]*S),rd(b[1]*S); c=st.crop((x,y,x+w,y+h)); c.putalpha(q.getchannel('A').resize((w,h),3)); save(c,'it-'+n)
save(nap,'cat-nap',90); save(cat('wake',*NB),'cat-wake',90); save(cat('happy',*KB),'cat-happy',90)
# 尾巴：一张图左右拧出 20 格
k=np.asarray(cat('kit',*KB)).astype(float); H,W=k.shape[:2]; yy,xx=np.mgrid[0:H,0:W].astype(float); yb=.52*H; t=np.clip((yb-yy)/yb,0,1); w=np.clip((xx-.66*W)/(.1*W),0,1); pm=k.copy(); pm[...,:3]*=pm[...,3:]/255; sh=Image.new('RGBA',(W*10,H*2))
for i in range(20):
    dx=w*t**1.5*(.085*W*np.sin(2*np.pi*i/20-1.5*t)-.02*W); sx=(xx-dx).clip(0,W-1.001); x0=sx.astype(int); f=(sx-x0)[...,None]; yi=yy.astype(int); q=pm[yi,x0]*(1-f)+pm[yi,x0+1]*f; q[...,:3]/=np.maximum(q[...,3:]/255,1/255); sh.paste(Image.fromarray(q.clip(0,255).astype('uint8')),(i%10*W,i//10*H))
save(sh,'cat-kit',86)
tr=op('s3/trees.png')
if NT:
    a=np.asarray(tr).astype(float).copy(); y=np.linspace(0,1,a.shape[0])[:,None,None]; pk=(a[...,:1]>a[...,1:2]*1.02); a[...,:3]*=np.where(pk,np.array([.44,.40,.66]),np.array([.25,.43,.66])*(1-y)+np.array([.32,.50,.72])*y); tr=Image.fromarray(a.clip(0,255).astype('uint8'))
save(tr.resize((2700,1170),1),'trees',86)
if not NT:
    c=op('s3/clouds.png'); c=c.resize((1260,168),1); c.putalpha(c.getchannel('A').point(lambda v: max(0,min(255,(v-90)*3)))); n=tint(c,(.55,.52,.82)); s=Image.new('RGBA',(1260,336)); s.paste(c,(0,0)); s.paste(n,(0,168)); s.save(O+'clouds.webp',quality=90,method=6)
