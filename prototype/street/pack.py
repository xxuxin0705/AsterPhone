# 把渲好的几层拼成手机里用的图
from PIL import Image, ImageFilter, ImageEnhance as E
import numpy as np, os
D='/home/claude/bl/ly/'; O='/home/claude/asterphone/phone/assets/street/'; op=lambda n: Image.open(D+n+'.png').convert('RGBA')
def pop(im):   # 和给作者看的图一样，颜色提一点
    a=im.getchannel('A'); c=E.Color(im.convert('RGB')).enhance(1.08); c.putalpha(a); return c
feather=lambda s,r=6: (lambda m: (m.paste(255,(16,16,s[0]-16,s[1]-16)), m.filter(ImageFilter.GaussianBlur(r)))[1])(Image.new('L',s,0))
sh,ba=np.asarray(op('plate')).astype(float),np.asarray(op('bare')).astype(float); k=np.clip(sh[...,:3]/np.maximum(ba[...,:3],1),.66,1.02)   # 猫压进台阶的地方是黑的，影子最深只留到这么深
pl=ba.copy(); pl[...,:3]=np.clip(ba[...,:3]*k,0,255); pl=Image.fromarray(pl.astype('uint8'))
st=Image.open('sum.png').convert('RGBA'); st.paste(pl,(1080,900),feather(pl.size))
top=op('top'); W,UP=3680,480; full=Image.new('RGBA',(W,2040)); full.paste(st,(0,UP)); m=Image.new('L',top.size,255); [m.paste(int(255*(1-i/12)),(0,UP+i,W,UP+i+1)) for i in range(12)]; full.paste(top,(0,0),m)
pop(full).save(O+'street.webp',quality=86,alpha_quality=90,method=6); pop(full).save(D+'full.png')
for n in ('flower','photo','post','booth','gacha','claw','paper','closet'): pop(op('m_'+n)).save(O+f'it-{n}.webp',quality=84,method=6)
def nodark(im):   # 猫压进台阶的那一圈是死黑的，抹成透明
    x=np.asarray(im).astype(float); x[...,3]*=np.clip((x[...,:3].max(-1)-14)/40,0,1); return Image.fromarray(x.astype('uint8'))
for a,b in (('nap','cat-nap'),('wake','cat-wake'),('happy','cat-happy')): pop(nodark(op(a)) if b != 'cat-happy' else op(a)).save(O+b+'.webp',quality=88,method=6)
f=[pop(op(f'kit{i:02}')) for i in range(20)]; w,h=f[0].size; s=Image.new('RGBA',(w*10,h*2)); [s.paste(x,(i%10*w,i//10*h)) for i,x in enumerate(f)]; s.save(O+'cat-kit.webp',quality=86,method=6)
import PIL.ImageChops as IC; IC.offset(op('clouds'),14,0).save(O+'clouds.webp',quality=80,method=6)
for n in sorted(os.listdir(O)): print(n,os.path.getsize(O+n)//1024,'KB')
