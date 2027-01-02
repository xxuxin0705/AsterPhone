// 日记的开屏：窗边书桌。真的搭一个 3D 场景：明亮的水彩配色，木纹、织线、铜、玻璃各有各的质感。
// 影子和「东西贴着桌面的暗影」只在有东西动的时候才重算（touch），平时每帧只画一遍场景。
import * as THREE from '../../lib/three.min.js';
import { GTAOPass } from '../../lib/three-gtao.min.js';

class PM extends THREE.MeshPhysicalMaterial { constructor(o){ super({roughness: .85, ...o}); } }

const rest = () => new Promise(r => setTimeout(r));
const pic = async n => createImageBitmap(await (await fetch(new URL('../../assets/diary/' + n, import.meta.url))).blob(), {premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
/** 平时在 desk-worker.js 里跑，碰不到页面，要什么都靠传：look 见 setBook；night 是不是夜里；win = { w, h, dpr, still }；tell(什么事) 往回说。
    一段一段地搭，中间喘口气（在页面里搭时才不会卡住）。搭好时是停着的，要 play 才动 */
export async function mountDesk(canvas, look, night, win, tell) {
  const [ripple, photoSea] = await Promise.all([pic('water.webp'), pic('sea-photo.webp')]);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
  let seed = 7; const R = (a = 1, b) => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const r = ((t ^ t >>> 14) >>> 0) / 4294967296; return b === undefined ? r * a : a + r * (b - a); };
  const pick = a => a[R(a.length) | 0];
  // 细节用自己的随机数，画完还原：以后加减细节，别的东西不会跟着换位置
  const own = (n, f) => { const k = seed; seed = n; const v = f(); seed = k; return v; };
  const still = win.still;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'});
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#dfe9f4');
  const uT = {value: 0};
  // 只给会反光的东西用的一圈亮光：不当环境光，整体亮度不会变
  let pm = new THREE.PMREMGenerator(renderer); const glossy = [], es = new THREE.Scene(); es.background = new THREE.Color('#8fa9c4'); for (const [w, h, p, c, k] of [[9, 12, [0, 6, -10], '#ffffff', 5], [30, 30, [0, 14, 0], '#eef4ff', 1.3], [30, 30, [0, -9, 0], '#8fb4c8', .9], [6, 9, [10, 4, 7], '#fff3df', 2.2]]){ const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide})); m.position.set(...p); m.lookAt(0, 0, 0); es.add(m); }
  let ENV = pm.fromScene(es, .02).texture;
  canvas.addEventListener('webglcontextrestored', () => { pm = new THREE.PMREMGenerator(renderer); ENV = pm.fromScene(es, .02).texture; glossy.forEach(m => { m.envMap = ENV; }); });   // 3D 被手机收走再还回来，这份反光要重做，不然铜会发黑
  // 反光那份环境贴图只要镜面的，不要它再照亮一遍
  const shiny = m => { const f = m.onBeforeCompile; m.envMap = ENV; glossy.push(m); m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n iblIrradiance = vec3(0.);'); }; const key = m.customProgramCacheKey; m.customProgramCacheKey = () => key() + 'shiny'; return m; };

  /* ── 点一下会动 ── */
  // things：能点的东西（几个球罩着它，点得不准也算）；springs：拨一下来回晃到停；acts：放一遍的动作
  // 白天 / 夜里：dark 是该变成哪个，nk 是正变到哪（0 白天，1 夜里）
  let dark = night, nk = night ? 1 : 0;
  const things = [], springs = [], acts = new Set(), shadow = () => { renderer.shadowMap.needsUpdate = true; };
  const thing = (balls, fn, name = 'thing') => things.push({ balls, fn, name });
  const spring = (k, c, set) => { const o = { a: 0, v: 0, step: dt => { if (!o.a && !o.v) return; for (let i = 0; i < 4; i++){ o.v -= (o.a * k + o.v * c) * dt / 4; o.a += o.v * dt / 4; } if (Math.abs(o.a) < .003 && Math.abs(o.v) < .03){ o.a = o.v = 0; touch(); } set(o.a); } }; springs.push(o); return v => { const w = o.v + (o.a > 0 ? v : -v); o.v = Math.max(-v * 1.3, Math.min(v * 1.3, w)); }; };
  const act = (len, f) => { const o = { t: 0, on: false, step: dt => { o.t = Math.min(len, o.t + dt); f(o.t / len); if (o.t === len){ o.on = false; acts.delete(o); } } }; return () => { if (o.on) return false; o.t = 0; o.on = true; acts.add(o); return true; }; };

  /* ── 颜料：每种颜色里都有深浅不匀的水痕 ── */
  const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  const wash = (m, k = 1, sway = '') => { m.onBeforeCompile = s => {
    s.uniforms.uT = uT; const bump = (m.userData.bump ?? .35).toFixed(2);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vec4 q = vec4(transformed,1.);\n#ifdef USE_INSTANCING\n q = instanceMatrix*q;\n#endif\n vWP=(modelMatrix*q).xyz; ${sway}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float w=(n3(vWP*.55)*.35+n3(vWP*1.7+9.)*.3+n3(vWP*7.)*.2+n3(vWP*23.)*.15-.5)*${k.toFixed(2)}; diffuseColor.rgb *= 1.+w*.34; diffuseColor.rgb += vec3(-.02,.0,.03)*w; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 p=vWP*24.; float a=n3(p); vec3 g=vec3(n3(p+vec3(.6,0,0))-a,n3(p+vec3(0,.6,0))-a,n3(p+vec3(0,0,.6))-a); p=vWP*7.; a=n3(p); g+=.6*vec3(n3(p+vec3(.6,0,0))-a,n3(p+vec3(0,.6,0))-a,n3(p+vec3(0,0,.6))-a); normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*${bump}*.4); }`);
    if (m.userData.noAO) s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=0.;');
  }; m.customProgramCacheKey = () => k + sway + JSON.stringify(m.userData); return m; };
  const mats = {}; const mat = (c, k = 1, o) => { const key = c + k + JSON.stringify(o || ''); return mats[key] ||= wash(new PM({color: c, ...o}), k); };
  const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const lathe = (pts, m, x, y, z, p, seg = 28) => add(new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), seg), m, x, y, z, p);
  const tube = (pts, r, m, p) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, r, 6), m, 0, 0, 0, p);
  const group = (x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
  const tex = (w, h, f) => { const c = new OffscreenCanvas(w, h); f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  /* 一笔一笔的颜料点 */
  const dab = (x, px, py, rx, ry, rot, col, a = 1) => { x.globalAlpha = a; x.fillStyle = col; x.beginPath(); for (let i = 0; i <= 12; i++){ const t = i / 12 * 2 * PI, k = R(.78, 1.12), ex = Math.cos(t) * rx * k, ey = Math.sin(t) * ry * k; x.lineTo(px + ex * Math.cos(rot) - ey * Math.sin(rot), py + ex * Math.sin(rot) + ey * Math.cos(rot)); } x.fill(); x.globalAlpha = 1; };

  const PHY = (c, o, bump = .35, k = .8) => { const m = new PM({color: c, ...o}); m.userData = {bump}; wash(m, k); return o.envMapIntensity ? shiny(m) : m; };
  const brass = PHY('#e2b35e', {metalness: .8, roughness: .26, envMapIntensity: 1.15}, .08, .3), clay = PHY('#d98f68', {roughness: .95}, 1.1, 1.5);

  /* ── 窗外：真的水面。从镜头望出去打到水面上的那个点，按离岸多远算深浅、波纹、浪、白沫、湿沙（w = water.webp：红绿是波纹的斜度，蓝是水底的光斑） ── */
  const water = new THREE.Texture(ripple); water.wrapS = water.wrapT = THREE.RepeatWrapping; water.anisotropy = 8; water.flipY = false; water.needsUpdate = true;
  const seaM = new THREE.ShaderMaterial({uniforms: {t: uT, n: {value: 0}, w: {value: water}}, vertexShader: 'varying vec3 vP; void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: `
    uniform float t, n; uniform sampler2D w; varying vec3 vP;
    float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    float shore(float x){return -45.+sin(x*.09+.6)*2.+sin(x*.23+2.)*.7;}
    vec3 sky(vec3 r){float h=clamp(r.y,0.,1.); vec3 a=mix(vec3(.80,.92,.98),vec3(.16,.45,.86),pow(h,.55)),b=mix(vec3(.10,.17,.40),vec3(.012,.03,.12),pow(h,.6)); return mix(a,b,n);}
    // 一道浪的一生：从远处匀速推过来（9 秒），到岸边冲上沙滩、慢下来、再退回去（7 秒）。每 5.6 秒来一道，同时有三道。
    // x：浪头离岸多远（负的是冲到沙滩上了）；y：上岸几秒了（没到是负的）；z：这道多大
    vec3 wave(int k,float x){float m=floor(t/5.6)-float(k),z=.82+.18*sin(m*2.3+1.),a=t-m*5.6-sin(x*.055+m*1.7)*.6-sin(x*.15+m*3.1)*.22-(texture2D(w,vec2(x/46.+m*.37,m*.21)).r-.5)*1.1-(texture2D(w,vec2(x/15.+m*.61,m*.43)).g-.5)*.2,u=a-9.; return vec3(u<0.?4.-u*5.2:4.-u*5.2+u*u*(.50+.12/z),u,z);}
    float down(float a,float b,float x){return 1.-smoothstep(b,a,x);}
    float lift(vec3 v){return v.z*down(43.,20.,v.x)*smoothstep(-1.5,5.,v.x)*step(v.y,4.);}
    float hill(float e){return e>0.?exp(-e*e/22.):exp(-e*e/5.);}
    void main(){
      vec3 d=normalize(vP-cameraPosition); vec2 c0=cameraPosition.xz,dd=d.xz/-d.y; float top=cameraPosition.y+6.; vec2 p=c0+dd*top,o=p;
      vec3 v[3]; for(int k=0;k<3;k++) v[k]=wave(k,p.x);
      // 浪是鼓起来的：鼓起的地方先挡住视线，后面的被它遮住
      float s=shore(p.x)-p.y,h0=0.; for(int i=0;i<3;i++){ float h=0.; for(int k=0;k<3;k++) h+=lift(v[k])*hill(s-v[k].x); if(i>0) h=(h+h0)*.5; h0=h; p=c0+dd*(top-h*1.35); s=shore(p.x)-p.y; }
      vec3 a=texture2D(w,o/71.+vec2(.004,.011)*t).rgb,b=texture2D(w,o.yx/29.+vec2(.017,-.006)*t).rgb,c=texture2D(w,o/11.+vec2(-.02,.035)*t).rgb;
      vec2 g=(a.rg-.5)*1.+(b.gr-.5)*.9+(c.rg-.5)*.7;
      float far=smoothstep(0.,70.,s), line=1.2, body=0., glow=0., I=0., edge=0., rag=(b.r-.5)*2.+(texture2D(w,o/17.+vec2(0.,.02)*t).g-.5)*1.5+(c.g-.5)*.35, dim=0.;
      for(int k=0;k<3;k++){ float F=v[k].x,u=v[k].y,z=v[k].z,e=s-F,A=lift(v[k]),H=hill(e);
        body+=A*H; g.y+=A*H*e*(e>0.?.13:.5); glow+=A*exp(-(e+1.1)*(e+1.1)*.8);
        // 离岸近了浪头开始翻白，后面拖一片碎沫
        float br=down(34.,14.,F+(texture2D(w,vec2(p.x/60.+z*7.,z*3.)).g-.5)*34.)*down(2.6,.6,u), q=e+rag;
        I+=br*z*smoothstep(-1.3,-.2,q)*(exp(-max(q,0.)*.95)*.95+exp(-max(q,0.)*.11)*.74*down(28.,14.,F)); dim+=br*z*smoothstep(-3.2,-1.,q)*down(.2,-.6,q);
        // 上了沙滩：最前面一道白边，往上冲时厚，退的时候散开
        if(u>-.4){ line=min(line,F+rag*.55); float rush=down(4.6,1.,u); edge+=smoothstep(-.7,.1,q)*(exp(-max(q,0.)*1.5)*(.35+.95*rush)+exp(-max(q,0.)*.10)*.74*down(7.4,2.6,u))*smoothstep(-.4,.6,u)*down(6.3,4.5,u); } }
      float up=s-line, wet=smoothstep(-9.,-5.4,s+(b.r-.5)*2.2);
      vec3 sand=mix(vec3(1.,.85,.63),vec3(.60,.46,.31),wet*.66); sand*=.96+(texture2D(w,o/19.).r-.5)*.5*(1.-wet*.6)+(texture2D(w,o.yx/41.).g-.5)*.22+(texture2D(w,o/3.1).g-.5)*.34+(rnd(floor(o*9.))-.5)*.05;
      vec3 N=normalize(vec3(-g.x*.42,1.,-g.y*.42)), V=-d;
      // 水有多深：越深吃掉的红光越多
      float dep=max(0.,up)*.075+max(0.,s-14.)*.10+body*.35;
      float l1=texture2D(w,(o+g*1.2)/9.+vec2(.012,.02)*t).b,l2=texture2D(w,(o.yx+g.yx)/12.-vec2(.016,.011)*t).b;
      float cau=min(l1,l2)*2.6+l1*l2; vec3 bed=sand*(.8+cau*.85*exp(-dep*.9)*(1.-n*.75));
      vec3 T=exp(-dep*vec3(1.35,.30,.20)*1.25), deep=mix(vec3(.010,.33,.56),vec3(.0,.17,.47),far);
      vec3 water=bed*T+deep*(1.-T)*(1.+(a.r-.5)*.5+(b.g-.5)*.35)+vec3(.02,.24,.22)*glow*.55; water*=1.-dim*.32;
      // 夜里：东西都暗下来，只剩天光
      vec3 nt=vec3(.040,.075,.185); water=mix(water,water*nt*2.2+vec3(.002,.008,.03),n);
      vec3 r=reflect(d,N); r.y=abs(r.y); float F=.02+.98*pow(max(0.,1.-max(dot(N,V),0.)),5.); F=min(F,.62);
      water=mix(water,sky(r),F);
      // 太阳 / 月亮在水面上碎成一片光
      vec3 L=normalize(vec3(mix(-.35,.06,n),.50,-1.)); vec3 H=normalize(L+V); vec3 N2=normalize(vec3(-g.x*.62-(c.g-.5)*.5,1.,-g.y*.62-(c.r-.5)*.5));
      float mx=(d.x/-d.z-.05)*8.; float sp=pow(max(dot(N2,H),0.),mix(420.,190.,n)); water+=mix(vec3(1.,.95,.84)*2.2,vec3(.62,.76,1.)*1.25*(.12+.88*exp(-mx*mx)),n)*sp*smoothstep(3.,22.,s);
      // 白沫：用光斑那张网当泡沫的花边
      float net=texture2D(w,o/6.5+g*.05+vec2(0.,.015)*t).b*.75+texture2D(w,o.yx/2.7).b*.45;
      float fo=clamp(smoothstep(.72,1.12,net+I)+smoothstep(.76,1.14,net+edge),0.,1.)*.95; vec3 foam=mix(vec3(.97,.985,1.)*(.84+(c.r-.5)*.45+(texture2D(w,o/2.3).b-.2)*.35),vec3(.30,.42,.68)*(.82+(c.r-.5)*.5+(texture2D(w,o/2.3).b-.2)*.35),n);
      // 湿沙：刚退水的地方发亮
      vec3 land=mix(sand,sand*nt*1.7,n); land=mix(land,sky(reflect(d,normalize(vec3(-g.x*.05,1.,-g.y*.05)))),wet*.34*smoothstep(-6.,-.2,up));
      float in_=smoothstep(-.12,.12,up); land*=1.-.22*exp(-max(-up,0.)*1.6)*(1.-in_);
      gl_FragColor=vec4(mix(land,mix(water,foam,fo),in_),1.);
    }`});
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), seaM); sea.position.set(.5, 4, -22); scene.add(sea);
  /* 窗下的花：离得近，虚一点 */
  const bed = tex(1024, 580, (x, w) => { const h = 1450; x.translate(0, -870); seed = 21;
    const top = px => h * .655 + 34 * Math.sin(px * .011) + 20 * Math.sin(px * .029);
    for (let i = 0; i < 2300; i++){ const px = R(w), py = top(px) + R() ** 1.3 * h * .3; dab(x, px, py, R(8, 30), R(5, 13), R(3), pick(['#6da85a', '#8fc168', '#4d8c5a', '#b4d67c', '#5e9e78', '#a2cf77']), .8); }
    for (let i = 0; i < 330; i++){ const px = R(w), py = top(px) - 8 + R(h * .22); const c = pick(['#f58f6c', '#ffc552', '#ffffff', '#f2a7b8', '#a7a3e6', '#ffffff']); for (let k = 0; k < 4; k++) dab(x, px + R(-9, 9), py + R(-9, 9), R(5, 10), R(5, 10), 0, c, .95); }
    own(11, () => {
      const petals = (px, py, r, c) => { for (let k = 0; k < 5; k++) dab(x, px + Math.cos(k * 1.256) * r, py + Math.sin(k * 1.256) * r * .8, r * .72, r * .6, k * 1.256, c, .95); dab(x, px, py, r * .42, r * .36, 0, '#f6b93b'); };
      x.lineCap = 'round'; for (let i = 0; i < 420; i++){ const px = R(w), py = top(px) + R(-6, h * .2); x.strokeStyle = pick(['#4d8c5a', '#8fc168', '#c3de8a', '#5e9e78']); x.lineWidth = R(2, 4.5); x.beginPath(); x.moveTo(px, py + 24); x.quadraticCurveTo(px + R(-6, 6), py, px + R(-18, 18), py - R(10, 26)); x.stroke(); }
      for (let i = 0; i < 230; i++){ const px = R(w); petals(px, top(px) - 12 + R(h * .22), R(7, 13), pick(['#f58f6c', '#ffffff', '#f2a7b8', '#a7a3e6', '#ffffff', '#f7785e', '#ffd76e'])); }
    });
    x.setTransform(1, 0, 0, 1, 0, 0); x.filter = 'blur(3px)'; x.globalCompositeOperation = 'copy'; x.drawImage(x.canvas, 0, 0);
  }); seed = 112313551;
  const bedM = new THREE.MeshBasicMaterial({map: bed, transparent: true, depthWrite: false}), beds = new THREE.Mesh(new THREE.PlaneGeometry(24, 13.6), bedM); beds.position.set(.5, -6.2, -21.9); beds.renderOrder = -2; scene.add(beds);

  /* 镜头是低头看的，竖线会往里斜；左窗框按镜头反着收一点，看上去才是直的 */
  const far = (y, z) => (22.2 - y) * Math.sin(.6) + (16.7 - z) * Math.cos(.6);
  const upright = o => { const p = o.geometry.attributes.position, q = o.position; for (let i = 0; i < p.count; i++){ const y = p.getY(i) + q.y, z = p.getZ(i) + q.z; p.setX(i, (p.getX(i) + q.x) * far(y, z) / far(W.y0, z) - q.x); } };

  await rest();
  /* ── 屋子 ── */
  const W = {x0: -4.1, x1: 5.2, y0: 10.2, y1: 22.6};
  { const s = new THREE.Shape([[-16, -1], [16, -1], [16, 40], [-16, 40]].map(a => new THREE.Vector2(...a))); s.holes.push(new THREE.Path([[W.x0, W.y0], [W.x0 * far(W.y1, 0) / far(W.y0, 0), W.y1], [W.x1, W.y1], [W.x1, W.y0]].map(a => new THREE.Vector2(...a))));
    add(new THREE.ShapeGeometry(s), PHY('#e9f0f7', {roughness: 1}, 1, .8)).castShadow = false; }
  /* 窗 */
  const FR = PHY('#f4f8fd', {roughness: .42, clearcoat: .35, clearcoatRoughness: .35, envMapIntensity: .3}, .4, .6), wx = (W.x0 + W.x1) / 2, ww = W.x1 - W.x0, wh = W.y1 - W.y0;
  for (const [w, h, d, x, y, z] of [
    [ww + 1.5, .8, .5, wx, W.y1 + .35, .2], [.75, wh + .4, .5, W.x0 - .35, W.y0 + wh / 2, .2], [.75, wh + .4, .5, W.x1 + .35, W.y0 + wh / 2, .2],
    [ww + 2.2, .42, 2, wx, W.y0 - .15, .6], [ww + 1.4, .7, .3, wx, W.y0 - .7, .15],
    [ww, .4, .4, wx, W.y0 + .2, -.4], [.4, wh, .4, W.x0 + .15, W.y0 + wh / 2, -.4], [.4, wh, .4, W.x1 - .15, W.y0 + wh / 2, -.4], [ww, .3, .4, wx, W.y1 - .1, -.4]]) { const o = box(w, h, d, FR, x, y, z); o.castShadow = false; if (x < -3 && h > 5) upright(o); }

  for (const [w, h, d, x, y, z] of [[.07, wh, .06, W.x0 - .12, W.y0 + wh / 2, .46], [.05, wh, .06, W.x0 - .56, W.y0 + wh / 2, .46]]){ const o = box(w, h, d, mat('#b9cbe6', .4), x, y, z); o.castShadow = false; if (h > 5) upright(o); }

  /* ── 阳光：挡光的是一层看不见的窗框和叶子 ── */
  const sun = new THREE.DirectionalLight('#fff0d2', 3.1); const SD = V(.25, -1, .55); sun.position.copy(SD).multiplyScalar(-32).add(V(0, 8, 4)); sun.target.position.set(0, 8, 4);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, {left: -10, right: 10, top: 11, bottom: -10, near: 1, far: 60}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = 3;
  const hemi = new THREE.HemisphereLight('#e6eeff', '#c9d7f4', 2.95); scene.add(sun, sun.target, hemi);
  const fill = new THREE.DirectionalLight('#fff0e4', .55); fill.position.set(-8, 14, 30); scene.add(fill);
  const ghost = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, side: THREE.DoubleSide});
  { const s = new THREE.Shape([[-40, -2], [40, -2], [40, 60], [-40, 60]].map(a => new THREE.Vector2(...a))), T = 32;
    const xs = [-11, -6, .75, 7], ys = [W.y0 - .4, 15.2, 21.9, T]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s.holes.push(new THREE.Path([[xs[i] + .22, ys[j] + .22], [xs[i] + .22, ys[j + 1] - .22], [xs[i + 1] - .22, ys[j + 1] - .22], [xs[i + 1] - .22, ys[j] + .22]].map(a => new THREE.Vector2(...a))));
    const m = add(new THREE.ShapeGeometry(s), ghost, 0, 0, -.6); m.receiveShadow = false; }

  /* ── 叶子和花瓣：都是成批的小片 ── */
  // 每一片自己就有深浅：叶子中间一道浅的脉、根上深；花瓣根上深、尖上浅
  const shade = (g, f) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.fill(f(i), i * 3, i * 3 + 3); return g.setAttribute('color', new THREE.BufferAttribute(c, 3)); };
  const leafG = (() => { const g = new THREE.PlaneGeometry(1, 1, 4, 6), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++){ const u = p.getX(i) * 2, v = p.getY(i) + .5, w = Math.sin(PI * Math.min(1, v * .94 + .03) ** .8) * .5; p.setXYZ(i, u * w, v, -.28 * v * v + Math.abs(u) * w * .35); n.setXYZ(i, u * .2, .75, .6); } return shade(g, i => { const u = Math.abs((i % 5) - 2) / 2, v = 1 - (i / 5 | 0) / 6; return (u ? .86 + u * .06 : 1.2) * (.78 + v * .3); }); })();
  const dotG = new THREE.SphereGeometry(.5, 12, 8); shade(dotG, () => 1);
  // 花瓣：薄薄一片，往里兜、尖上往外翻，带细细的脉
  const petalG = (() => { const g = new THREE.PlaneGeometry(1, 1, 14, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++){ const u = p.getX(i) * 2, v = p.getY(i), w = (v > .06 ? Math.sqrt(Math.max(0, 1 - ((v - .06) / .44) ** 2)) : .34 + .66 * Math.max(0, Math.cos((v - .06) / .56 * 1.5708)) ** .8) * .54; p.setXYZ(i, u * w, v + (1 - u * u) * .035, u * u * w * .34 - Math.max(0, v - .05) ** 2 * .8 + Math.sin(u * 4 + v * 5) * .02 * (v + .5)); } g.computeVertexNormals(); return shade(g, i => { const v = p.getY(i) + .5; return .8 + v * .3 - Math.abs(Math.sin(p.getX(i) * 26)) * .07 * (1 - v * .5); }); })();
  const batch = {leaf: [], petal: [], vine: [], dot: []};
  const put = (kind, p, dir, roll, sx, sy, col) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), roll)); batch[kind].push([new THREE.Matrix4().compose(p, q, V(sx, sy, kind === 'petal' ? sx * .35 : sy)), col]); };
  const G1 = ['#9ccb6c', '#7fb765', '#bddd84', '#6aa468', '#a9d274'], G2 = ['#6fae7c', '#5b9c74', '#93c583', '#acd598'];
  // 一片花瓣：朝 d 伸出去，扁的那面对着 n
  const petal = (p, d, n, sx, sy, col) => { const y = d.clone().normalize(), x = new THREE.Vector3().crossVectors(y, n).normalize(), z = new THREE.Vector3().crossVectors(x, y); batch[sx === sy ? 'dot' : 'petal'].push([new THREE.Matrix4().makeBasis(x.multiplyScalar(sx), y.multiplyScalar(sy), z.multiplyScalar(sx === sy ? sx * .6 : sx)).setPosition(p), col]); };
  const facing = dir => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize()); return (x, y, z) => V(x, y, z).applyQuaternion(q); };
  const flower = (p, dir, s, col, heart = '#f7c64a', n = 6) => { const to = facing(dir), a0 = R(1); for (let k = 0; k < n; k++){ const a = a0 + k / n * 2 * PI + R(-.08, .08), d = to(Math.cos(a), Math.sin(a), .28); petal(p.clone().addScaledVector(d, s * .42), d, to(-Math.cos(a) * .3, -Math.sin(a) * .3, 1), s * R(.52, .6), s * R(.74, .84), pick(col)); }
    petal(p.clone().addScaledVector(dir, s * .16), to(0, 1, 0), to(0, 0, 1), s * .34, s * .34, heart); for (let k = 0; k < 6; k++) petal(p.clone().add(to(Math.cos(k * 1.047) * s * .17, Math.sin(k * 1.047) * s * .17, s * .2)), to(0, 1, 0), to(0, 0, 1), s * .1, s * .1, '#c97a35'); };
  const vine = (p, len, dx, s, kind, to) => { let q = p.clone(); const n = len / .34 | 0, line = [q]; for (let i = 0; i < n; i++){ q = q.clone().add(V(dx * .1 + R(-.13, .13), -.34, R(-.05, .06))); line.push(q); for (let k = 0; k < 2; k++) put(kind, q, V(R(-1, 1), -R(.2, .9), R(.1, .8)), R(-.6, .6), s * R(.7, 1.1), s * R(.8, 1.15), pick(G1)); } tube(line, .022, '#6f9c5e', to).castShadow = false; };
  const blades = (p, n, len, w, cols, up = 1.2) => { for (let i = 0; i < n; i++){ const a = i / n * 2 * PI + R(.5), d = V(Math.cos(a), up * R(.6, 1.7), Math.sin(a)).normalize(); const L = len * R(.7, 1.1); put('leaf', p, d, Math.atan2(d.x, d.z) + R(-.3, .3), w * R(.8, 1.2), L, pick(cols)); } };

  // 攒好的叶子花瓣变成一组：绕着 p 这个根晃（里面的坐标还是整个场景的）
  const plantM = {}, kinds = { leaf: leafG, petal: petalG, dot: dotG, vine: leafG };
  const plant = p => { const g = group(p.x, p.y, p.z), n = new THREE.Group(); n.position.copy(p).negate(); g.add(n); return [g, n]; };
  const grow = n => { for (const k in kinds){ const B = batch[k]; if (!B.length) continue; batch[k] = [];
    const m = new THREE.InstancedMesh(kinds[k], plantM[k] ||= wash(new PM({vertexColors: true, color: k === 'vine' ? '#a9bfae' : '#ffffff', side: THREE.DoubleSide, roughness: k === 'petal' ? .7 : .5, clearcoat: k === 'petal' ? 0 : .3, clearcoatRoughness: .35, emissive: k === 'petal' ? '#5a3a34' : '#1e3a18', emissiveIntensity: .5, userData: {noAO: 1, bump: .35}}), .8, k === 'leaf' || k === 'vine' ? 'transformed.x += sin(uT*1.3+instanceMatrix[3].x*2.+instanceMatrix[3].y)*.05*position.y;' : ''), B.length);
    B.forEach(([M, c], i) => { m.setMatrixAt(i, M); m.setColorAt(i, new THREE.Color(c)); }); m.castShadow = m.receiveShadow = k !== 'vine'; m.frustumCulled = false; n.add(m); } };

  await rest();
  /* ── 纱帘 ── */
  const lace = tex(512, 1024, (x, w, h) => { x.fillStyle = 'rgba(250,252,255,.4)'; x.fillRect(0, 0, w, h);
    // 竖褶子：一道白的叠得厚，旁边一道淡蓝的影子
    for (let a = 0; a < w; a += w / 14){ const f = x.createLinearGradient(a, 0, a + w / 14, 0); for (const [t, c] of [[0, '150,172,214,.5'], [.14, '196,210,236,.34'], [.42, '255,255,255,.62'], [.66, '255,255,255,.3'], [.88, '206,219,241,.2'], [1, '150,172,214,.5']]) f.addColorStop(t, `rgba(${c})`); x.fillStyle = f; x.fillRect(a, 0, w / 14 + 1, h); }
    x.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 260; i++){ const px = R(w), py = R(h), r = R(3, 8); for (let k = 0; k < 5; k++){ x.beginPath(); x.arc(px + Math.cos(k * 1.256) * r, py + Math.sin(k * 1.256) * r, r * .6, 0, 7); x.fill(); } } x.fillRect(0, h - 60, w, 60); for (let i = 0; i < 22; i++){ x.beginPath(); x.arc(i * 24, h - 60, 13, 0, 7); x.fill(); } });
  // 直直垂到窗台上；离台灯留着空，风吹起来也碰不到
  { const w = 2.85, len = 13.55, g = new THREE.PlaneGeometry(1, 1, 60, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++){ const u = p.getX(i) + .5, v = .5 - p.getY(i); p.setXYZ(i, u * w + Math.sin(v * 7) * .025 * u + v * v * .06 * u, -v * len, Math.sin(u * 44 + Math.sin(v * 3) * .25) * .11); } g.computeVertexNormals();
    const m = wash(new PM({map: lace, color: '#fbfdff', emissive: '#8fa6c8', emissiveIntensity: .35, transparent: true, side: THREE.DoubleSide, depthWrite: false}), .5, `float kv=-position.y/${len}; float ku=position.x/${w}; transformed.x+=sin(uT*.8+kv*2.)*kv*kv*.05; transformed.z+=(sin(uT*1.1+kv*3.+ku*3.)*.5+.5)*kv*kv*.1;`);
    const o = add(g, m, -5.95, 23.9, .62); o.castShadow = false; o.receiveShadow = false; o.renderOrder = 3; upright(o); }
  await rest();
  /* ── 书桌 ── */
  const TOP = 7.6;
  const grain = bump => own(13, () => tex(2048, 1280, (x, w, h) => { const c = bump ? ['#555', '#666', '#999', '#aaa', '#444'] : ['#8fb3c4', '#b6d3dd', '#98bccb', '#c4dce4', '#83a8bb']; x.fillStyle = bump ? '#808080' : '#a3c3d0'; x.fillRect(0, 0, w, h);
    x.lineCap = 'round'; for (let i = 0; i < 2600; i++){ const y = R(h), l = R(160, 900), a = R(-300, w), ph = R(6), am = R(5); x.strokeStyle = pick(c); x.globalAlpha = bump ? R(.12, .4) : R(.1, .34); x.lineWidth = R(.8, 3.6); x.beginPath(); for (let k = 0; k <= 10; k++) x.lineTo(a + l * k / 10, y + Math.sin(k * .6 + ph) * am); x.stroke(); }
    x.globalAlpha = 1;
    for (const y of [.29, .53, .79]){ x.fillStyle = bump ? '#000' : '#557f98'; x.fillRect(0, h * y, w, 5); x.fillStyle = bump ? '#fff' : '#d3e6ec'; x.globalAlpha = .7; x.fillRect(0, h * y + 5, w, 4); x.globalAlpha = 1; } }));
  box(18, .5, 9.6, wash(new PM({map: grain(0), bumpMap: grain(1), bumpScale: 5, roughness: .55, clearcoat: .25, clearcoatRoughness: .4}), .8), 0, TOP - .25, 4.8);
  // 亚麻的织线：粗细不匀的经纬
  const weave = own(17, () => tex(1320, 1040, (x, w, h) => { x.fillStyle = '#777'; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 5){ x.fillStyle = `rgba(255,255,255,${R(.2, .6)})`; x.fillRect(i, 0, R(2, 3.4), h); } for (let j = 0; j < h; j += 5){ x.fillStyle = `rgba(0,0,0,${R(.2, .6)})`; x.fillRect(0, j, w, R(2, 3.4)); } }));
  /* 蕾丝边的桌布 */
  const cloth = tex(1024, 820, (x, w, h) => { const m = 46; x.fillStyle = '#fbf8f2'; for (let i = 0; i < 26; i++) for (const y of [m, h - m]){ x.beginPath(); x.arc(m + i * (w - 2 * m) / 25, y, 24, 0, 7); x.fill(); } for (let i = 0; i < 20; i++) for (const y of [m, w - m]){ x.beginPath(); x.arc(y, m + i * (h - 2 * m) / 19, 24, 0, 7); x.fill(); } x.fillRect(m, m, w - 2 * m, h - 2 * m); own(18, () => { for (let i = 0; i < 520; i++){ x.fillStyle = pick(['#eadfce', '#e6e2dc', '#ffffff']); x.globalAlpha = R(.15, .5); R() < .5 ? x.fillRect(m + R(w - 2 * m), m, 1.5, h - 2 * m) : x.fillRect(m, m + R(h - 2 * m), w - 2 * m, 1.5); } x.globalAlpha = 1; });
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 52; i++) for (const y of [m + 14, h - m - 14]){ x.beginPath(); x.arc(m + 8 + i * (w - 2 * m - 16) / 51, y, 5, 0, 7); x.fill(); } for (let i = 0; i < 40; i++) for (const y of [m + 14, w - m - 14]){ x.beginPath(); x.arc(y, m + 8 + i * (h - 2 * m - 16) / 39, 5, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over';
    x.strokeStyle = '#b4cae6'; x.lineWidth = 5; x.strokeRect(m + 40, m + 40, w - 2 * m - 80, h - 2 * m - 80); x.lineWidth = 2.5; x.setLineDash([12, 9]); x.strokeRect(m + 54, m + 54, w - 2 * m - 108, h - 2 * m - 108); x.setLineDash([]);
    own(14, () => { for (const [a, b, u, v] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]){ const bud = (px, py, c, z) => { for (let k = 0; k < 5; k++) dab(x, a + u * px + Math.cos(k * 1.256) * z, b + v * py + Math.sin(k * 1.256) * z, z * .72, z * .6, k * 1.256, c, .95); dab(x, a + u * px, b + v * py, z * .4, z * .4, 0, '#f2c25a'); };
      for (const [px, py, t] of [[185, 118, .1], [118, 185, 1.4], [230, 140, -.2], [140, 225, 1.7], [165, 165, .8]]) dab(x, a + u * px, b + v * py, 22, 8, t * u * v, '#a9cba0', .9); bud(128, 128, '#8fb2e2', 17); bud(200, 122, '#f0b3a2', 12); bud(122, 196, '#f0b3a2', 12); } }); });
  { const m = add(new THREE.PlaneGeometry(6.6, 5.2), wash(new PM({map: cloth, bumpMap: weave, bumpScale: 5, color: '#d6d4d3', roughness: 1, alphaTest: .4}), .5), -.1, TOP + .02, 5.5); m.rotation.set(-PI / 2, 0, -.05); }

  await rest();
  /* ── 手帐：画面的主角 ── */
  const pageT = (s, c) => own(s < 0 ? 51 : 52, () => tex(1024, 1450, (x, W2) => { const w = 768, h = 1088; x.scale(W2 / w, W2 / w); x.fillStyle = '#fffbf2'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) dab(x, R(w), R(h), R(60, 160), R(40, 120), R(3), '#fdf1e0', .2);
    x.fillStyle = '#a9c1de'; for (let b = 128; b < h - 40; b += 58) x.fillRect(34, b, w - 68, 3.4); x.fillStyle = c.cover; x.fillRect(34, 100, w - 68, 4);
    const g = x.createLinearGradient(s < 0 ? w : 0, 0, s < 0 ? w - 120 : 120, 0); g.addColorStop(0, 'rgba(140,150,190,.5)'); g.addColorStop(1, 'rgba(140,150,190,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const photo = (px, py, a, pw, ph, f) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = 'rgba(110,130,180,.35)'; x.fillRect(-pw / 2 + 8, -ph / 2 + 10, pw, ph); x.fillStyle = '#fff'; x.fillRect(-pw / 2, -ph / 2, pw, ph); x.beginPath(); x.rect(-pw / 2 + 16, -ph / 2 + 16, pw - 32, ph - 66); x.clip(); f(pw, ph); x.restore(); };
    const tape = (px, py, a, l, c, k) => { x.save(); x.translate(px, py); x.rotate(a); x.globalAlpha = .82; x.beginPath(); x.rect(-l / 2, -22, l, 44); x.clip(); x.fillStyle = c; x.fillRect(-l / 2, -22, l, 44); x.fillStyle = '#fff'; for (let i = -l / 2; i < l / 2 + 40; i += 28) if (k){ x.beginPath(); x.arc(i, -9, 6, 0, 7); x.arc(i + 14, 11, 6, 0, 7); x.fill(); } else { x.beginPath(); x.moveTo(i, 22); x.lineTo(i + 12, 22); x.lineTo(i - 8, -22); x.lineTo(i - 20, -22); x.fill(); } x.restore(); };
    const bloom = (px, py, r, c) => { for (let k = 0; k < 6; k++) dab(x, px + Math.cos(k * 1.047) * r, py + Math.sin(k * 1.047) * r, r * .72, r * .58, k * 1.047, c, .92); dab(x, px, py, r * .42, r * .42, 0, '#f7c64a'); };
    const stem = (pts, r) => { x.strokeStyle = '#7fae72'; x.lineWidth = 6; x.beginPath(); pts.forEach(p => x.lineTo(...p)); x.stroke(); pts.slice(1).forEach(([a, b], i) => dab(x, a + (i % 2 ? 24 : -24), b, r, r * .42, i % 2 ? -.6 : .6, pick(G1), .95)); };
    if (s < 0){ stem([[118, 1010], [150, 930], [140, 850], [176, 770]], 30); bloom(186, 726, 34, c.deco[0]); bloom(236, 846, 24, c.deco[1]); bloom(96, 800, 18, c.deco[2]); tape(610, 70, .5, 260, c.deco[3], 0); }
    else { photo(520, 270, .06, 340, 370, (a, b) => x.drawImage(photoSea, 0, 0, photoSea.width, photoSea.height, -a / 2, -b / 2, a, b - 20)); tape(520, 92, -.05, 180, c.cover, 1); bloom(640, 960, 32, c.deco[1]); bloom(560, 1000, 22, c.deco[2]); bloom(690, 880, 20, c.deco[0]); }
  }));
  const lines = own(19, () => tex(64, 256, (x, w, h) => { x.fillStyle = '#efe7da'; x.fillRect(0, 0, w, h); for (let j = 0; j < h; j += 5){ x.fillStyle = pick(['#cfc3b0', '#d9cfbf', '#bfb29f']); x.globalAlpha = R(.5, 1); x.fillRect(0, j, w, 2); } })); lines.wrapS = lines.wrapT = THREE.RepeatWrapping; lines.repeat.set(1, 2.6); const edge = PHY('#ece6de', {side: THREE.DoubleSide, map: lines, roughness: 1}, .5, .4);
  const JP = V(-.3, TOP + .02, 5.35), J = group(JP.x, JP.y, JP.z, .09), HINGE = .33; J.scale.setScalar(1.18);
  // 左半本挂在书脊的轴上，换人时翻过来合到右半本上，再翻开
  const half = new THREE.Group(), coverM = PHY('#e6d3b3', {roughness: .5, clearcoat: .3, clearcoatRoughness: .45, envMapIntensity: .3}, 1, .8), pages = [];
  half.position.y = HINGE; J.add(half);
  { const w = 1.62, d = 2.3, prof = u => .1 + .2 * Math.sin(PI * Math.min(1, u ** .55)) + .03;
    for (const s of [-1, 1]){ const P = s < 0 ? half : J, y0 = s < 0 ? -HINGE : 0; box(w + .08, .07, d + .14, coverM, s * (w + .08) / 2, y0 + .035, 0, P);
      const g = new THREE.PlaneGeometry(1, 1, 16, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++){ const u = s < 0 ? .5 - p.getX(i) : p.getX(i) + .5, y = p.getY(i); p.setXYZ(i, s * u * w, prof(u), -y * d); } g.computeVertexNormals();
      const m = add(g, wash(new PM({color: '#d3d3d3', roughness: .95, side: THREE.DoubleSide}), .15), 0, y0, 0, P); m.castShadow = false; pages.push([s, m.material]);
      const sh = new THREE.Shape(); sh.moveTo(0, .07); for (let i = 0; i <= 12; i++) sh.lineTo(s * i / 12 * w, prof(i / 12) - .008); sh.lineTo(s * w, .07); add(new THREE.ExtrudeGeometry(sh, {depth: d, bevelEnabled: false}), edge, 0, y0, -d / 2, P); } }

  await rest();
  /* ── 桌上的小东西 ── */
  const fine = o => shiny(wash(new PM({roughness: .38, clearcoat: .4, clearcoatRoughness: .25, envMapIntensity: .4, ...o}), .3));
  const tapeT = (c, f, n) => { const t = own(15, () => tex(512, 128, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; f(x, w, h); })); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); return t; };
  const dots = (x, w) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++){ x.beginPath(); x.arc(16 + i * 64 + j * 32, 34 + j * 60, 13, 0, 7); x.fill(); } }, bars = (x, w, h) => { for (let i = 0; i < 8; i++) x.fillRect(i * 64, 0, 26, h); },
    grid = (x, w, h) => { x.globalAlpha = .55; for (let i = 0; i < 8; i++) x.fillRect(i * 64, 0, 22, h); x.fillRect(0, 20, w, 22); x.fillRect(0, 84, w, 22); }, posy = x => { for (let i = 0; i < 6; i++){ const a = 42 + i * 85, b = i % 2 ? 84 : 44; for (let k = 0; k < 5; k++) dab(x, a + Math.cos(k * 1.256) * 17, b + Math.sin(k * 1.256) * 17, 13, 11, 0, '#fff'); dab(x, a, b, 9, 9, 0, '#f7c64a'); } };
  const coil = tex(256, 256, x => { x.fillStyle = '#f2f4f8'; x.fillRect(0, 0, 256, 256); for (let r = 80; r < 128; r += 7){ x.strokeStyle = 'rgba(120,140,185,.5)'; x.lineWidth = 2; x.beginPath(); x.arc(128, 128, r, 0, 7); x.stroke(); } });
  const roll = (x, y, z, c, f, ry = 0) => { const g = group(x, y, z, ry), r = .46, h = .35; add(new THREE.CylinderGeometry(r, r, h, 36, 1, true), fine({map: tapeT(c, f, 2)}), 0, h / 2, 0, g); add(new THREE.RingGeometry(.3, r, 36), fine({map: coil, color: c}), 0, h, 0, g).rotation.x = -PI / 2; add(new THREE.RingGeometry(.255, .31, 36), mat('#c79a6c', .5), 0, h + .005, 0, g).rotation.x = -PI / 2; add(new THREE.CylinderGeometry(.255, .255, h, 24, 1, true), mat('#d9b98c', .5, {side: THREE.DoubleSide}), 0, h / 2, 0, g); return g; };
  const stack = [roll(2.75, TOP, 3.9, '#f29b84', dots), roll(2.79, TOP + .35, 3.88, '#fbc968', bars, 1), roll(2.72, TOP + .7, 3.92, '#83c5c0', grid, 2)], one = roll(2.85, TOP + .02, 5.3, '#9fb1ea', posy, 1.4);
  // 跳一下、在空中转一圈；叠着的越上面跳得越高
  const hop = (list, high) => { const y0 = list.map(g => g.position.y), r0 = list.map(g => g.rotation.y); return act(.62, t => { const e = t * t * (3 - 2 * t); list.forEach((g, i) => { g.position.y = y0[i] + Math.sin(PI * t) * high * (i + 1); g.rotation.y = r0[i] + (t < 1 ? e * 2 * PI * (i % 2 ? -1 : 1) : 0); }); touch(); }); };
  thing([[2.75, TOP + .6, 3.9, .66]], hop(stack, .22)); thing([[2.85, TOP + .2, 5.3, .6]], hop([one], .5));
  add(new THREE.PlaneGeometry(1.25, .35), fine({map: tapeT('#9fb1ea', posy, .7)}), 2.6, TOP + .05, 5.8).rotation.set(-PI / 2, 0, .12);
  const pen = (x, z, a, c, cap) => { const g = group(x, TOP + .1, z, a), turn = new THREE.Group(), rod = (r, l, m, at) => { add(new THREE.CylinderGeometry(r, r, l, 14), m, at, 0, 0, turn).rotation.z = PI / 2; }; g.add(turn);
    const body = fine({color: c}), dark = fine({color: cap}), steel = fine({color: '#f3ead6'}); rod(.08, 1.15, body, .12); rod(.095, .62, dark, -.6); rod(.1, .06, steel, -.27); rod(.085, .05, steel, .5); rod(.07, .1, dark, -.95); box(.5, .03, .05, steel, -.62, .105, 0, turn);
    const tip = add(new THREE.ConeGeometry(.08, .28, 14), steel, .83, 0, 0, turn); tip.rotation.z = -PI / 2; const nib = add(new THREE.ConeGeometry(.026, .1, 8), dark, .97, 0, 0, turn); nib.rotation.z = -PI / 2;
    const push = spring(42, 4.2, k => { turn.position.z = k; turn.rotation.x = k / .1; touch(); }), dx = Math.cos(a), dz = -Math.sin(a); thing([-.8, 0, .8].map(k => [x + dx * k, TOP + .1, z + dz * k, .3]), () => push(1.1), 'pen'); };
  pen(-3.15, 4.6, 1.15, '#f2b84e', '#e08a4a'); pen(-2.85, 5.0, 1.3, '#6fa6d8', '#3f74ae');
  /* 台灯 */
  let glow = null, lit = night, was = '';
  { const g = group(-2.75, TOP, 1.8); g.scale.setScalar(.86); lathe([[0, 0], [.76, 0], [.78, .08], [.72, .13], [.7, .2], [.42, .28], [.3, .36], [.16, .5], [.1, .7], [.1, 1.15], [.19, 1.25], [.21, 1.36], [.19, 1.47], [.09, 1.58], [.08, 4]], brass, 0, 0, 0, g);
    const s = new THREE.CylinderGeometry(.72, 1.36, 1.55, 96, 1, true), p = s.attributes.position; for (let i = 0; i < p.count; i++){ const k = 1 + (i % 97 % 2 ? .035 : -.03); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } s.computeVertexNormals(); const shadeM = add(s, wash(new PM({color: '#7fb9dc', side: THREE.DoubleSide, roughness: .95, sheen: .4, sheenRoughness: .6, sheenColor: '#cfe8ff', emissive: '#3f78a8', emissiveIntensity: .25}), .8), 0, 3.2, 0, g).material;
    for (const [r2, y] of [[.73, 3.97], [1.38, 2.43]]) add(new THREE.TorusGeometry(r2, .05, 8, 56), fine({color: '#f6f1e4'}), 0, y, 0, g).rotation.x = PI / 2;
    for (const a of [0, PI / 3, -PI / 3]){ const o = add(new THREE.CylinderGeometry(.02, .02, 1.42, 6), brass, 0, 3.95, 0, g); o.rotation.set(0, a, PI / 2); } lathe([[0, 0], [.1, .02], [.07, .1], [.12, .2], [.08, .3], [0, .34]], brass, 0, 3.96, 0, g);
    // 亮度一直在（0 = 关着），开灯时不用重新编译，不会卡一下
    const bulb = new THREE.PointLight('#ffb45e', 0, 9, 1.6); g.add(bulb);
    const lampB = add(new THREE.SphereGeometry(.26, 20, 14), new THREE.MeshBasicMaterial({color: '#e9eef2'}), 0, 3.05, 0, g); lampB.castShadow = false;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({map: tex(256, 256, x => { const k = x.createRadialGradient(128, 128, 0, 128, 128, 128); k.addColorStop(0, 'rgba(255,214,140,.95)'); k.addColorStop(.35, 'rgba(255,196,110,.42)'); k.addColorStop(1, 'rgba(255,190,100,0)'); x.fillStyle = k; x.fillRect(0, 0, 256, 256); }), transparent: true, depthWrite: false, depthTest: false, opacity: 0})); halo.position.set(0, 2.9, .3); halo.scale.setScalar(6.4); halo.renderOrder = 4; g.add(halo);
    const cloth0 = shadeM.color.clone(), cloth1 = new THREE.Color('#2fb2d6'), cold = new THREE.Color('#3f78a8'), warm = new THREE.Color('#8fd2ff'), dim = new THREE.Color('#e9eef2'), hot = new THREE.Color('#fff0c8').multiplyScalar(2.4);
    // 灯光的位置夜里往上往前挪：才照得到手帐，也不会贴着桌面擦过去把木纹照糙
    let k = -1; glow = dt => { const to = lit ? 1 : 0, key = nk + '/' + to; if (k === to && key === was) return; was = key; k = k < 0 ? to : k + Math.sign(to - k) * Math.min(Math.abs(to - k), dt / .28); bulb.intensity = k * (19 + nk * 19); bulb.distance = 9 + nk * 6; bulb.position.set(nk * 1.5, 2.6 + nk * 1.1, .1 + nk * 2.7); shadeM.color.lerpColors(cloth0, cloth1, k); halo.material.opacity = k * (.6 - nk * .06); shadeM.emissive.lerpColors(cold, warm, k); shadeM.emissiveIntensity = .25 * (1 - nk * .8) + k * (.3 + nk * .25); lampB.material.color.lerpColors(dim, hot, k).multiplyScalar(1 - nk * .7 * (1 - k)); };
    thing([[-2.75, TOP + 2.7, 1.8, 1.25], [-2.75, TOP + .5, 1.8, .7]], () => { lit = !lit; }); }
  /* 玻璃：正对着看几乎全透，越到边上越实，左边一道亮光 */
  const glass = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 n,e; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
    uniforms: {day: {value: 1}}, fragmentShader: 'uniform float day; varying vec3 n,e; void main(){ vec3 N=normalize(n); float r=pow(max(0.,1.-abs(dot(N,normalize(e)))),1.7), s=(1.-smoothstep(0.,.09,abs(N.x+.62)))*.85; gl_FragColor=vec4(mix(vec3(.62,.83,.9),vec3(1.),s)*day,clamp(.1+r*.95+s,0.,.95)); }'});
  const clear = o => { o.castShadow = o.receiveShadow = false; o.renderOrder = 2; return o; };
  await rest();
  /* 相框：换谁的手帐 */
  const glassy = PHY('#e9ecee', {roughness: .3, clearcoat: .6, clearcoatRoughness: .1, envMapIntensity: .3}, 0, .1);
  // 照片整张放进去，不裁；没有头像写名字最后一个字；还没有人时是一片天
  const picT = (img, name, col) => tex(420, 540, (x, w, h) => {
    if (img || name){ x.fillStyle = '#fbf8f2'; x.fillRect(0, 0, w, h); const m = 26, k = img ? Math.min((w - 2 * m) / img.width, (h - 2 * m) / img.height) : 1, a = img ? img.width * k : w - 2 * m, b = img ? img.height * k : w - 2 * m;
      if (img){ x.drawImage(img, (w - a) / 2, (h - b) / 2, a, b); return; }
      x.fillStyle = col; x.fillRect(m, (h - b) / 2, a, b); x.fillStyle = '#fff'; x.font = '600 170px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText([...name].at(-1), w / 2, h / 2 + 8); return; }
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5aa9e6'); g.addColorStop(1, '#cfeaf7'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    own(31, () => { for (const [cx, cy, z] of [[250, 210, 95], [130, 360, 70], [330, 420, 55]]) for (let i = 0; i < 40; i++){ const t = R(PI); dab(x, cx + Math.cos(t) * z * R(1.2), cy - Math.sin(t) * z * R(.8), z * R(.2, .42), z * R(.16, .32), R(3), i < 12 ? '#d3e6f5' : '#ffffff', .9); } }); });
  const setLook = c => { const put = (m, t) => { m.map?.dispose(); m.map = t; m.needsUpdate = true; }; coverM.color.set(c.cover); pages.forEach(([s, m]) => put(m, pageT(s, c))); put(glassy, picT(c.img, c.name, c.col)); };
  setLook(look);
  const frame = group(.12, TOP, 2.72, -.05); {
    const w = 1.62, h = 2.02, n = [9, 11], pts = [], bump = (x0, y0, x1, y1, k) => { for (let i = 0; i < k; i++) for (let t = 0; t < 8; t++){ const u = (i + t / 8) / k, o = Math.sin(t / 8 * PI) * .05, L = Math.hypot(x1 - x0, y1 - y0); pts.push(new THREE.Vector2(x0 + (x1 - x0) * u + (y1 - y0) / L * o, y0 + (y1 - y0) * u - (x1 - x0) / L * o)); } };
    const X = w / 2, Y = h / 2; bump(-X, -Y, X, -Y, n[0]); bump(X, -Y, X, Y, n[1]); bump(X, Y, -X, Y, n[0]); bump(-X, Y, -X, -Y, n[1]);
    const s = new THREE.Shape(pts), a = X - .13, b = Y - .13, q = .07, H = new THREE.Path(); H.moveTo(-a + q, -b); H.lineTo(a - q, -b); H.quadraticCurveTo(a, -b, a, -b + q); H.lineTo(a, b - q); H.quadraticCurveTo(a, b, a - q, b); H.lineTo(-a + q, b); H.quadraticCurveTo(-a, b, -a, b - q); H.lineTo(-a, -b + q); H.quadraticCurveTo(-a, -b, -a + q, -b); s.holes.push(H);
    const up = new THREE.Group(); up.rotation.x = -.3; up.position.y = .06; frame.add(up);
    add(new THREE.ExtrudeGeometry(s, {depth: .05, bevelEnabled: true, bevelSize: .022, bevelThickness: .03, bevelSegments: 4, curveSegments: 6}), PHY('#fffaf4', {roughness: .3, clearcoat: .7, clearcoatRoughness: .25, envMapIntensity: .35}, .25, .5), 0, Y + .1, 0, up);
    add(new THREE.PlaneGeometry(a * 2 + .1, b * 2 + .1), glassy, 0, Y + .1, .03, up);
    for (const [w, h, x, y] of [[a * 2, .03, 0, -b], [a * 2, .03, 0, b], [.03, b * 2, -a, 0], [.03, b * 2, a, 0]]) box(w, h, .03, brass, x, Y + .1 + y, .085, up);
    const leg = box(.5, 1.5, .05, '#e9e2d6', 0, .72, -.8, frame); leg.rotation.x = .32;
  }

  /* 水杯（牛奶） */
  { const g = group(2.65, TOP, 1.85), sway = spring(190, 5, a => { g.rotation.set(a * .5, 0, a); shadow(); }); thing([[2.65, TOP + .6, 1.85, .75]], () => sway(1.6)); lathe([[0, .07], [.35, .07], [.4, .86]], mat('#fffaf0', .3), 0, 0, 0, g); add(new THREE.CircleGeometry(.4, 32), mat('#fff3df', .3), 0, .86, 0, g).rotation.x = -PI / 2; clear(lathe([[0, 0], [.4, 0], [.42, .08], [.48, 1.25]], glass, 0, 0, 0, g));
    for (const [r2, y, k] of [[.48, 1.25, .028], [.4, .87, .016], [.4, .03, .03]]) add(new THREE.TorusGeometry(r2, k, 8, 36), fine({color: '#f7fdff'}), 0, y, 0, g).rotation.x = PI / 2; }
  seed = -1293219425;   // 后面的盆栽、藤、树影还照原来的随机数摆
  await rest();
  /* 窗台的盆栽 */
  const pot = (x, y, z, s, c = '#d98f68') => { lathe([[0, 0], [.5 * s, 0], [.66 * s, 1.0 * s], [.76 * s, 1.0 * s], [.76 * s, 1.25 * s], [.62 * s, 1.25 * s], [.6 * s, 1.1 * s], [0, 1.1 * s]], c === '#d98f68' ? clay : PHY(c, {roughness: .25, clearcoat: .9, clearcoatRoughness: .1, envMapIntensity: .5}, .1, .4), x, y, z); add(new THREE.CircleGeometry(.6 * s, 24), PHY('#7a5a47', {roughness: 1}, 2.4, 2), x, y + 1.12 * s, z).rotation.x = -PI / 2; add(new THREE.TorusGeometry(.665 * s, .02, 6, 32), mat('#ffffff', .5, {transparent: true, opacity: .45}), x, y + .8 * s, z).rotation.x = PI / 2; return V(x, y + 1.1 * s, z); };
  // 这盆能换成花店里插好的那瓶（一张图立在同一个地方）；原来的盆和花只是藏起来
  const was0 = scene.children.length, mine = group(-1.1, W.y0 + .06, .8), mineM = new THREE.MeshBasicMaterial({transparent: true, alphaTest: .04, side: THREE.DoubleSide, toneMapped: false}), mineP = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mineM); mine.add(mineP); mine.visible = false; mineP.castShadow = true; mineP.rotation.x = -.16; let potted;
  { const p = pot(-1.1, W.y0 + .06, .8, .66), [g, n] = plant(p); blades(p, 14, 1.5, .5, G2, 1.4); for (let i = 0; i < 6; i++){ const q = p.clone().add(V(R(-.8, .8), R(1.2, 2.1), R(-.1, .5))); tube([p, q], .025, '#6b9c5c', n); flower(q, V(R(-.4, .4), .3, 1), .62, ['#fff', '#fdf3ff', '#e9e2fb']); }
    grow(n); const sway = spring(95, 2.4, a => { g.rotation.set(a * .35, 0, a); mine.rotation.z = a * .4; shadow(); }); thing([[-1.1, 12.7, 1.1, 1.15], [-1.1, 10.9, .8, .6]], () => sway(1.7)); potted = scene.children.slice(was0 + 1); }
  const setVase = im => { potted.forEach(o => { o.visible = !im; }); mine.visible = !!im; mineM.map?.dispose(); mineM.map = null; if (!im) return;
    const k = Math.min(4.4 / im.height, 3.2 / im.width); mineP.scale.set(im.width * k, im.height * k, 1); mineP.position.y = im.height * k / 2; mineM.map = tex(im.width, im.height, x => x.drawImage(im, 0, 0)); mineM.needsUpdate = true; };
  setVase(look.vase);
  { const p = pot(.75, W.y0 + .06, .8, .52, '#e6e9f2'), [g, n] = plant(p); blades(p, 20, 1.15, .3, G1, 1.6); grow(n); const sway = spring(170, 3.2, a => { g.rotation.set(-a * .3, 0, a); shadow(); }); thing([[.75, 11.5, .8, .65], [.75, 10.6, .8, .5]], () => sway(3)); }
  seed = -67429585;
  /* 窗顶垂下来的藤 */
  const ivy = new THREE.Group(); scene.add(ivy); ivy.matrixAutoUpdate = false;
  for (let i = 0; i < 14; i++){ const u = i / 13, x = W.x0 + .3 + u * (ww - .6), e = Math.abs(u * 2 - 1); vine(V(x, 20.6, -1.1), .6 + e ** 2.2 * 5.6 + R(1.2), 0, .46, 'vine', ivy); }
  grow(ivy); { const sway = spring(13, 1.1, a => { ivy.matrix.set(1, -a, 0, a * 20.6, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); ivy.matrixWorldNeedsUpdate = true; });   // 越往下荡得越开
    thing([[-2.8, 18.4, -1, 1.1], [-2.9, 16.4, -1, .8], [-1.3, 19.3, -1, .9], [1.4, 19.5, -1, .8], [3, 18.6, -1, 1.1], [3.4, 16.6, -1, .8]], () => sway(.22)); }


  await rest();
  let live = null;
  /* ── 窗台上的小鸟：一层一层往外叠的绒毛 ── */
  const furM = (len, dens, n) => { const m = new THREE.MeshLambertMaterial({vertexColors: true, emissive: '#8a6238', emissiveIntensity: .3}); m.onBeforeCompile = s => { s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fl; varying float vL; varying vec3 vO; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n vL=float(gl_InstanceID)/${n - 1}.; vO=position; transformed+=normalize(normal+vec3(sin(uT*1.7+position.y*6.)*.12,-.55,0.)*vL)*vL*fl*${len};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL; varying vec3 vO;\n' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>\n { vec3 p=vO*${dens}.; float w=n3(p)*.7+n3(p*2.3+5.)*.3; if(vL>.01&&w<.2+vL*.52) discard; diffuseColor.rgb*=.86+vL*.24+(w-.5)*.2; }`).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=0.;'); }; m.customProgramCacheKey = () => 'fur' + len + dens; return m; };
  const FUR = 18, longFur = furM('.17', 34, FUR), wingFur = furM('.07', 36, FUR);
  // 一团毛：椭球捏一下形状，每个点有自己的颜色和毛长
  const fluff = (rx, ry, rz, m, look, p, x, y, z, bend) => { const g = new THREE.SphereGeometry(1, 48, 32), q = g.attributes.position, c = new Float32Array(q.count * 3), fl = new Float32Array(q.count), k = new THREE.Color();
    for (let i = 0; i < q.count; i++){ const d = V(q.getX(i), q.getY(i), q.getZ(i)), [col, l] = look(d); k.set(col); k.toArray(c, i * 3); fl[i] = l; d.set(d.x * rx, d.y * ry, d.z * rz); bend && bend(d); q.setXYZ(i, d.x, d.y, d.z); }
    g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('fl', new THREE.BufferAttribute(fl, 1));
    const o = new THREE.InstancedMesh(g, m, FUR), I = new THREE.Matrix4(); for (let i = 0; i < FUR; i++) o.setMatrixAt(i, I); o.position.set(x, y, z); o.castShadow = true; o.frustumCulled = false; p.add(o); return o; };
  const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
  const bird = group(3.3, W.y0 + .08, .85, -.32); bird.scale.setScalar(.98); {
    const YEL = '#ffd985', PALE = '#fff6e2', FLOOR = -.1, torso = new THREE.Group(), head = new THREE.Group(); bird.add(torso); torso.add(head); torso.position.y = FLOOR;
    const feet = new THREE.Group(); bird.add(feet); const foot = fine({color: '#f0935a'}); for (const s of [-1, 1]) for (const a of [-.45, 0, .45]){ const o = add(new THREE.CapsuleGeometry(.026, .13, 4, 8), foot, s * .17 + Math.sin(a) * .08, .03, .36 + Math.cos(a) * .08, feet); o.rotation.set(PI / 2, 0, -a); }
    fluff(.45, .42, .46, longFur, d => [mix(YEL, PALE, (d.z * .9 - d.y * .5 + .1) * 1.5), .85 + .15 * Math.abs(d.x)], torso, 0, .5, 0);
    fluff(.13, .05, .34, wingFur, d => ['#f3bd62', 1], torso, 0, .42, -.56).rotation.x = .35;
    head.position.set(0, .82, .08);
    const spots = [V(-.44, .12, .88), V(.44, .12, .88), V(0, -.06, 1)].map(v => v.normalize()), cheeks = [V(-.68, -.22, .7), V(.68, -.22, .7)].map(v => v.normalize());
    fluff(.38, .355, .37, longFur, d => { const n = Math.min(...spots.map(v => v.distanceTo(d))), c = Math.min(...cheeks.map(v => v.distanceTo(d))); return [mix(mix(YEL, PALE, (d.z - .35 - d.y * .75) * 1.8), '#ff9c86', (.36 - c) * 4.2), Math.min(1, .16 + Math.max(0, n - .14) * 1.7) * .85]; }, head, 0, .16, 0);
    const jet = fine({color: '#2b2130', roughness: .12, clearcoat: 1, envMapIntensity: .7}), white = new THREE.MeshBasicMaterial({color: '#ffffff'}), eyes = [], lids = [];
    for (const v of spots.slice(0, 2)){ const e = new THREE.Group(); e.position.set(v.x * .385, v.y * .36 + .16, v.z * .375); head.add(e); eyes.push(e); add(new THREE.SphereGeometry(.062, 20, 14), jet, 0, 0, 0, e); const w = add(new THREE.SphereGeometry(.019, 10, 8), white, -.018, .032, .05, e); w.castShadow = w.receiveShadow = false;
      const lid = add(new THREE.TorusGeometry(.055, .015, 8, 16, PI), mat('#4a3438', .2), v.x * .4, v.y * .36 + .185, v.z * .39, head); lid.rotation.set(0, v.x * .9, PI); lid.visible = false; lids.push(lid); }
    const beak = fine({color: '#f58a4b'}); for (const [y, h, r] of [[.15, .17, .075], [.115, .13, .058]]){ const o = add(new THREE.ConeGeometry(r, h, 14), beak, 0, y, .4, head); o.rotation.x = PI / 2 + .12; o.scale.z = .62; }
    for (const [a, l] of [[-.5, .15], [0, .2], [.5, .14]]){ const o = add(new THREE.ConeGeometry(.028, l, 6), mat('#ffd985', .4), Math.sin(a) * .06, .57, -.02, head); o.rotation.set(-.35, 0, -a); }
    const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * .43, .68, -.02); torso.add(w); fluff(.085, .29, .23, wingFur, d => [mix('#ffd07a', '#eda652', -d.y * .9), 1], w, s * .03, -.2, -.03, d => { const t = Math.max(0, -d.y / .29); d.z = d.z * (1 - t * .45) - t * t * .12; }); w.rotation.z = s * .16; return w; });
    // 平时：喘气、眨眼、偶尔转转头
    let wait = 2.5, look = 0, up = 0, nap = night ? 1 : 0, to = 0, blink = 0, tilt = 0, nth = 0; const bell = t => Math.min(1, t / .14, (1 - t) / .2), ease = t => t * t * (3 - 2 * t);
    const nod = act(1.5, t => { tilt = ease(Math.max(0, bell(t))); shadow(); });
    const flap = act(1.05, t => { const up = Math.sin(PI * t), beat = Math.sin(t * PI * 11); torso.position.y = FLOOR + up * .34; torso.rotation.x = -up * .1; feet.position.set(0, up * .3, -up * .12); const open = Math.min(1, t / .1, (1 - t) / .16); wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (.16 + Math.max(0, open) * (1.35 + beat * .75)); }); shadow(); });
    // 夜里打瞌睡：闭着眼、头缩进毛里；点它会醒一会儿
    live = dt => { up = Math.max(0, up - dt); const doze = dark && !up; nap += ((doze ? 1 : 0) - nap) * Math.min(1, dt * (doze ? 2.2 : 12)); if (!still){ if ((wait -= dt) < 0){ wait = 1.6 + Math.random() * 3; blink = .16; to = Math.random() < .5 ? 0 : Math.random() * 1.1 - .6; } torso.scale.set(1, 1 + Math.sin(uT.value * (2.6 - nap * 1.3)) * (.012 + nap * .014) - nap * .05, 1); }
      blink = Math.max(0, blink - dt); const shut = blink > 0 || nap > .5; eyes.forEach((e, i) => { e.visible = !shut; lids[i].visible = shut; }); look += (to - look) * Math.min(1, dt * 9); head.rotation.set(-.3 + nap * .2, look * (1 - tilt) * (1 - nap), tilt * .55 + nap * .1); head.position.y = .82 - nap * .07; }; live(0);
    thing([[3.3, W.y0 + .75, .85, .85]], () => { up = 7; if ((nth % 2 ? flap : nod)()) nth++; });
  }

  /* ── 夜里才有的：窗外的萤火虫 ── */
  const spark = tex(64, 64, x => { const k = x.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(.25, 'rgba(255,255,255,.55)'); k.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = k; x.fillRect(0, 0, 64, 64); });
  const flies = own(63, () => Array.from({length: 11}, () => { const f = new THREE.Sprite(new THREE.SpriteMaterial({map: spark, color: '#ffe48a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0})); f.home = [R(-5, 6), R(3.2, 8.5), R(-9, -5), R(9), R(.5, 1.1)]; f.scale.setScalar(R(.28, .5)); scene.add(f); return f; }));
  const own0 = []; scene.traverse(o => { const m = o.material; if (m && m.emissiveIntensity && m.emissive.getHex() && !own0.some(a => a[0] === m)) own0.push([m, m.emissiveIntensity]); });
  const env0 = glossy.map(m => [m, m.envMapIntensity]), C = c => new THREE.Color(c), white = C('#ffffff');
  const pairs = [[sun, '#fff0d2', '#a8c0ff', 3.1, 1.25], [hemi, '#e6eeff', '#6f88da', 2.95, .95], [fill, '#fff0e4', '#8aa0e8', .55, .12]].map(([l, a, b, i, j]) => [l, C(a), C(b), i, j]), g0 = C('#c9d7f4'), g1 = C('#3a4a8c'), bedN = C('#4a6cba'), mineD = C('#e9e9f0'), mineN = C('#dca98c');
  const dusk = k => { for (const [l, a, b, i, j] of pairs){ l.color.lerpColors(a, b, k); l.intensity = i + (j - i) * k; } hemi.groundColor.lerpColors(g0, g1, k); seaM.uniforms.n.value = k; mineM.color.lerpColors(mineD, mineN, k); bedM.color.lerpColors(white, bedN, k);
    own0.forEach(([m, e]) => { m.emissiveIntensity = e * (1 - k * .82); }); env0.forEach(([m, e]) => { m.envMapIntensity = e * (1 - k * .72); }); glass.uniforms.day.value = 1 - k * .5; flies.forEach(o => { o.visible = k > 0; }); was = ''; glow(0); };
  const night2 = () => { if (!nk) return; const t = uT.value; flies.forEach(f => { const [x, y, z, p, v] = f.home; f.position.set(x + Math.sin(t * .31 * v + p) * 1.3, y + Math.sin(t * .43 * v + p * 2) * .8, z); f.material.opacity = nk * Math.max(0, Math.sin(t * 1.1 * v + p * 3)) * .95; }); };

  await rest();
  /* ── 出图：场景画进 rt，再压上贴桌的暗影、调色 ── */
  const rt = new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: 4}), cam = new THREE.PerspectiveCamera(45, 1, 1, 90), gtao = new GTAOPass(scene, cam, 4, 4);
  gtao.output = GTAOPass.OUTPUT.Off; gtao.updateGtaoMaterial({radius: .8, distanceExponent: 1.4, thickness: 1.1, scale: 1.15, samples: 12}); gtao.updatePdMaterial({lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12});
  gtao.overrideVisibility = function(){ this.scene.traverse(o => { this._visibilityCache.set(o, o.visible); if (o.isInstancedMesh || o.material && (o.material.transparent || o.material.colorWrite === false)) o.visible = false; }); };
  const out = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {t: {value: rt.texture}, ao: {value: gtao.pdRenderTarget.texture}, px: {value: new THREE.Vector2()}, s: {value: 1}}, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D t, ao; uniform vec2 px; uniform float s; varying vec2 v; float rn(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
      vec3 g(vec2 p){vec4 k=texture2D(t,p); vec3 c=max(k.rgb,0.); c*=1.-(1.-texture2D(ao,p).r)*k.a*vec3(1.,.86,.62); c=c/(1.+max(vec3(0.),c-.72)*.55); return pow(clamp(c,0.,1.),vec3(1./2.2));}
      void main(){ vec3 c=g(v),b=vec3(0.),hi=vec3(0.); for(int i=0;i<8;i++){float a=float(i)*.785; vec2 d=vec2(cos(a),sin(a)); b+=g(v+d*px*s*1.1); vec3 k=g(v+d*px*s*11.); hi+=smoothstep(.86,1.,k)*k;} b/=8.;hi/=8.; c+=(c-b)*.35; c+=hi*.075; c+=(rn(v/px)-.5)*.014; float l=dot(c,vec3(.3,.59,.11)); gl_FragColor=vec4(mix(vec3(l),c,1.16),1.); }`});
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), out), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);

  /* ── 镜头：坐在桌前，低头是手帐，抬眼是海 ── */
  let zoom = 0, goal = 0, W0 = 0, H0 = 0, active = false, dpr = Math.min(win.dpr || 1, 2), dirty = true;
  renderer.shadowMap.autoUpdate = false;
  const touch = () => { dirty = renderer.shadowMap.needsUpdate = true; };
  touch(); canvas.addEventListener('webglcontextrestored', () => { touch(); tell('back'); }); canvas.addEventListener('webglcontextlost', () => tell('lost'));
  const size = () => {
    const { w, h } = win;
    if (w === W0 && h === H0) return;
    W0 = w; H0 = h; dirty = true; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    const pw = canvas.width, ph = canvas.height;
    rt.setSize(pw, ph); gtao.setSize(pw >> 1, ph >> 1); out.uniforms.px.value.set(1 / pw, 1 / ph); out.uniforms.s.value = dpr;
  };
  const pose = () => { const e = zoom * zoom * (3 - 2 * zoom), a = W0 / H0, zd = Math.max(4.7 / a, 9) / .728;
    cam.position.set(0, 22.2, 16.7).lerp(V(JP.x, TOP + zd * .866, JP.z + zd * .5), e); cam.rotation.x = -.6 - .445 * e; cam.fov = 360 / PI * Math.atan(Math.max(.466, .212 / a)) * (1 - e) + 40 * e; cam.aspect = a; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  const draw = () => {
    size(); pose(); night2();
    renderer.setRenderTarget(rt); renderer.render(scene, cam);
    if (dirty){ gtao.render(renderer); dirty = false; }   // 要在正式画完之后：算它时会先藏起叶子和窗框，影子不能在那时候算
    renderer.setRenderTarget(null); renderer.render(qs, qc);
  };
  const ray = new THREE.Raycaster(), aim = (x, y) => { ray.setFromCamera(new THREE.Vector2(x / W0 * 2 - 1, 1 - y / H0 * 2), cam); return ray; };
  const onBook = (x, y) => { const { origin: o, direction: d } = aim(x, y).ray, k = (TOP - o.y) / d.y; return Math.abs(o.x + d.x * k - JP.x) < 2.6 && Math.abs(o.z + d.z * k - JP.z) < 2.1; };
  const onFrame = (x, y) => aim(x, y).intersectObject(frame, true).length > 0;
  // 换本：合上（0～.45）→ 换封面、照片 → 翻开（.55～1）
  let flip = null;
  const turn = dt => {
    flip.t = Math.min(1, flip.t + dt / 1.1); const t = flip.t, k = t < .45 ? t / .45 : t > .55 ? (1 - t) / .45 : 1;
    half.rotation.z = -PI * .985 * (k * k * (3 - 2 * k)); touch();
    if (t >= .45 && flip.c){ setLook(flip.c); flip.c = null; }
    if (t === 1) flip = null;
  };
  let wag = 0;
  let raf = 0, last = 0, slow = 0, seen = 0;
  const loop = t => {
    raf = requestAnimationFrame(loop);
    if (t - last < 30) return;
    const gap = t - last, dt = Math.min(.1, gap / 1000); last = t;
    // 手机带不动就把画面调粗一档：连着 30 帧平均超过 45 毫秒（点东西正动着的那几秒不算）
    if (dpr > 1 && gap < 500 && !acts.size && !springs.some(o => o.a || o.v) && ++seen){ slow += gap; if (seen === 30){ if (slow > 1350){ dpr = Math.max(1, dpr - .3); W0 = 0; } seen = slow = 0; } }
    if (!still) uT.value += dt;
    if (flip) turn(dt);
    if (nk !== (dark ? 1 : 0)){ nk = Math.max(0, Math.min(1, nk + (dark ? dt : -dt) / 1.1)); dusk(nk); }
    glow(dt); live(dt); springs.forEach(o => o.step(dt)); acts.forEach(o => o.step(dt));
    if (wag > 0){ wag = Math.max(0, wag - dt); frame.rotation.z = Math.sin(wag * 16) * .05 * wag; touch(); }
    if (zoom !== goal){ dirty = true; zoom += Math.sign(goal - zoom) * Math.min(Math.abs(goal - zoom), dt / .9); if (zoom === 1) tell('arrived'); }
    draw();
  };
  // 图一张一张送进显卡、着色器在后台编译，都好了才画第一帧
  const pics = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) if (m) for (const k of ['map', 'bumpMap']) m[k] && pics.add(m[k]); });
  pics.add(water); for (const t of pics){ renderer.initTexture(t); await rest(); }
  renderer.setRenderTarget(rt); await Promise.race([renderer.compileAsync(scene, cam), new Promise(r => setTimeout(r, 6000))]); renderer.setRenderTarget(null);
  dusk(nk); size(); pose(); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); await rest(); draw();   // 影子和贴桌暗影分两次算
  // 有的手机画不出来也不报错，只是一片黑：看一眼正中间那个点
  const gl = renderer.getContext(), dot = new Uint8Array(4); gl.readPixels(canvas.width >> 1, canvas.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
  if (!(dot[0] + dot[1] + dot[2])) throw new Error('这台手机画不出 3D');
  // 点得不准也算：离手指那条线最近的一个
  const poke = (x, y) => { const { ray: l } = aim(x, y); let best = 1, hit = null; for (const o of things) for (const [a, b, c, r] of o.balls){ const d = Math.sqrt(l.distanceSqToPoint(V(a, b, c))) / r; if (d < best){ best = d; hit = o; } } hit && hit.fn(); return hit ? hit.name : ''; };
  return {
    /** 回到没推近的样子，先画一帧（还没动，等 run） */
    play: () => { zoom = goal = 0; dirty = true; draw(); tell('shown'); },
    /** 动 / 停着不画（被别的页面盖住、手机收起来） */
    run: on => { if (on === active) return; active = on; cancelAnimationFrame(raf); last = 0; if (on) raf = requestAnimationFrame(loop); },
    fit: (w, h) => { win.w = w; win.h = h; if (!active) draw(); },
    /** 换白天 / 夜里；fast 是直接换，不慢慢变 */
    setNight: (on, fast) => { if (on === dark) return; dark = lit = on; if (fast || still){ nk = on ? 1 : 0; dusk(nk); glow(1); } },
    /** 点了这里：'frame' 相框、'book' 手帐、'pen' 笔、'thing' 小东西（自己会动一下）、'' 什么都没点到 */
    tap: (x, y) => (onFrame(x, y) ? 'frame' : poke(x, y) || (onBook(x, y) ? 'book' : '')),
    /** 换一本：{ cover 封面色, deco 页上小花胶带的四个颜色, img 头像, name 名字, col 没头像时的底色 }；fast 是直接换，不翻 */
    setBook: (c, fast) => { if (fast || still){ flip = null; half.rotation.z = 0; setLook(c); touch(); } else flip = {t: flip ? Math.min(flip.t, 1 - flip.t, .45) : 0, c}; },
    /** 窗台上那盆换成花店插好的那瓶（一张图）；不给就换回原来的 */
    setVase: im => { setVase(im); touch(); },
    wag: () => { if (!still) wag = 1.2; },
    /** 推近手帐，到了会说 'arrived' */
    zoomIn: () => { goal = 1; },
    zoomOut: () => { goal = 0; },
    stop: () => { cancelAnimationFrame(raf); gtao.dispose(); rt.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
