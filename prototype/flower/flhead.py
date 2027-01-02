# 只切花：python flhead.py （两倍大的底图 fl/heads_p*、fl/heads2_p*），顺便量每种花自带的杆
v=open('flpack.py').read(); i=v.index("ADJ="); j=v.index("F_={}"); k=open('flsample.py').read(); a=k.index("SC=["); b=k.index("def head(")
import numpy as np, math, json, OpenEXR
from PIL import Image, ImageFilter
t=open('flkit.py').read(); exec(t[:t.index("def cells(")]); exec("K=148.7/320; "+k[a:b]); exec(v[i:j])
O='/home/claude/asterphone/phone/assets/flower/'; Q=1.5; UPR=(7,8,11,14,15,16,17,18,19,21,22,23); F={}; RO={}
def part(n): return op(f'fl/{n}.png'),alb(n).astype('f')
last=None
for i in sorted(SAY):
    if i<12: n,cx,cy,w,h=f'heads_p{i//4}',i%4,0,1024,1024
    else: q=i-12; r=q//6; c=q%6; n,cx,cy,w,h=f'heads2_p{r*2+c//3}',c%3,0,1024,1600
    if last!=n: im,al=part(n); d=np.min([np.abs(al/.97-f).max(-1) for f in FIX],0); M=Image.fromarray(((d>.032)*255).astype('uint8')).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(1.5)); last=n
    bx=(cx*w,0,cx*w+w,h); c=im.crop(bx); bb=c.getbbox(); m=M.crop(bx).crop(bb); c=c.crop(bb)
    A=np.asarray(c).astype(float)/255; L=A[...,:3]@np.array([.3,.59,.11]); m=Image.new('L',c.size,255) if i in LEAFY else m; on=(np.asarray(m)>127)&(A[...,3]>.9); ref=float(np.percentile(L[on],80))
    s=K*SC[i]*ADJ.get(i,1)*.94*Q; z=(round(c.width*s),round(c.height*s)); c=c.resize(z,1); m=m.resize(z,1); w_=Image.new('RGBA',z,(255,255,255,0)); w_.putalpha(m); o=Image.new('RGBA',(z[0],z[1]*2)); o.paste(c,(0,0)); o.paste(w_,(0,z[1])); o.save(f'{O}f{i}.webp',quality=86,alpha_quality=90,method=6)
    F[i]=[NM[i],SAY[i],z[0],z[1],round(ref,3),0]
    if i in UPR or i==1:
        a=np.asarray(c).astype(float); H=z[1]; row=lambda y:(lambda x:((x[0]+x[-1])/2,x[-1]-x[0]+1,x))(np.nonzero(a[int(y),:,3]>128)[0]); x0,w0,_=row(H-8); F[i][5]=round(x0)
        if i!=1:
            x1,_,_=row(H-8-round(30*Q)) if i not in (21,22,11) else (x0,0,0); ang=math.degrees(math.atan2(x1-x0,30*Q)); bare=0
            for y in range(H-8,0,-3):
                if row(y)[1]>w0*1.8: break
                bare=H-y
            xs=row(H-20)[2]; cc=int((xs[0]+xs[-1])/2); fill=np.median(a[H-60:H-10,cc-2:cc+3,:3].reshape(-1,3),0); edge=np.median(a[H-60:H-10,xs[0]+1:xs[0]+4,:3].reshape(-1,3),0) if i not in (21,22) else fill*.84
            hx_=lambda c:'#%02x%02x%02x'%tuple(int(v) for v in c); RO[i]=[round(w0/Q,1),hx_(fill),hx_(edge),round(ang,1),round(bare/Q)]
print('\n'.join(f"  {k}: {json.dumps(x,ensure_ascii=False)}," for k,x in F.items())); print(json.dumps(RO))
json.dump([F,RO],open('fl/head.json','w'),ensure_ascii=False)
