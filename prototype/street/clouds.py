import sys; sys.argv=['x']; s=open('town.py').read(); exec(s[:s.index('# ---- 材料 ----')])
m=mat('#ffffff',.9,0,.0,.0,.0,sss=.3); R=random.Random(11)
def puff(x,z,k,n=11):
    for i in range(n):
        t=(i/(n-1)-.5)*2; r=k*(.34+.42*(1-t*t))*R.uniform(.8,1.1); ball(x+t*k*1.35,R.uniform(-.2,.2)*k,z+r*.62*R.uniform(.7,1.1),r,m,(1.05,.8,.82))
for x,z,k in ((-5.1,1.3,1.15),(-1.2,-.9,.7),(1.9,1.7,.8),(4.9,-.3,1.05)): puff(x,z,k)
light('SUN',(0,0,0),2.2,'#fff6e4',.2,(math.radians(40),0,math.radians(-35)))
setup(1400,600,48,(0,-1,0),(0,0,.5),14,('#dcebff',1.15),'#ffffff','/home/claude/bl/ly/clouds.png')
v=bpy.context.scene.view_settings; v.view_transform='Standard'; v.look='None'; v.exposure=0; render()
