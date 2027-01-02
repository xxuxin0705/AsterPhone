# 花、瓶子、丝带切成一件件，带「能染色的地方」；染色的算法和手机里一样
import numpy as np, math, random, json, cv2, OpenEXR
from PIL import Image, ImageDraw, ImageFilter
op=lambda p: Image.open(p).convert('RGBA'); hx=lambda h: np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
lin=lambda c: np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
FIX=[lin(hx(c)) for c in '#8ccf7a #6db868 #a9dc8c #a0b585 #ffd257 #ffb35e #a8714b #c98f5c #8a5a3c #e09a2a #fff3c0 #ffe9b0 #cfe8a8 #f08a4b #dff0b8 #ffd68f #a9806a #c9dd8a #f0a04b #fff6e0 #b9dca6 #f08ab4 #e6f0c4 #ffd9a0 #f2b3c0 #a8d08c #6f9a5e #8cc07a #7db573 #8db56a #a5d37f #8fc672 #bfe296 #8a5f50 #9c5a52'.split()]
LEAFY=(16,21)   # 本来就是绿的：整枝都能染
def alb(n):
    for p in OpenEXR.File(f'fl/{n}.exr').parts:
        if p.name().endswith('Diffuse Color'): c=p.channels; return np.stack([c[k].pixels for k in c],-1) if len(c)>1 else next(iter(c.values())).pixels
