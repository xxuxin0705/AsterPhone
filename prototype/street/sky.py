import sys,random
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance as E
m=Image.open(sys.argv[1]).convert('RGBA'); w,h=m.size; a,b=(112,204,246),(222,245,250); g=Image.new('RGB',(1,h)); [g.putpixel((0,y),tuple(int(p+(q-p)*min(1,y/h*1.6)) for p,q in zip(a,b))) for y in range(h)]; g=g.resize((w,h)); R=random.Random(4); c=Image.new('L',(w,h),0); d=ImageDraw.Draw(c)
for cx,cy,k in ((.06,.1,1),(.30,.16,1.2),(.52,.07,.9),(.74,.05,.8),(.95,.12,1.1)):
    for i in range(12): r=h*.05*k*R.uniform(.6,1.2); x=cx*w+R.uniform(-1,1)*h*.16*k; y=cy*h+R.uniform(-.3,.2)*h*.05*k; d.ellipse((x-r,y-r*.8,x+r,y+r*.8),fill=235)
g.paste((255,255,255),(0,0),c.filter(ImageFilter.GaussianBlur(h*.006))); g.paste(m,(0,0),m); E.Color(g).enhance(1.08).save(sys.argv[2])
