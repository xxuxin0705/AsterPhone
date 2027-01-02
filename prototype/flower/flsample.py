exec(open('flkit.py').read()); import sys
src=open('flcomp.py').read(); PT=op('fl/pots.png'); PU=4096/19.6; POT=[]; PM_=mouths('pots',4.6,.9,19.6,4096)
for i in range(4): cx=(i*2.4+1.25)*PU; bx=(int(cx-1.15*PU),0,int(cx+1.15*PU),800); c=PT.crop(bx); q=c.getbbox(); POT.append((c.crop(q),Image.fromarray(PM_).crop(bx).crop(q).filter(ImageFilter.GaussianBlur(1))))
from PIL import ImageFont
F=lambda s,w='Bold': ImageFont.truetype(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{w}.ttc',s,index=2)
g={}; exec(src[src.index('def stem('):src.index('SZ=[')],globals())
K=148.7/160; SC=[.88,.95,.72,.9,.88,.86,.78,1.15,1.2,.72,.98,1.22]+[.84,.78,.9,.86,.98,1.15,1.0,1.1,1.05,1.1,1.05,1.05]
NM=['玫瑰','郁金香','雏菊','向日葵','绣球','康乃馨','百合','薰衣草','满天星','波斯菊','芍药','尤加利','洋牡丹','铁线莲','梅花','樱花枝','蕨叶','飞燕草','雪果','蝴蝶兰','莲蓬','兰叶','铃兰','多头玫瑰']
def head(im,i,x,y,s=1,rot=0,col=None,sel=0):
    c,m,(ax,h)=H[i]
    if col: c=tint(c,m if i not in LEAFY else Image.new('L',c.size,255),col,way='v' if i in UP and i!=1 else 'r')
    s*=K*SC[i]; ax,ay=(ax,h*.98) if i in UP else (c.width/2,c.height/2); c=c.resize((max(1,round(c.width*s)),max(1,round(c.height*s))),1 if s<1 else 3); ax*=s; ay*=s; R=int(math.hypot(*c.size))+4; t=Image.new('RGBA',(2*R,2*R)); t.alpha_composite(c,(round(R-ax),round(R-ay))); t=t.rotate(-rot,3)
    if sel: q=Image.fromarray(cv2.dilate(np.asarray(t.getchannel('A')),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(19,19)))).filter(ImageFilter.GaussianBlur(1)); g=Image.new('RGBA',t.size,(255,255,255,255)); g.putalpha(q); g.alpha_composite(t); t=g
    im.alpha_composite(t.crop((max(0,int(R-x)),max(0,int(R-y)),2*R,2*R)),(max(0,int(x-R)),max(0,int(y-R))))
VK=1.28   # 瓶子比原图放大一点
def neck(i):
    if i==10: return 175,94
    hw=VS[i][3]; h=len(hw); a=int(h*.06); b=int(h*.5); y=a+int(np.argmin(hw[a:b])); return y,hw[y]
