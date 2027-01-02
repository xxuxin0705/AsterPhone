import sys; Qk='--q' in sys.argv; sys.argv=['x']; s=open('summer.py').read(); s=s[:s.index("if '--crop'")]
def r(a,b):
    global s; assert a in s,a; s=s.replace(a,b,1)
r("YG = ['#ffe02e', '#ffec62', '#ffd012', '#f5b50c']","YG = ['#fff07a', '#fff8a8', '#ffe85c', '#f8d656']")
i=s.index("tree(-4.6, 9.0"); j=s.index("for x in (-3.5, 4, 12, -12)")
s=s[:i]+'''for x, y, k, t, h in [(-4.6, 9.0, 1.5, P_, 3.6), (-2.6, 7.5, 1.9, G_, 3.0), (-5.3, 9.5, 2.3, G_, 3.4), (-3.6, 10.5, 2.0, P_, 4.6), (-.9, 6.5, 1.5, P_, 2.6), (-13.9, 2.5, 1.7, P_, 3.2), (-14.2, 7, 2.4, G_, 5), (14.9, 3, 1.8, P_, 3.0), (15.2, 8, 2.5, G_, 4.5), (-10.5, 9, 2.4, G_, 6.5), (-7.5, 10, 2.3, Y_, 6.6), (.8, 9, 2.3, G_, 5.6), (3.2, 8, 2.1, Y_, 6.2), (5.7, 9, 2.3, P_, 6.4), (8.5, 10, 2.4, G_, 7.4), (11.5, 9.5, 2.3, G_, 7.4)]: tree(x, y, k, t, h)
'''+s[j:]
exec(s)
# 马路这一边：路沿、人行道、花丛
box(0, -9.3, -.2, 60, .3, .2, LW, .03); box(0, -10.1, -.2, 60, 1.4, .16, mat('#d9cde0', .8), 0); box(0, -9.75, -.05, 60, .26, .03, mat('#ffd75e', .6), 0); box(0, -24, -.3, 60, 26.2, .24, mat('#8fd96a', .9, 0, 0, 0, .08, 3), 0)
R.seed(8)
for i in range(44): x = -15+i*.7; bush(x+R.uniform(-.1, .1), -11.5+R.uniform(-.12, .12), .28, R.uniform(1.15, 1.45), R.uniform(-.2, .2))
for cx, kd, cs in [(-13, 'daisy', ['#ffffff', '#fff3b0']), (-10.6, 'rose', ['#ff8fbf', '#ffc4dc']), (-8.2, 'tulip', ['#ffd94d', '#fff0a0']), (-6, 'daisy', ['#c9b4ff', '#ffffff']), (-3.2, 'rose', ['#ff8fbf', '#ffffff']), (-.6, 'tulip', ['#ff7f9f', '#ffc4dc']), (2, 'daisy', ['#ffffff', '#fff3b0']), (4.6, 'rose', ['#ffb27a', '#ffd9a8']), (7, 'tulip', ['#c9a4ff', '#e6d4ff']), (9.4, 'daisy', ['#ffffff', '#ffc4dc']), (11.8, 'rose', ['#ff8fbf', '#ffc4dc']), (14, 'tulip', ['#ffd94d', '#fff0a0'])]:
    for q in range(20):
        x, y, h_ = cx+R.gauss(0, .75), -12.5-R.random()*1.3, R.uniform(.25, .6); tube([(x, y, -.1), (x+.03, y, h_)], .022, GR2); obj(F[kd], (x+.03, y, h_), (R.uniform(.3, .8), R.uniform(-.3, .3), R.random()*6), R.uniform(1.1, 1.7), rgb(R.choice(cs)))
        if q % 2: obj(F['leaf2'], (x+.06, y-.03, h_*.45), (R.uniform(.4, 1.2), R.uniform(-.8, .8), R.random()*6), 1.4)
for i in range(110): obj(F['daisy' if i % 3 else 'blossom'], (R.uniform(-13, 13), R.uniform(-18.5, -14.3), .0), (R.uniform(.1, .5), R.uniform(-.2, .2), R.random()*6), R.uniform(.7, 1.1), rgb(R.choice(['#ffffff', '#fff3b0', '#ffc4dc'])))
W,UP,DN=3680,480,760; H=1560+UP+DN; rr=sc.render; rr.resolution_x,rr.resolution_y=W,H; rr.resolution_percentage=25 if Qk else 60; c.data.sensor_fit='HORIZONTAL'; c.data.shift_y=(UP-DN)/2/W; sc.cycles.samples=12 if Qk else 32; rr.filepath='/home/claude/bl/tr_q.png' if Qk else '/home/claude/bl/tr.png'; render()
