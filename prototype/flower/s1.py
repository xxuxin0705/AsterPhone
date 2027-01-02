exec(open('flsample.py').read())
Z=(1016,1453.4,1880.5); X4=(240,500,760,1020)
C=['#f7b9cb','#bfe0f2','#b9d98a',('#c9f0d8','#8fd3b4'),('#ffd9e4','#f29cb6'),('#f6b6c8','#c9a8ec'),'#d8ccf6',('#a9d4f6','#7fb0ea'),('#ffc4d4','#f2849f'),('#dff3ea','#f9cfd9'),'#d3ecf0']
def put_v(im,i,x,y,s0=.82,mw=250,mh=330):
    V=vase(i,C[i])[1]; s=min(s0,mw/V.width,mh/V.height); V=V.resize((round(V.width*s),round(V.height*s)),1); shadow(im,x,y-4,V.width*.42,8); im.alpha_composite(V,(round(x-VS[i][2]*s),round(y-V.height)))
def shelf_v():
    im=SHOP.copy(); P=[(0,0),(1,0),(9,0),(3,0),(4,1),(5,1),(2,1),(7,1),(6,2),(8,2),(10,2)]; X3=(285,630,975)
    for n,(i,r) in enumerate(P): x=X4[n%4] if r<2 else X3[n-8]; put_v(im,i,x,Z[r]); pill(ImageDraw.Draw(im),x,Z[r]+25,VN[i],F(26),px=14,py=6)
    d=ImageDraw.Draw(im); tabs(d,258,['花瓶','鲜花','枝叶'],0); put_v(im,10,620,2250,.5); d=ImageDraw.Draw(im); d.text((630,2436),VN[10],font=F(36,'Medium'),fill=(150,116,106),anchor='mm'); pill(d,630,2560,'去选花',F(50),bg=(255,143,166,255),fg=(255,255,255),px=150,py=34); ui(im,'花店'); return im
def buckets(ids,on,Lp,txt):
    im=SHOP.copy(); lab=[]; r=random.Random(7)
    FAN={7:5,8:3,11:5,14:3,15:3,18:3,19:3,16:5,17:5,22:3,21:3,23:2}
    for n,i in enumerate(ids):
        row=n//4; x=X4[n%4] if len(ids)-row*4>=4 else (285,630,975)[n%4]; y=Z[row]; k=146; lab.append((x,y,i))
        def fn(mx,my,rx,ry,front):
            if i in FAN:
                N=FAN[i]; kk=min(.60,222/(H[i][0].height*K*SC[i])); us=[(j/(N-1)*2-1) if N>1 else 0 for j in range(N)]; od=sorted(range(N),key=lambda j:-abs(us[j]))
                for a_ in ((-58,-36,36,58) if i!=21 else ()): leaf2(im,mx+a_*.55,my+1,a_*.9,r.uniform(52,66),11,r.choice(GL))
                for j in od: u=us[j]; head(im,i,mx+u*rx*.52,my+ry*(.55-abs(u)*.35),kk*(1-.10*abs(u)),u*{8:20,19:13,15:16,14:16,18:20,16:25,23:13}.get(i,19))
                for a_ in (((-76,-20,24,78)) if i!=21 else ()): leaf2(im,mx+a_*.62,my+ry*.62,a_*.95,r.uniform(40,52),10,r.choice(GL))
                front(); [leaf2(im,mx+s_*rx*.5,my+ry*.5,s_*104,46,10,GL[s_>0]) for s_ in (-1,1)] if i not in (21,16) else None
            elif i==1:
                for dx in (-84,84,-42,42,0): up=-(90-abs(dx))*.5-22; stem(im,(mx+dx*.5,my+ry*.5),(mx+dx,my+up),7); head(im,1,mx+dx,my+up,.60,dx*.24)
                [leaf2(im,mx+a_*.6,my+ry*.5,a_*.7,r.uniform(56,72),10,r.choice(GL)) for a_ in (-62,-18,20,64)]; front()
            else:
                z=.5 if i not in (2,13) else .6; L=[(-.40,-.55),(.40,-.57),(0,-.86),(-.52,-.10),(.52,-.10),(0,-.30)]
                for dx,dy in L: stem(im,(mx+dx*60,my+ry*.5),(mx+dx*k*.86,my+dy*k*.8),7)
                [leaf2(im,mx+a_*.9,my+ry*.3,a_,62,13,r.choice(GL)) for a_ in (-70,70)]; [head(im,i,mx+dx*k*.86,my+dy*k*.8,z) for dx,dy in L[:3]]; front(); [head(im,i,mx+dx*k*.86,my+dy*k*.8,z) for dx,dy in L[3:]]
        potted(im,POT[[0,1,2,3,1,3,0,2,2,0,3,1][n]],x,y,fn)
    d=ImageDraw.Draw(im); [pill(d,x,y+25,NM[i],F(26),px=14,py=6) for x,y,i in lab]; x,y=614,2210
    for i,dx,dy,ro in Lp: stem(im,(x+300,y+14+dy*.25),(x+dx,y+dy),7,0)
    for i,dx,dy,ro in Lp: head(im,i,x+dx,y+dy,.5 if i in UP else .62,ro)
    d=ImageDraw.Draw(im); d.ellipse((x+280,y-4,x+320,y+36),fill=(255,159,178,255),outline=(196,104,124,255),width=4); tabs(d,258,['花瓶','鲜花','枝叶'],on); d.text((630,2436),txt,font=F(36,'Medium'),fill=(150,116,106),anchor='mm'); pill(d,630,2560,'去插花',F(50),bg=(255,143,166,255),fg=(255,255,255),px=150,py=34); ui(im,'花店'); return im
