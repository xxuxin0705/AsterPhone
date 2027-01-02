# 花店和插花页的屋子，白天夜里各一张：python flroom.py（只出这四张，不动花和花瓶）
import numpy as np, random
from PIL import Image, ImageDraw, ImageFilter
O='/home/claude/asterphone/phone/assets/flower/'; op=lambda p: Image.open(p).convert('RGBA'); hx=lambda h: np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); save=lambda im,n: im.convert('RGB').save(O+n+'.webp',quality=86,method=6)
def warm(im,glow,bulbs):   # 夜里：远处偏玫瑰色（冷色的东西偏淡紫，不然发灰），近灯的地方接近白天再暖一点
    a=np.asarray(im.convert('RGB')).astype(float)/255; h,w=a.shape[:2]; y,x=np.mgrid[0:h,0:w]; g=sum(s*np.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2)) for cx,cy,rx,ry,s in glow)
    for bx,by in bulbs: g=g+.16*np.exp(-((x-bx)**2+(y-by)**2)/2/95**2)
    g=np.clip(g,0,1)[...,None]; cool=ss(.02,.16,a[...,1:].max(-1)-a[...,0])[...,None]; far=hx('#c98fa0')*(1-cool)+hx('#a596d6')*cool; mid=hx('#f0c0ae')*(1-cool)+hx('#d3c4ea')*cool; near=hx('#fff0d2')*(1-cool)+hx('#fbf3ea')*cool
    t1,t2=ss(0,.55,g),ss(.4,1,g); return Image.fromarray((np.clip(a*((far*(1-t1)+mid*t1)*(1-t2)+near*t2),0,1)*255).astype('uint8')).convert('RGBA')
def hang(im,bulbs,wire=None):   # 一串小灯泡
    S=3; w,h=im.size; top=int(min(b[1] for b in bulbs))-90; hh=int(max(b[1] for b in bulbs))+90-top; L=Image.new('RGBA',(w*S,hh*S)); d=ImageDraw.Draw(L); q=lambda x,y:(x*S,(y-top)*S)
    if wire: d.line([q(*p) for p in wire],fill=(122,82,82,255),width=4*S,joint='curve')
    for x,y in bulbs: X,Y=q(x,y); d.rounded_rectangle((X-5*S,Y-19*S,X+5*S,Y-8*S),2*S,fill=(122,82,82,255)); d.ellipse((X-12*S,Y-11*S,X+12*S,Y+14*S),fill=(255,247,214,255),outline=(214,150,96,255),width=2*S)
    L=L.resize((w,hh),1); a=np.asarray(im.convert('RGB')).astype(float)/255; y,x=np.mgrid[0:h,0:w]; gl=sum(np.exp(-((x-bx)**2+(y-by)**2)/2/20**2)*.75+np.exp(-((x-bx)**2+(y-by)**2)/2/52**2)*.3 for bx,by in bulbs); gl=np.clip(gl,0,1)[...,None]
    a=1-(1-a)*(1-gl*hx('#ffd489')*.62); im=Image.fromarray((a.clip(0,1)*255).astype('uint8')).convert('RGBA'); im.alpha_composite(L,(0,top)); return im
# 货架：灯泡挂在彩旗绳上，旗子和旗子中间
s=op('fl/shop.png'); U=1260/520; line=lambda x: (150-32*((x-260)/260)**2)*U; FX=[23,80,137,194,250,306,364,420,477]; B=[(x*U,line(x)+20) for x in FX]
bg=Image.new('RGBA',s.size,(255,245,230,255)); bg.alpha_composite(s); save(bg,'shop'); save(hang(warm(bg,[(630,1250,640,900,.95),(630,2180,640,330,.55)],B),B),'shop-n')
# 插花：窗外白天夜里，窗帘杆上搭一串灯泡
a=op('fl/desk.png'); BG=op('bgA.png').crop((0,250,760,1010)).resize((1260,1260),3)
def view(n):
    bg=Image.new('RGBA',a.size,(200,233,247,255)); b=BG.copy()
    if n:
        q=np.asarray(b).astype(float).copy(); r,g,bl=q[...,0],q[...,1],q[...,2]; green=(g>bl*1.03); y=np.linspace(0,1,q.shape[0])[:,None]
        sky=np.stack([28+44*y+0*r,28+40*y+0*r,86+70*y+0*r],-1); lum=q[...,:3].mean(-1); cloud=((~green)&(lum>225)&(y<.42)); q[...,:3]=np.where(green[...,None],q[...,:3]*np.array([.30,.50,.62]),np.where(y[...,None]>.42,q[...,:3]*np.array([.30,.42,.66]),sky)); q[...,:3]=np.where(cloud[...,None],q[...,:3]*.45+np.array([88,80,150])*.55,q[...,:3]); b=Image.fromarray(q.clip(0,255).astype('uint8')); b=Image.blend(b,b.filter(ImageFilter.GaussianBlur(1.2)),.6)
        d=ImageDraw.Draw(b); rr=random.Random(5)
        for _ in range(46): X,Y,R_=rr.uniform(190,1070),rr.uniform(60,420),rr.choice([1.5,2,2.6]); b.getpixel((int(X),int(Y)))[1]<75 and d.ellipse((X-R_,Y-R_,X+R_,Y+R_),fill=(255,244,212,255))
        M=Image.new('L',b.size,0); dm=ImageDraw.Draw(M); dm.ellipse((790,130,890,230),fill=255); dm.ellipse((760,112,862,214),fill=0); G_=Image.new('L',b.size,0); ImageDraw.Draw(G_).ellipse((740,80,940,280),fill=70); b.paste((255,240,204),(0,0),G_.filter(ImageFilter.GaussianBlur(34))); b.paste((255,240,204),(0,0),M)
    bg.alpha_composite(b,(0,420)); return bg
d0=view(0); d0.alpha_composite(Image.new('RGBA',a.size,(255,255,255,46))); d0.alpha_composite(a); save(d0,'desk')
sag=lambda x: 352+46*(1-((x%252-126)/126)**2); B=[(x,sag(x)+18) for x in range(42,1260,84)]
f=warm(a,[(630,1950,760,760,1.0),(630,420,900,330,.45)],B); f.putalpha(a.getchannel('A')); d1=view(1); d1.alpha_composite(f); save(hang(d1,B,[(x,sag(x)) for x in range(0,1261,6)]),'desk-n')
