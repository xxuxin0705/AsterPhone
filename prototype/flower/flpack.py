# 花店正式素材：python flpack.py （一张图里从上到下叠几层，手机里拆开染色）
v=open('s1.py').read(); exec(v[:v.index("\nA=buckets(")]); import os, glob
O='/home/claude/asterphone/phone/assets/flower/'; [os.remove(p) for p in glob.glob(O+'*')]
def save(im,n,q=86): im.save(O+n+'.webp',quality=q,alpha_quality=90,method=6)
def stack(L): w,h=L[0].size; o=Image.new('RGBA',(w,h*len(L))); [o.paste(x,(0,k*h)) for k,x in enumerate(L)]; return o
def rs(im,s): return im.resize((max(1,round(im.width*s)),max(1,round(im.height*s))),1 if s<1 else 3)
ADJ={2:.78,13:.68,23:.9,14:1.1,15:1.05}; SAY={0:'热烈地爱你',1:'爱的告白',2:'藏在心里的喜欢',3:'眼里只有你',4:'团团圆圆',5:'温柔的感谢',6:'百年好合',7:'等一场爱情',8:'甘愿做配角',9:'珍惜眼前人',10:'舍不得你走',11:'好运和祝福',12:'你很有魅力',13:'心思很美',14:'不怕冷',15:'一起看春天',16:'安安静静陪着',17:'想自由地飞',18:'甜甜的小心愿',19:'幸福飞来了',21:'君子一样',22:'幸福回来了',23:'好多好多喜欢'}
F_={}
for i in SAY:
    c,m,(ax,h)=H[i]; a=np.asarray(c).astype(float)/255; L=a[...,:3]@np.array([.3,.59,.11]); m=Image.new('L',c.size,255) if i in LEAFY else m; on=(np.asarray(m)>127)&(a[...,3]>.9); ref=float(np.percentile(L[on],80)); s=K*SC[i]*ADJ.get(i,1)*.94; c=rs(c,s); m=rs(m,s); w=Image.new('RGBA',c.size,(255,255,255,0)); w.putalpha(m); save(stack([c,w]),f'f{i}'); F_[i]=[NM[i],SAY[i],c.width,c.height,round(ref,3),round(ax*s) if i in UP else 0]
lay=lambda T,A: Image.fromarray((np.dstack([T,T,T,A]).clip(0,1)*255).round().astype('uint8'))
V_=[]
for i,(T,A,cx,hw,T2,M,mo) in enumerate(VS):
    save(stack([lay(T,A),lay(T2,M*(1-mo)),lay(T2*.8,M*mo)]),f'v{i}',90); ny,nw=neck(i); h=len(hw); by=h*BOT[i]; V_.append([VN[i],T.shape[1],h,round(cx),round(max(ny,h*.05)),round(max(8,nw-11)),round(by),round(max(6,hw[int(by)]-26)),round(neck(i)[0]),round(nw)])
# 丝带：绕瓶颈的那一圈单独一张，按瓶颈粗细拉宽
for k in (1,2):
    R_,m,(rx,ry)=ribbon(-4,k); b=R_.getbbox(); save(R_.crop(b),f'r{k}',90); print('ribbon',k,[b[2]-b[0],b[3]-b[1],round(rx-b[0]),round(ry-b[1])])