def panel(im,on,names=('花','花瓶','丝带')):
    d=ImageDraw.Draw(im); d.rounded_rectangle((44,2270,1216,2600),54,fill=(255,252,247,246),outline=(244,212,200,255),width=3)
    for k,n in enumerate(names): x=230+k*400; d.text((x,2318),n,font=F(38),fill=(232,104,136) if k==on else (150,124,116),anchor='mm'); k==on and d.rounded_rectangle((x-30,2348,x+30,2355),4,fill=(255,143,166))
    pill(d,350,2692,'帮我插',F(46),bg=(255,250,242,255),fg=(220,104,132),px=130,py=30,ol=(255,170,188,255)); pill(d,910,2692,'插好了',F(46),bg=(255,143,166,255),fg=(255,255,255),px=130,py=30); return d
GR=[('#ffe3ea','#f0799b'),('#fff3d6','#f7a07a'),('#fff0f6','#b79af0'),('#e9fbe8','#8fd0a8'),('#eaf6ff','#86b4f0'),('#ffd3de','#bfa6f5'),('#fff1b8','#f58fa8')]
def seg(d,x,y,on): d.rounded_rectangle((x-130,y-34,x+130,y+34),34,fill=(247,232,226)); d.rounded_rectangle((x-126+on*126,y-30,x+on*126,y+30),30,fill=(255,255,255)); [d.text((x-63+k*126,y-1),n,font=F(32),fill=(232,104,136) if k==on else (150,124,116),anchor='mm') for k,n in enumerate(('纯色','渐变'))]
def desk(o,rb):
    im=DESK.copy(); lp=GR[0]; L=[(14,190,-300,1.15,16,None),(18,-150,-230,.95,-26,None),(6,-235,-190,1.02,-16,lp),(6,225,-215,1.0,16,lp),(6,-15,-400,1.05,0,lp),(6,-140,-40,.95,20,lp),(6,130,-90,1.0,-14,lp),(2,-310,-75,.72,0,None),(2,290,-70,.72,0,None),(2,90,-310,.72,0,None),(6,-20,-205,1.05,30,lp)]
    arrange(im,630,2130,7,('#a9d4f6','#7fb0ea'),L,rb,('#fff2f5','#f7a9c0'),o=o); d=ImageDraw.Draw(im); d.rounded_rectangle((44,2208,1216,2600),54,fill=(255,252,247,246),outline=(244,212,200,255),width=3)
    for k,n in enumerate(('花','花瓶','丝带')): x=230+k*400; d.text((x,2256),n,font=F(38),fill=(232,104,136) if k==1 else (150,124,116),anchor='mm'); k==1 and d.rounded_rectangle((x-30,2286,x+30,2293),4,fill=(255,143,166))
    for k,i in enumerate((7,10,3,4,5,0,1)):
        x=130+k*150; d.rounded_rectangle((x-62,2314,x+62,2436),26,fill=(255,241,240) if k==0 else (255,255,255),outline=(255,143,166) if k==0 else (238,220,214),width=5 if k==0 else 3); V=vase(i,('#a9d4f6','#7fb0ea'),o)[1]; s=min(96/V.width,104/V.height); V=V.resize((round(V.width*s),round(V.height*s)),1); im.alpha_composite(V,(round(x-V.width/2),round(2375-V.height/2)))
    seg(d,210,2486,1); dots(d,410,2486,[('#a9d4f6','#7fb0ea')]+GR[:6],0,28,92); wheel(im,1090,2486,28)
    d.text((88,2558),'透明',font=F(32,'Medium'),fill=(150,124,116),anchor='lm'); d.text((1172,2558),'不透明',font=F(32,'Medium'),fill=(150,124,116),anchor='rm'); x0,x1=184,1040; X=x0+(x1-x0)*o; d.rounded_rectangle((x0,2553,x1,2563),5,fill=(243,224,218)); d.rounded_rectangle((x0,2553,X,2563),5,fill=(255,143,166)); d.ellipse((X-21,2537,X+21,2579),fill=(255,255,255),outline=(255,143,166),width=6)
    pill(d,350,2692,'帮我插',F(46),bg=(255,250,242,255),fg=(220,104,132),px=130,py=30,ol=(255,170,188,255)); pill(d,910,2692,'插好了',F(46),bg=(255,143,166,255),fg=(255,255,255),px=130,py=30); ui(im,'插花'); return im
def o(n,*a):
    q=Image.new('RGB',(40+1300*len(a),2880),(240,238,234)); [q.paste(x.convert('RGB'),(40+1300*k,40)) for k,x in enumerate(a)]; q.save(n)
A=buckets([0,6,2,1,4,5,3,7,8,9,10,11],1,[(7,-200,0,-80),(1,-190,-34,-76),(0,-150,10,0),(6,-60,-30,0),(2,-40,34,0),(4,50,-6,0)],'选了 6 枝 · 百合：百年好合')
B=buckets([14,15,18,19,16,17,22,23,12,13,21],2,[(14,-200,-10,-78),(17,-180,30,-82),(12,-150,-36,0),(23,-60,26,-70),(12,40,8,0),(22,80,-20,-66)],'选了 6 枝 · 梅花：不怕冷')
o('/home/claude/花店小样-选花.png',A,B); o('/home/claude/花店小样-插花.png',desk(.02,0),desk(.5,0),desk(1,1))