def cells(n,cw,ch,cols,N):
    im=op(f'fl/{n}.png'); a=alb(n).astype('f'); d=np.min([np.abs(a/.97-f).max(-1) for f in FIX],0); m=Image.fromarray(((d>.032)*255).astype('uint8')).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1)); o=[]
    for i in range(N): b=(i%cols*cw,i//cols*ch,i%cols*cw+cw,i//cols*ch+ch); c=im.crop(b); q=c.getbbox(); o.append((c.crop(q),m.crop(b).crop(q),(cw/2-q[0],q[3]-q[1])))
    return o
UP={1,7,8,11,14,15,16,17,18,19,20,21,22,23}
H=cells('heads',512,512,4,12)+cells('heads2',512,800,6,12)
def tint(im,m,c,ref=None,way='r'):   # c 一个颜色，或者两个颜色＝渐变；way：r 从花心到花边，v 从上到下
    a=np.asarray(im).astype(float)/255; k=np.asarray(m).astype(float)/255; L=a[...,:3]@np.array([.3,.59,.11]); on=(k>.5)&(a[...,3]>.9); h,w=L.shape
    ref=ref or np.percentile(L[on],80); r=(L/ref)[...,None]
    if isinstance(c,str): t=hx(c)
    else:
        y,x=np.mgrid[0:h,0:w]; g=np.hypot((x-w/2)/(w/2),(y-h/2)/(h/2)) if way=='r' else y/h; g=np.clip((g-.12)/.76,0,1); g=(g*g*(3-2*g))[...,None]; t=hx(c[0])*(1-g)+hx(c[1])*g; t=t+(hx(c[1])-t)*np.clip((1-r)*2.2,0,.85)*(way=='r')
    o=np.where(r<=1,t*r,t+(1-t)*np.clip((r-1)/(1/ref-1+1e-6),0,1)); a[...,:3]=a[...,:3]*(1-k[...,None])+o*k[...,None]; return Image.fromarray((a.clip(0,1)*255).round().astype('uint8'))
# 瓶子：全是玻璃。一张图里 明暗 0.8 是本色、越暗越深、到 1 是白的反光；透明度自己带
REF=.8; VN=['波点圆瓶','细颈瓶','竹节瓶','双耳南瓜瓶','荷叶口高脚瓶','圆肚高脚瓶','螺旋瓶','长颈球瓶','卷边瓶','肩瓶','叠叠方瓶']
WAT=[(.34,.97),(.55,.97),(.40,.97),(.42,.97),(.30,.70),(.34,.60),(.42,.97),(.48,.97),(.40,.97),(.34,.97)]   # 水面、水底
def mouths(n,cam,tz,scale,W):   # 瓶口 / 盆口里面能看见的那块：比中轴那个面更靠后的就是里面
    for p in OpenEXR.File(f'fl/{n}.exr').parts:
        if p.name().endswith('.Depth'): Zd=np.squeeze(next(iter(p.channels.values())).pixels).astype(float)
    H_=Zd.shape[0]; dv=np.array([30,tz-cam]); L=np.hypot(*dv); dy,dz=dv/L; v=(H_/2-.5-np.arange(H_))*scale/W; z=tz+v/dy; ax=(30*dy+(z-cam)*dz)[:,None]; return ((Zd>ax+.03)&(Zd<1e4)).astype('uint8')*255
def over(T,A,t,al): na=al+A*(1-al); T[:]=np.where(na>0,(t*al+T*A*(1-al))/np.maximum(na,1e-4),T); A[:]=na
def soft(w,h,f,S=3,bl=.8): L=Image.new('L',(w*S,h*S),0); f(ImageDraw.Draw(L),S); return np.asarray(L.resize((w,h),1).filter(ImageFilter.GaussianBlur(bl))).astype(float)/255
def curve(d,P,S,w): len(P)>1 and d.line([(x*S,y*S) for x,y in P],fill=255,width=round(w*S),joint='curve'); [d.ellipse((x*S-w*S/2,y*S-w*S/2,x*S+w*S/2,y*S+w*S/2),fill=255) for x,y in (P[0],P[-1])]
def glass():
    im=op('fl/vases.png'); al=alb('vases').astype('f'); dot=np.abs(al/.97-lin(hx('#f2b3c0'))).max(-1)<.04; PU=4096/24; o=[]; MO=mouths('vases',5.2,1.42,24,4096)
    for i in range(10):
        x0=round(i*2.4*PU); bx=(x0,0,round(x0+2.4*PU),540); c=im.crop(bx); q=c.getbbox(); D=np.asarray(Image.fromarray((dot*255).astype('uint8')).crop(bx).crop(q).filter(ImageFilter.MaxFilter(7)))>0; c=np.asarray(c.crop(q)).astype(float)/255; M=c[...,3]; h,w=M.shape; cx=1.2*PU-q[0]; lum=c[...,:3].mean(-1); lum[D]=1; mo=Image.fromarray(MO).crop(bx).crop(q); mo=np.asarray(mo).copy(); mo[int(h*.45):]=0; n_,lb,st,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(mo,cv2.MORPH_OPEN,np.ones((3,3)))); mo=cv2.GaussianBlur((lb==1+np.argmax(st[1:,4])).astype('f'),(0,0),.8).astype(float)
        hw=np.array([np.max(np.abs(np.nonzero(M[y]>.5)[0]-cx)) if (M[y]>.5).any() else 0 for y in range(h)]); inn=hw.copy()
        if i==3: body=[(.34,1.58),(.36,1.5),(.44,1.36),(.85,1.15),(1.05,.72),(.95,.3),(.55,0)]; hw=np.interp(np.arange(h),[0]+[h-4-z*PU*.985 for _,z in body],[.52*PU]+[r*PU for r,_ in body]); hw=np.convolve(np.pad(hw,24,'edge'),np.hanning(51)[1:-1]/np.hanning(51).sum(),'valid')
        d=cv2.distanceTransform((M>.5).astype('uint8'),cv2.DIST_L2,5); e=np.exp(-d/13); y=np.arange(h)[:,None]/h; pt=lambda th,yy: (cx+math.sin(th)*hw[int(np.clip(yy,0,h-1))],yy)
        T=np.full((h,w),.8)-.17*e; A=(.26+.42*e)*M
        # 水：下面那截颜色深一点，水面一圈亮线
        w0,w1=WAT[i]; inb=(d>9)*M; wm=((y>w0)&(y<w1))*inb; over(T,A,.74,wm*.24); rw=hw[int(h*w0)]-9; su=soft(w,h,lambda g,S: (g.ellipse(((cx-rw)*S,(h*w0-rw*.13)*S,(cx+rw)*S,(h*w0+rw*.13)*S),fill=255))); over(T,A,.92,su*.42*M); sl=soft(w,h,lambda g,S: g.ellipse(((cx-rw)*S,(h*w0-rw*.13)*S,(cx+rw)*S,(h*w0+rw*.13)*S),outline=255,width=7)); over(T,A,1,sl*.75*M)
        # 玻璃壁：里面一圈细亮线；瓶底厚
        over(T,A,1,np.exp(-((d-12)/1.7)**2)*.5*M*(y>.06)); bt=np.clip((y-.925)/.05,0,1)*M*(d>4); over(T,A,.66,bt*.34); 
        if i==3: L=soft(w,h,lambda g,S:[curve(g,[pt(t,yy) for yy in np.arange(h*.37,h*.97,3)],S,2.2) for t in (-1.0,-.52,0,.52,1.0)]); over(T,A,.6,L*.5*M); L2=np.roll(L,4,1); over(T,A,1,L2*.55*M)
        if i==6:
            PP=[]
            for t0 in np.arange(-5,3,.62): P=[(t0+(yy/h)*3.0,yy) for yy in np.arange(h*.10,h*.96,4)]; P=[pt(t,yy) for t,yy in P if abs(t)<1.45]; len(P)>2 and PP.append(P)
            L=soft(w,h,lambda g,S:[curve(g,P,S,2.4) for P in PP]); over(T,A,.6,L*.5*M); over(T,A,1,np.roll(L,5,1)*.6*M)
        if i in (4,7,8): # 琉璃里裹着的云雾
            rr=np.random.default_rng(i); n=sum(cv2.resize(rr.normal(0,1,(int(h/s/.5)+4,int(w/s)+4)),(w+60,h+60),interpolation=cv2.INTER_CUBIC)[:h,:w]*a for s,a in ((90,1),(40,.5),(18,.25))); sh=np.stack([np.roll(n[yy],int(yy*.5)) for yy in range(h)]); over(T,A,1,np.clip((sh-.25)*1.3,0,1)*.42*inb*(y>.12)*(y<(.7 if i==4 else .95)))
        if i==0: over(T,A,1,np.asarray(Image.fromarray((D*255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))).astype(float)/255*.92)
        # 线：用原来画的线
        ln=np.clip((.80-lum)/.22,0,1)*M; over(T,A,.40,ln*.9)
        # 反光：左边一长一点，右边细细一道，斜着一片
        a_,b_={0:(.26,.66),1:(.60,.86),2:(.66,.90),3:(.46,.80),4:(.30,.66),5:(.30,.58),6:(.34,.68),7:(.50,.82),8:(.34,.82),9:(.20,.76)}[i]
        H1=soft(w,h,lambda g,S:(curve(g,[pt(-.80,yy) for yy in np.arange(h*a_,h*b_,3)],S,13),curve(g,[pt(-.80,h*min(.95,b_+.065)),pt(-.80,h*min(.95,b_+.066))],S,11))); H2=soft(w,h,lambda g,S:curve(g,[pt(1.02,yy) for yy in np.arange(h*(a_+.06),h*b_,3)],S,5)); H3=soft(w,h,lambda g,S:curve(g,[pt(-.40,yy) for yy in np.arange(h*(a_+.02),h*(b_-.05),3)],S,24),bl=5)
        over(T,A,1,H3*.24*M); over(T,A,1,H2*.7*M); over(T,A,1,H1*.95*M); T2=.8*(1-(1-lum)*.9); 
        if i in (3,6): T2=T2*(1-L*.30)
        if i==0: T2=T2+(1-T2)*np.asarray(Image.fromarray((D*255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))).astype(float)/255
        T2=T2*(1-.10*np.exp(-d/26)); T2=T2+(1-T2)*np.clip(H1*.92+H3*.20+H2*.35,0,1); o.append([T,A,cx,inn,T2,M,mo])
    # 叠叠方瓶：三个玻璃方块错开摞着
    w,h=330,620; T=np.full((h,w),.8); A=np.zeros((h,w)); B=[(44,400,196,186),(84,214,196,184),(36,22,204,190)]; dx,dy=40,-24   # 左、上、宽、高
    for n,(x,y,bw,bh) in enumerate(B):
        thin=n==2; f=[(x,y),(x+bw,y),(x+bw,y+bh),(x,y+bh)]; bk=[(a+dx,b+dy) for a,b in f]; poly=lambda P: soft(w,h,lambda g,S:g.polygon([(a*S,b*S) for a,b in P],fill=255)); line=lambda P,t=3.,bl=.6: soft(w,h,lambda g,S:curve(g,P,S,t),bl=bl)
        side=[f[1],bk[1],bk[2],f[2]]; top=[f[0],f[1],bk[1],bk[0]]; over(T,A,.68,poly(side)*.52); over(T,A,.95,poly(top)*.42); over(T,A,.8,poly(f)*.34)
        for P in ([bk[0],bk[3]],[bk[3],bk[2]],[bk[3],f[3]]): over(T,A,.62,line(P,2.)*.45)
        if not thin:   # 实心玻璃厚：里面再套一个小方块，角上折光
            i_=20; g_=[(x+i_,y+i_),(x+bw-i_,y+i_),(x+bw-i_,y+bh-i_-8),(x+i_,y+bh-i_-8)]; over(T,A,1,poly(g_)*.14); [over(T,A,.6,line([a,b],2.2)*.5) for a,b in zip(g_,g_[1:]+g_[:1])]; [over(T,A,1,line([a,b],3)*.55) for a,b in zip(f,g_)]; over(T,A,.62,poly([f[3],f[2],g_[2],g_[3]])*.30); over(T,A,.66,poly([bk[2],f[2],(f[2][0],f[2][1]-30),(bk[2][0],bk[2][1]-30)])*.3)
        for P in ([f[0],f[1]],[f[1],f[2]],[f[2],f[3]],[f[3],f[0]],[f[0],bk[0]],[bk[0],bk[1]],[f[1],bk[1]],[bk[1],bk[2]],[bk[2],f[2]]): over(T,A,.40,line(P,3.8)*.9)
        over(T,A,1,line([(x+9,y+16),(x+9,y+bh-34)],5)*.9); over(T,A,1,poly([(x+34,y+bh*.72),(x+bw*.42,y+22),(x+bw*.58,y+22),(x+52,y+bh*.72)])*.26); over(T,A,1,line([(x+bw-10,y+30),(x+bw-10,y+bh*.55)],3)*.7)
    A=A.clip(0,1); T2=(T*A+.84*(1-A)); M=np.clip(A*6,0,1); f=B[2]; P=[(f[0],f[1]),(f[0]+f[2],f[1]),(f[0]+f[2]+dx,f[1]+dy),(f[0]+dx,f[1]+dy)]; mo=poly(P); T,A,T2,M,mo=[cv2.resize(q[:590],(277,496),interpolation=cv2.INTER_AREA) for q in (T,A,T2,M,mo)]; o.append([T,A,136,np.where(np.arange(496)<172,99,94).astype(float),T2,M,mo]); return o
