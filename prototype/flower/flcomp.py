# 花店小样：把花、桶、花瓶摆进画面
import json, math, random, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
op=lambda p: Image.open(p).convert('RGBA'); HD=op('fl/heads.png'); PT=op('fl/pots.png'); NM=['玫瑰','郁金香','雏菊','向日葵','绣球','康乃馨','百合','薰衣草','满天星','波斯菊','芍药','尤加利']
U=160; H=[]
for i in range(12):
    c=HD.crop((i%4*512,i//4*512,i%4*512+512,i//4*512+512)); b=c.getbbox(); c=c.crop(b); up=i in (1,7,8,11); H.append((c,(c.width/2,c.height*(.96 if up else .5)),up))
PU=2048/19.6; POT=[]
for i in range(8): x=(8.55-9.8); cx=(i*2.4-(8.55-9.8))*PU if i<4 else (9.9+(i-4)*2.4+1.25)*PU; c=PT.crop((int(cx-1.15*PU),0,int(cx+1.15*PU),400)); POT.append(c.crop(c.getbbox()))
F=lambda s,w='Bold': ImageFont.truetype(f'/usr/share/fonts/opentype/noto/NotoSansCJK-{w}.ttc',s,index=2)
def head(im,i,x,y,k,rot=0,al=1):   # k：一单位多少像素
    c,(ax,ay),up=H[i]; s=k/U; c=c.resize((max(1,round(c.width*s)),max(1,round(c.height*s))),3); ax*=s; ay*=s; R=int(math.hypot(*c.size))+4; t=Image.new('RGBA',(2*R,2*R)); t.alpha_composite(c,(round(R-ax),round(R-ay))); t=t.rotate(-rot,3); im.alpha_composite(t.crop((max(0,int(R-x)),max(0,int(R-y)),2*R,2*R)),(max(0,int(x-R)),max(0,int(y-R))))
def stem(im,p0,p1,w,bend=.35,col=(126,188,112)):
    S=2; (x0,y0),(x1,y1)=p0,p1; m=(x0+(x1-x0)*bend*.35,y0+(y1-y0)*.62); P=[((1-t)**2*x0+2*(1-t)*t*m[0]+t*t*x1,(1-t)**2*y0+2*(1-t)*t*m[1]+t*t*y1) for t in [i/24 for i in range(25)]]; xs=[p[0] for p in P]; ys=[p[1] for p in P]; ox,oy=int(min(xs)-12),int(min(ys)-12); t=Image.new('RGBA',((int(max(xs))-ox+14)*S,(int(max(ys))-oy+14)*S)); d=ImageDraw.Draw(t)
    for ww,c in ((w+3,tuple(int(v*.62) for v in col)),(w,col)):
        for a,b in zip(P,P[1:]): d.line([((a[0]-ox)*S,(a[1]-oy)*S),((b[0]-ox)*S,(b[1]-oy)*S)],fill=c+(255,),width=int(ww*S)); d.ellipse(((b[0]-ox-ww/2)*S,(b[1]-oy-ww/2)*S,(b[0]-ox+ww/2)*S,(b[1]-oy+ww/2)*S),fill=c+(255,))
    im.alpha_composite(t.resize((t.width//S,t.height//S),1),(max(0,ox),max(0,oy))); return math.degrees(math.atan2(x1-m[0],m[1]-y1))
def put(im,c,cx,by): im.alpha_composite(c,(round(cx-c.width/2),round(by-c.height)))
def shadow(im,cx,cy,rx,ry,a=60): t=Image.new('RGBA',im.size); ImageDraw.Draw(t).ellipse((cx-rx,cy-ry,cx+rx,cy+ry),fill=(140,96,80,a)); im.alpha_composite(t.filter(ImageFilter.GaussianBlur(7)))
def pill(d,x,y,t,f,bg=(255,250,242,255),fg=(104,76,70),px=26,py=12,an='mm',ol=None): w=d.textlength(t,font=f); h=f.size; d.rounded_rectangle((x-w/2-px,y-h/2-py,x+w/2+px,y+h/2+py),(h+2*py)/2,fill=bg,outline=ol,width=3); d.text((x,y-2),t,font=f,fill=fg,anchor='mm')
def ui(im,title):
    d=ImageDraw.Draw(im); f=F(56); d.text((178,312-52),title,font=f,fill=(104,76,70),anchor='lm'); d.line([(104,232),(76,260),(104,288)],fill=(104,76,70),width=8,joint='curve'); d.text((84,92),'21:20',font=F(44),fill=(104,76,70),anchor='lm')
SZ=[.50,.78,.50,.56,.66,.56,.6,.72,.8,.5,.56,.62]
def shop():
    im=op('fl/shop.png'); P=json.load(open('fl/shop.json')); d=ImageDraw.Draw(im); r=random.Random(4)
    for i in range(12):
        (x,y),k=P[f'b{i}']; pot=POT[[0,1,2,3,1,3,0,2,2,0,3,1][i]]; s=k*1.3/pot.width; pot=pot.resize((round(pot.width*s),round(pot.height*s)),3); rim=y-pot.height*.96; kk=k*SZ[i]*.88; up=H[i][2]; L=[]
        if up: L=[(dx*k,dy*k) for dx,dy in {1:[(-.5,-.55),(0,-.78),(.5,-.58),(-.26,-.42),(.27,-.40)],7:[(-.44,-.02),(-.15,-.14),(.16,-.1),(.45,.0),(0,.05)],8:[(-.34,.0),(.34,.02),(0,-.1)],11:[(-.42,.05),(.42,.05),(0,-.12),(-.2,.1),(.22,.1)]}[i]]
        else: L=[(dx*k,dy*k) for dx,dy in ([(-.42,-.62),(.42,-.64),(0,-.92),(-.56,-.16),(.56,-.16),(0,-.34)] if i not in (4,) else [(-.42,-.5),(.44,-.48),(0,-.72),(0,-.12)])]
        L=[(dx*.86,dy*.80+(10 if i==1 else 30 if i in (7,11) else 0)) for dx,dy in L]
        for dx,dy in L: stem(im,(x+dx*.25,y-20),(x+dx,rim+dy),7)
        shadow(im,x,y-4,pot.width*.5,9); fr=L if not up else L
        if i in (1,7,8,11):
            for dx,dy in L: head(im,i,x+dx,rim+dy,kk,dx/k*26)
            put(im,pot,x,y)
        else:
            for dx,dy in L[:3]: head(im,i,x+dx,rim+dy,kk,r.uniform(-20,20))
            put(im,pot,x,y); [head(im,i,x+dx,rim+dy,kk,r.uniform(-20,20)) for dx,dy in L[3:]]
    for i in range(12): (x,y),k=P[f'b{i}']; pill(d,x,y+k*.17,NM[i],F(28),px=18,py=7)
    (x,y),k=P['paper']
    for j,(i,dx,dy) in enumerate(((11,-190,-10),(8,-60,-18),(5,40,-44),(0,130,-16),(2,214,-50),(10,-130,26),(3,10,34),(9,190,40))): pass
    Lp=[(11,-250,-24,-64),(7,-236,20,-78),(0,-178,-22,-70),(2,-196,40,-90),(10,-96,8,-80),(5,-30,-26,-74)]
    for i,dx,dy,rot in Lp: stem(im,(x+300,y+14+dy*.25),(x+dx,y+dy),7,0)
    for i,dx,dy,rot in Lp: head(im,i,x+dx,y+dy,k*(SZ[i]*1.12),rot if H[i][2] else 0)
    d.ellipse((x+196,y-8,x+236,y+34),fill=(255,159,178,255),outline=(196,104,124,255),width=4)
    pill(d,630,2560,'去插花',F(50),bg=(255,143,166,255),fg=(255,255,255),px=150,py=34); d.text((630,2436),'选了 6 枝',font=F(36,'Medium'),fill=(150,116,106),anchor='mm'); ui(im,'花店'); return im
def desk():
    a=op('fl/desk.png'); bg=Image.new('RGBA',a.size,(200,233,247,255)); b=op('bgA.png'); b=b.crop((0,250,760,1010)); b=b.resize((1260,1260),3); bg.alpha_composite(b,(0,420)); v=Image.new('RGBA',a.size,(255,255,255,46)); bg.alpha_composite(v); bg.alpha_composite(a); im=bg; P=json.load(open('fl/desk.json')); (x,y),k=P['vase']; d=ImageDraw.Draw(im)
    (xl,yl),kl=P['vl']
    for i,(j,dx,s_) in enumerate(((5,-20,.95),(7,150,.8))): q=POT[j]; s=kl/PU*s_; q=q.resize((round(q.width*s),round(q.height*s)),3); shadow(im,xl+dx,yl-2,q.width*.45,10); put(im,q,xl+dx,yl)
    q=POT[4]; s=k/PU*1.5; q=q.resize((round(q.width*s),round(q.height*s)),3); shadow(im,x+20,y-6,q.width*.5,18,80); rim=(x,y-q.height*.95)
    L=[(a_,b_*.95,c_*.97,d_,e_) for a_,b_,c_,d_,e_ in [(11,-330,-470,1.25,-32),(11,310,-520,1.2,26),(8,-120,-560,1.2,-8),(7,190,-620,1.15,14),(7,-235,-650,1.15,-16),(1,20,-700,.95,0),(4,-210,-330,.88,0),(10,175,-400,.98,0),(2,-40,-505,.72,8),(9,330,-300,.72,0),(2,-350,-215,.66,0),(5,45,-215,.86,0),(0,-120,-120,.88,0),(6,255,-155,.78,10)]]
    rr={}
    for n,(i,dx,dy,s,ro) in enumerate(L): rr[n]=stem(im,(rim[0]+max(-60,min(60,dx*.2)),rim[1]+90),(rim[0]+dx,rim[1]+dy),11)
    for n,(i,dx,dy,s,ro) in enumerate(L[:6]): head(im,i,rim[0]+dx,rim[1]+dy,k*s,ro)
    put(im,q,x,y)
    for n,(i,dx,dy,s,ro) in enumerate(L[6:]): head(im,i,rim[0]+dx,rim[1]+dy,k*s,ro)
    d=ImageDraw.Draw(im); y0=2378; d.rounded_rectangle((60,y0,1200,y0+190),48,fill=(255,252,247,242),outline=(244,212,200,255),width=3)
    for n,i in enumerate((3,0,5,8,1,9)): cx=160+n*188; c,_,up=H[i]; s=130/max(c.size); c=c.resize((round(c.width*s),round(c.height*s)),3); im.alpha_composite(c,(round(cx-c.width/2),round(y0+95-c.height/2)))
    pill(d,350,2664,'帮我插',F(46),bg=(255,250,242,255),fg=(220,104,132),px=130,py=32,ol=(255,170,188,255)); pill(d,910,2664,'插好了',F(46),bg=(255,143,166,255),fg=(255,255,255),px=130,py=32); ui(im,'插花'); return im
A,B=shop(),desk(); o=Image.new('RGB',(1260*2+120,2880),(240,238,234)); o.paste(A,(40,40),A); o.paste(B,(1340,40),B); o.save('/home/claude/花店小样.png')
