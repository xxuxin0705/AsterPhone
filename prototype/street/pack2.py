# 把 st2.py 渲的白天 / 夜里拼成手机里用的图：python pack2.py day|night
import sys, json, numpy as np
from PIL import Image, ImageFilter, ImageEnhance as E
M=sys.argv[1]; N='-n' if M=='night' else ''; D='/home/claude/bl/'; O='/home/claude/asterphone/phone/assets/street/'; S=.8; op=lambda p: Image.open(D+p).convert('RGBA'); info=json.load(open(D+'ly/info.json'))
def pop(im): a=im.getchannel('A'); c=E.Color(im.convert('RGB')).enhance(1.08); c.putalpha(a); return c
def save(im,n,q=86): im.save(O+n+N+'.webp',quality=q,alpha_quality=90,method=6)
st=op(f's2/{M}_street.png'); ba=op(f's2/{M}_bare.png'); x0,y0=round(1080*S),round(1380*S); a=np.asarray(st.crop((x0,y0,x0+ba.width,y0+ba.height))).astype(float); b=np.asarray(ba).astype(float)
k=np.clip(a[...,:3]/np.maximum(b[...,:3],1),.66,1.02); b[...,:3]=np.clip(b[...,:3]*k,0,255); pl=Image.fromarray(b.astype('uint8'))   # 猫压着的地方是黑的，影子最深只留到这么深
m=Image.new('L',pl.size,0); m.paste(255,(14,14,pl.width-14,pl.height-14)); st.paste(pl,(x0,y0),m.filter(ImageFilter.GaussianBlur(5))); st=pop(st); st.save(D+f's2/{M}_full.png')
for i in range(3): save(st.crop((i*980,0,i*980+984,st.height)),f'street-{i+1}')
for n in ('flower','photo','post','booth','gacha','claw','paper','closet'):
    q=op(f'ly/m_{n}.png'); b=info[n]; w,h=round(q.width*S),round(q.height*S); c=st.resize((st.width,st.height)).crop((round(b[0]*S),round(b[1]*S),round(b[0]*S)+w,round(b[1]*S)+h)); c.putalpha(q.getchannel('A').resize((w,h),3)); save(c,'it-'+n,88)
# 猫：夜里的颜色照夜里渲的那一张来调，别的帧跟着调
def grade(im,ref):   # 每个地方按「夜里 ÷ 白天」变色
    if M=='day': return im
    a,r=np.asarray(ref[0]).astype(float),np.asarray(ref[1]).astype(float); bl=lambda x: np.asarray(Image.fromarray(x.clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(14))).astype(float)
    wa,wr=a[...,3:]/255,r[...,3:]/255; R_,A_=r[...,:3]*wr,a[...,:3]*wa; G=R_.sum((0,1))/A_.sum((0,1)); e_=40 if im.width<270 else 1e6; f=(bl(R_)+e_*G)/(bl(A_)+e_); q=np.asarray(im).astype(float).copy(); q[...,:3]=(q[...,:3]*np.clip(f,.15,1.6)).clip(0,255); return Image.fromarray(q.astype('uint8'))
def nodark(im):   # 猫压进台阶的那一圈是死黑的，抹成透明
    x=np.asarray(im).astype(float).copy(); x[...,3]*=np.clip((x[...,:3].max(-1)-14)/40,0,1); return Image.fromarray(x.astype('uint8'))
rs=lambda im: im.resize((round(im.width*S),round(im.height*S)),3)
ref=lambda d,n: (op(f'ly/{d}.png'),(lambda a,b: b.crop((20,20,20+a.width,20+a.height)))(op(f'ly/{d}.png'),op(f's2/night_{n}.png'))) if M=='night' else None
for s,d,c in (('nap','nap','nap'),('wake','nap','nap'),('happy','kit00','kit')): q=op(f'ly/{s}.png'); save(rs(pop(grade(q if s=='happy' else nodark(q),ref(d,c)))),'cat-'+s,90)
fr=[rs(pop(grade(op(f'ly/kit{i:02}.png'),ref('kit00','kit')))) for i in range(20)]; w,h=fr[0].size; s=Image.new('RGBA',(w*10,h*2)); [s.paste(f,(i%10*w,i//10*h)) for i,f in enumerate(fr)]; save(s,'cat-kit',84)