full,_,(rx,ry)=ribbon(100,1); only,_,_=ribbon(-4,1); a=np.asarray(full).astype(int); W_=slice(int(rx-104),int(rx+104)); y0=int(ry-8-18); bd=Image.new('RGBA',(208*3,60*3)); d=ImageDraw.Draw(bd)
bz=lambda *p:[tuple(sum(c*q[i] for c,q in zip(((1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3),p)) for i in (0,1)) for t in [k/26 for k in range(27)]]; w=100; P=[((104+x)*3,(20+y)*3) for x,y in bz((-w,-13),(-w*.5,2),(w*.5,2),(w,-13))+bz((w,13),(w*.5,30),(-w*.5,30),(-w,13))]; d.polygon(P,fill=(250,245,248,255)); d.line(P+P[:2],fill=(196,178,186,255),width=7,joint='curve'); save(bd.resize((208,60),1),'band',90)
# 货架：三页各一张，叠在空架子上
SB=SHOP; E0=Image.new('RGBA',SHOP.size); ui=lambda *a:None; tabs=lambda *a,**k:None; pill=lambda *a,**k:None
import builtins; _Dtext=ImageDraw.ImageDraw.text; ImageDraw.ImageDraw.text=lambda *a,**k:None
SHOP=E0; Y0,Y1=600,1900
pg=[shelf_v(),buckets([0,6,2,1,4,5,3,7,8,9,10,11],1,[],''),buckets([14,15,18,19,16,17,22,23,12,13,21],2,[],'')]
for k,p in enumerate(pg): save(p.crop((0,Y0,1260,Y1)),f'shelf{k}',88)
json.dump({'F':F_,'V':V_},open('fl/pack.json','w'),ensure_ascii=False); print(json.dumps(F_,ensure_ascii=False)); print(json.dumps(V_,ensure_ascii=False))
# 屋子：白天夜里
ImageDraw.ImageDraw.text=_Dtext
def warm(im,glow,base=(.62,.53,.63)):   # 夜里：屋里点着暖灯，离灯远的地方暗
    a=np.asarray(im.convert('RGB')).astype(float)/255; h,w=a.shape[:2]; y,x=np.mgrid[0:h,0:w]; g=sum(s*np.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2)) for cx,cy,rx,ry,s in glow); g=np.clip(g,0,1)[...,None]; m=np.array(base)+(np.array([1.02,.90,.74])-np.array(base))*g; return Image.fromarray((np.clip(a*m,0,1)*255).astype('uint8'))
S=SB; save(S.convert('RGB'),'shop'); save(warm(S,[(630,1100,620,1050,1.0),(630,2150,560,330,.5)]),'shop-n')
a=op('fl/desk.png'); BG=op('bgA.png').crop((0,250,760,1010)).resize((1260,1260),3)
def room(n):
    bg=Image.new('RGBA',a.size,(200,233,247,255)); b=BG.copy()
    if n:
        q=np.asarray(b).astype(float).copy(); r,g,bl=q[...,0],q[...,1],q[...,2]; green=(g>bl*1.03); y=np.linspace(0,1,q.shape[0])[:,None]
        sky=np.stack([20+40*y+0*r,24+40*y+0*r,74+70*y+0*r],-1); lum=q[...,:3].mean(-1); cloud=((~green)&(lum>225)); q[...,:3]=np.where(green[...,None],q[...,:3]*np.array([.25,.43,.60]),sky); q[...,:3]=np.where(cloud[...,None],q[...,:3]*.45+np.array([88,80,150])*.55,q[...,:3]); b=Image.fromarray(q.clip(0,255).astype('uint8')); b=Image.blend(b,b.filter(ImageFilter.GaussianBlur(1.2)),.6)
        d=ImageDraw.Draw(b); rr=random.Random(5)
        for _ in range(46): X,Y,R_=rr.uniform(190,1070),rr.uniform(60,420),rr.choice([1.5,2,2.6]); b.getpixel((int(X),int(Y)))[1]<75 and d.ellipse((X-R_,Y-R_,X+R_,Y+R_),fill=(255,244,212,255))
        M=Image.new('L',b.size,0); dm=ImageDraw.Draw(M); dm.ellipse((790,130,890,230),fill=255); dm.ellipse((760,112,862,214),fill=0); G_=Image.new('L',b.size,0); ImageDraw.Draw(G_).ellipse((740,80,940,280),fill=70); b.paste((255,240,204),(0,0),G_.filter(ImageFilter.GaussianBlur(34))); b.paste((255,240,204),(0,0),M)
    bg.alpha_composite(b,(0,420)); 
    if not n: bg.alpha_composite(Image.new('RGBA',a.size,(255,255,255,46)))
    f=a
    if n: f=warm(a,[(630,1750,760,900,1.0)]).convert('RGBA'); f.putalpha(a.getchannel('A'))
    bg.alpha_composite(f); return bg.convert('RGB')
save(room(0),'desk'); save(room(1),'desk-n')