VS=glass()
def lay2(T,A,c): im=Image.fromarray((np.dstack([T,T,T,A]).clip(0,1)*255).round().astype('uint8')); return tint(im,Image.new('L',im.size,255),c,REF,'v')
def vase(i,c='#ffffff',o=0):   # o：0 全透 … 1 完全不透。回两层：插在花后面的（瓶口里面）、盖在花前面的
    T,A,cx,hw,T2,M,mo=VS[i]; g=lay2(T,A,c); k=lay2(T2,M*(1-mo)*o,c); k0=Image.new('RGBA',g.size); q=np.asarray(g).copy(); q[...,3]=(q[...,3]*(1-o*.85*(1-mo*.0))).astype('uint8'); k0.alpha_composite(Image.fromarray(q)); k0.alpha_composite(k); return lay2(T2*.80,M*mo*o,c),k0
# 丝带：大蝴蝶结 + 两条长带子；画白的，再染
def ribbon(hw,kind=1):
    S=3; W,Hh=620,760; im=Image.new('RGBA',(W*S,Hh*S)); X,Y=W/2,150
    def bz(*p,n=26): return [tuple(sum(c*q[i] for c,q in zip(((1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3),p)) for i in (0,1)) for t in [k/n for k in range(n+1)]]
    def shape(P,f,al,ln=(196,178,186)):
        t=Image.new('RGBA',im.size); d=ImageDraw.Draw(t); q=[((X+x)*S,(Y+y)*S) for x,y in P]; d.polygon(q,fill=f+(al,)); d.line(q+q[:2],fill=ln+(255,),width=5*S//2,joint='curve'); im.alpha_composite(t)
    def fold(P,w=2,c=(214,200,208)): t=Image.new('RGBA',im.size); ImageDraw.Draw(t).line([((X+x)*S,(Y+y)*S) for x,y in P],fill=c+(255,),width=w*S,joint='curve'); im.alpha_composite(t)
    def strip(c0,w0,w1,f):   # 沿一条曲线的带子，末尾剪成燕尾
        L,R_=[],[]; n=len(c0)
        for i,(x,y) in enumerate(c0): a,b=c0[max(0,i-1)],c0[min(n-1,i+1)]; dx,dy=b[0]-a[0],b[1]-a[1]; l=math.hypot(dx,dy) or 1; w=(w0+(w1-w0)*i/(n-1))*(1+.16*math.sin(i*.55)); L.append((x-dy/l*w,y+dx/l*w)); R_.append((x+dy/l*w,y-dx/l*w))
        e=c0[-1]; p=c0[-4]; shape(L+[(p[0],p[1])]+R_[::-1],f,236); fold([( (a[0]*.72+b[0]*.28),(a[1]*.72+b[1]*.28)) for a,b in zip(L[2:-4],R_[2:-4])],2)
    if kind==2: strip(bz((-6,0),(-60,110),(10,210),(-70,370)),15,25,(246,240,244)); strip(bz((8,0),(80,90),(20,230),(110,345)),15,25,(255,252,253))
    else: strip(bz((-4,0),(-40,80),(-55,100),(-48,165)),15,23,(246,240,244)); strip(bz((6,0),(40,70),(70,90),(60,140)),15,23,(255,252,253))
    w=hw+4; shape(bz((-w,-13),(-w*.5,2),(w*.5,2),(w,-13))+bz((w,13),(w*.5,30),(-w*.5,30),(-w,13)),(250,245,248),255)
    for s in (-1,1):
        o=bz((0,0),(s*50,-95),(s*150,-120),(s*165,-52))+bz((s*165,-52),(s*176,6),(s*110,70),(0,10)); shape(o,(255,252,253) if s>0 else (252,246,249),240); inn=bz((s*12,2),(s*52,-46),(s*104,-66),(s*128,-40))+bz((s*128,-40),(s*128,-6),(s*74,30),(s*12,6)); shape(inn,(228,214,222),240); fold(bz((s*20,-16),(s*60,-70),(s*100,-88),(s*140,-78)),2)
    shape(bz((-20,-22),(-8,-30),(8,-30),(20,-22))+bz((22,20),(8,32),(-8,32),(-22,20)),(255,252,253),255); fold([(-7,-18),(-5,0),(-8,18)]); fold([(8,-16),(6,2),(8,16)])
    im=im.resize((W,Hh),1); return im,Image.new('L',im.size,255),(X,Y+8)