BOT=[.9,.9,.9,.9,.68,.57,.9,.9,.9,.9,.93]
def bez3(im,P,w,col):
    S=2; t=Image.new('RGBA',(im.width*S//1,900*S)); oy=int(min(p[1] for p in P))-20; d=ImageDraw.Draw(t); q=[(x*S,(y-oy)*S) for x,y in P]
    for ww,c in ((w+3,tuple(int(v*.62) for v in col)),(w,col)): d.line(q,fill=c+(255,),width=int(ww*S),joint='curve')
    im.alpha_composite(t.resize((im.width,900),1),(0,max(0,oy)))
def arrange(im,x,y,v,vc,L,rb=None,rc='#ffd0dc',o=0):
    V0,V=[q.resize((round(q.width*VK),round(q.height*VK)),3) for q in vase(v,vc,o)]; cx=VS[v][2]*VK; top=y-V.height; hw=VS[v][3]; h=len(hw); shadow(im,x+14,y-6,V.width*.42,16,70); ny,nw=neck(v); ny=max(ny,h*.05); ry=top+V.height*.05; N=len(L); ord_=sorted(range(N),key=lambda j:L[j][1]); rank={j:(k+.5)/N*2-1 for k,j in enumerate(ord_)}; by=h*BOT[v]; bw=max(6,hw[int(by)]-26)
    im.alpha_composite(V0,(round(x-cx),round(top)))
    for j,(i,dx,dy,s,*_) in enumerate(L):   # 花杆：瓶底 → 穿过瓶颈 → 花
        u=rank[j]; p0=(x-u*bw*VK*.75,top+(by-8*abs(u))*VK); p1=(x+u*max(0,nw-11)*VK,top+ny*VK); p2=(x+dx,ry+dy); P=[(p0[0]+(p1[0]-p0[0])*t,p0[1]+(p1[1]-p0[1])*t) for t in [k/10 for k in range(11)]]; vx,vy=p1[0]-p0[0],p1[1]-p0[1]; l=math.hypot(p2[0]-p1[0],p2[1]-p1[1]); m=(p1[0]+vx/math.hypot(vx,vy)*l*.5,p1[1]+vy/math.hypot(vx,vy)*l*.5)
        P+=[((1-t)**2*p1[0]+2*t*(1-t)*m[0]+t*t*p2[0],(1-t)**2*p1[1]+2*t*(1-t)*m[1]+t*t*p2[1]) for t in [k/20 for k in range(1,21)]]; bez3(im,P,(7 if i in (14,15,18) else 10 if i in UP else 8)*(1 if i not in UP else .55+.45*s),(138,95,80) if i==14 else (150,112,92) if i in (15,18) else (112,190,108))
    im.alpha_composite(V,(round(x-cx),round(top)))
    for i,dx,dy,s,*q in L: head(im,i,x+dx,ry+dy,s,*q)
    if rb: R_,m,(rx,ryy)=ribbon(nw*VK,rb); R_=tint(R_,m,rc,.985,'v'); im.alpha_composite(R_,(round(x-rx),round(top+neck(v)[0]*VK-ryy)))
OUT='/home/claude/asterphone/phone/assets/flower/'; DESK=op(OUT+'desk.webp'); SHOP=op('fl/shop.png')
def tabs(d,y,names,on,f=F(38),x0=800,gap=222):
    for k,n in enumerate(names): x=x0+(k-(len(names)-1)/2)*gap; pill(d,x,y,n,f,bg=(255,143,166,255) if k==on else (255,250,242,255),fg=(255,255,255) if k==on else (130,100,92),px=42,py=17)
def dots(d,x,y,cs,on,r=38,gap=104):
    for k,c in enumerate(cs):
        X=x+k*gap
        if k==on: d.ellipse((X-r-9,y-r-9,X+r+9,y+r+9),outline=(255,143,166,255),width=6)
        if isinstance(c,str): d.ellipse((X-r,y-r,X+r,y+r),fill=c,outline=(226,204,196,255),width=3)
        else:
            g=Image.new('RGBA',(r*6,r*6)); gd=ImageDraw.Draw(g); [gd.line([(0,q),(r*6,q)],fill=tuple(int(255*v) for v in hx(c[0])*(1-q/(r*6))+hx(c[1])*q/(r*6))+(255,)) for q in range(r*6)]; mk=Image.new('L',g.size,0); ImageDraw.Draw(mk).ellipse((0,0,r*6-1,r*6-1),fill=255); g.putalpha(mk); d._image.alpha_composite(g.resize((2*r,2*r),1),(round(X-r),round(y-r))); d.ellipse((X-r,y-r,X+r,y+r),outline=(226,204,196,255),width=3)
def wheel(im,x,y,r=38):
    import colorsys; t=Image.new('RGBA',(r*8,r*8)); d=ImageDraw.Draw(t); [d.pieslice((0,0,r*8-1,r*8-1),a,a+4,fill=tuple(int(v*255) for v in colorsys.hsv_to_rgb(a/360,.5,1))+(255,)) for a in range(0,360,3)]; d.ellipse((r*2.4,r*2.4,r*5.6,r*5.6),fill=(255,255,255,255)); im.alpha_composite(t.resize((2*r,2*r),1),(x-r,y-r))

def leaf2(im,x,y,a,l,w,col,S=3):   # 一片小叶子：从 (x,y) 往 a 度长
    A_=math.radians(a); ux,uy=math.sin(A_),-math.cos(A_); nx,ny=-uy,ux; P=[];Q=[];C_=[]
    for k in range(17): t=k/16; b=.22*l*t*t*(1 if a>0 else -1); px,py=x+ux*l*t+0,y+uy*l*t+abs(b)*(abs(a)/90); W=w*math.sin(pi_*t**.8)**.9 if 0<t<1 else 0; P.append((px+nx*W,py+ny*W)); Q.append((px-nx*W,py-ny*W)); C_.append((px,py))
    ox,oy=int(x-l-20),int(y-l-20); t=Image.new('RGBA',(int(2*l+40)*S,int(2*l+40)*S)); d=ImageDraw.Draw(t); f=lambda R:[((p-ox)*S,(q-oy)*S) for p,q in R]; d.polygon(f(P+Q[::-1]),fill=col+(255,)); d.line(f(P+Q[::-1]+P[:1]),fill=tuple(int(v*.62) for v in col)+(255,),width=7,joint='curve'); d.line(f(C_[:13]),fill=tuple(int(v*.78) for v in col)+(255,),width=5); im.alpha_composite(t.resize((t.width//S,t.height//S),1),(max(0,ox),max(0,oy)))
pi_=math.pi
def potted(im,pot,x,y,fn):   # 盆口里面 → 花 → 盆子前沿
    c,m=pot; s=146*1.25/c.width; z=(round(c.width*s),round(c.height*s)); c,m=c.resize(z,1),np.asarray(m.resize(z,1)).copy(); m[int(z[1]*.3):]=0; m=Image.fromarray(m); q=np.asarray(m)>128; ys,xs=np.nonzero(q); X,Y=round(x-z[0]/2),round(y-z[1]); mx,my=X+(xs.min()+xs.max())/2,Y+(ys.min()+ys.max())/2; rx,ry=(xs.max()-xs.min())/2,(ys.max()-ys.min())/2
    shadow(im,x,y-4,z[0]*.5,9); im.alpha_composite(c,(X,Y)); so=Image.new('RGBA',z,(112,150,96,255)); a=np.asarray(m).astype(float)/255; g=np.mgrid[0:z[1],0:z[0]][0]; a=a*np.clip((g-(ys.min()+3))/6,0,1); so.putalpha(Image.fromarray((a*235).astype('uint8'))); im.alpha_composite(so,(X,Y))
    fr=c.copy(); fr.putalpha(Image.fromarray((np.asarray(c)[...,3]*(1-np.asarray(m)/255.)).astype('uint8'))); fn(mx,my,rx,ry,lambda: im.alpha_composite(fr,(X,Y)))
GL=[(126,196,112),(104,178,102),(158,214,130)]
