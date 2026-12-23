// GPU 程序化 PBR 贴图：每种材质用一段 GLSL 描述颜色 / 高度 / 粗糙度，渲染到可平铺贴图（反照率 + 法线 + 粗糙度）
import * as THREE from 'three';
const LIB = /* glsl */`
precision highp float; varying vec2 vUv; uniform float uSize, uM, uBump; uniform int uMode; out vec4 o;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){return vec2(h21(p),h21(p+71.7));}
// 周期噪声：p 以 per 为周期
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 #define W(a) h21(mod(i+a,per))
 return mix(mix(W(vec2(0,0)),W(vec2(1,0)),f.x),mix(W(vec2(0,1)),W(vec2(1,1)),f.x),f.y);}
float fb(vec2 uv,float f){float s=0.,a=.5,n=0.;for(int i=0;i<6;i++){s+=a*vn(uv*f+float(i)*0.,vec2(f));n+=a;a*=.5;f*=2.;}return s/n;}
float fb2(vec2 uv,vec2 f){float s=0.,a=.5,n=0.;for(int i=0;i<5;i++){s+=a*vn(uv*f,f);n+=a;a*=.5;f*=2.;}return s/n;}
// 砌缝：n = (每行块数, 行数)，返回 (距缝距离[0..], 块随机数)
vec3 ash(vec2 uv,vec2 n,float bond){float r=floor(uv.y*n.y);float off=mod(r,2.)*bond+h21(vec2(r,3.))*.18*step(.01,bond);float x=uv.x*n.x+off;float c=floor(x);float id=h21(vec2(mod(c,n.x),r));vec2 f=vec2(x-c,uv.y*n.y-r);vec2 e=min(f,1.-f)/n*uM;return vec3(min(e.x,e.y),id,f.y);}
vec4 vor(vec2 p,float per){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per);vec2 q=g+.15+.7*h22(c)-f;float d=dot(q,q);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),h21(id),h21(id+9.));}
void surf(vec2 uv,out vec3 c,out float h,out float r);
void main(){vec3 c;float h,r;surf(vUv,c,h,r);
 if(uMode==0){o=vec4(max(c,0.),1.);return;}
 float e=1./uSize;vec3 cc;float hx,hy,q;surf(vUv+vec2(e,0),cc,hx,q);surf(vUv+vec2(0,e),cc,hy,q);
 vec3 n=normalize(vec3(-(hx-h)*uBump/(e*uM),-(hy-h)*uBump/(e*uM),1.));
 if(uMode==1)o=vec4(n*.5+.5,1.);else o=vec4(h,clamp(r,.03,1.),0.,1.);}`;
// 每个 surf：uv∈[0,1]，uM = 该贴图覆盖的米数，h 单位约为“米 / uBump”
const S = {
  travertine: { m: 4.8, size: 1024, bump: 0.05, g: `vec3 a=ash(uv,vec2(3.,8.),.5);float n=fb(uv,6.),st=fb2(uv+vec2(0,n*.02),vec2(4.,40.)),p=vn(uv*vec2(90.,220.),vec2(90.,220.)),big=fb(uv+.37,3.);
    float hole=smoothstep(.74,.9,p)*smoothstep(.45,.7,st+.15);float jt=smoothstep(.0,.030,a.x);float ch=smoothstep(.0,.07,a.x);
    c=mix(vec3(.50,.40,.27),vec3(.80,.72,.57),st*.75+n*.35);c*=.86+.20*a.y;c=mix(c,vec3(.62,.50,.34),smoothstep(.55,.8,big)*.45);c*=mix(.30,1.,jt);c*=1.-hole*.55;h=jt*.35+ch*.15+n*.18+a.y*.10-hole*.35+st*.08;r=.86-.1*st+hole*.1;` },
  travertine_smooth: { m: 3, size: 1024, bump: 0.02, g: `float n=fb(uv,5.),st=fb2(uv+vec2(0,n*.03),vec2(3.,30.)),p=vn(uv*vec2(70.,170.),vec2(70.,170.));float hole=smoothstep(.78,.92,p)*smoothstep(.45,.7,st+.1);c=mix(vec3(.60,.50,.36),vec3(.86,.79,.66),st*.6+n*.45);c*=1.-hole*.5;h=n*.35+st*.2-hole*.7;r=.72-.12*st;` },
  marble: { m: 3.2, size: 1024, bump: 0.004, g: `vec2 w=vec2(fb(uv,3.),fb(uv+.5,3.));float v=fb(uv+w*.35,4.);float v1=pow(1.-abs(v*2.-1.),14.);float v2=pow(1.-abs(fb(uv+w*.22+.3,7.)*2.-1.),18.);c=mix(vec3(.84,.81,.76),vec3(.93,.91,.87),w.x);c=mix(c,vec3(.46,.46,.49),v1*.62+v2*.28);h=.5;r=.30+.14*w.y;` },
  colored_marble: { m: 2.4, size: 1024, bump: 0.004, g: `vec2 w=vec2(fb(uv,3.),fb(uv+.5,4.));float v=fb(uv+w*.4,5.);float v1=pow(1.-abs(v*2.-1.),9.);c=mix(vec3(.80,.52,.20),vec3(.90,.70,.38),w.x);c=mix(c,vec3(.36,.10,.09),v1*.75);h=.5;r=.24+.12*w.y;` },
  porphyry: { m: 1.6, size: 512, bump: 0.003, g: `vec4 a=vor(uv*70.,70.);float n=fb(uv,5.);c=mix(vec3(.20,.035,.045),vec3(.30,.07,.075),n);c=mix(c,vec3(.72,.55,.50),smoothstep(.20,.12,a.x)*step(.5,a.z));h=.5;r=.22+.1*n;` },
  verde: { m: 2.0, size: 512, bump: 0.003, g: `vec2 w=vec2(fb(uv,4.),fb(uv+.5,4.));float v=pow(1.-abs(fb(uv+w*.4,6.)*2.-1.),8.);c=mix(vec3(.035,.13,.075),vec3(.09,.24,.14),w.x);c=mix(c,vec3(.58,.66,.55),v*.5);h=.5;r=.22+.1*w.y;` },
  brick: { m: 2.4, size: 1024, bump: 0.03, g: `vec3 a=ash(uv,vec2(8.,48.),.5);float n=fb(uv,8.);float j=smoothstep(.003,.009,a.x);c=mix(vec3(.36,.13,.075),vec3(.62,.29,.16),a.y*.8+n*.3);c=mix(vec3(.50,.45,.37)*(.7+.5*n),c,j);h=j*.6+a.y*.2+n*.25;r=.92;` },
  tuff: { m: 4.8, size: 1024, bump: 0.06, g: `vec3 a=ash(uv,vec2(3.,8.),.5);float n=fb(uv,7.),p=fb(uv+.2,40.);float j=smoothstep(.0,.035,a.x);c=mix(vec3(.24,.19,.13),vec3(.47,.39,.28),n*.8+a.y*.3)*(.8+.4*p);c*=mix(.35,1.,j);h=j*.4+n*.3+p*.25+a.y*.12;r=.95;` },
  stucco: { m: 4, size: 512, bump: 0.02, g: `float n=fb(uv,4.),p=fb(uv+.3,24.);c=mix(vec3(.70,.60,.46),vec3(.86,.79,.66),n)*(.9+.2*p);h=n*.4+p*.4;r=.92;` },
  sand: { m: 6, size: 1024, bump: 0.03, g: `float n=fb(uv,5.),g=vn(uv*512.,vec2(512.)),g2=vn(uv*230.+.5,vec2(230.)),p=fb(uv+.4,28.);vec4 v=vor(uv*46.,46.);float peb=smoothstep(.16,.08,v.x)*step(.86,v.z);c=mix(vec3(.39,.245,.118),vec3(.56,.372,.188),n*.7+p*.4);c*=.80+.26*g+.14*g2;c=mix(c,vec3(.42,.33,.24),peb*.8);h=n*.45+p*.30+g*.10+g2*.05+peb*.30;r=.95-.12*peb;` },
  wood: { m: 2.4, size: 1024, bump: 0.03, g: `float pl=uv.y*8.,k=floor(pl),f=pl-k,q=h21(vec2(k,2.));float w=fb2(uv+vec2(q,q*.7),vec2(3.,60.)),g=fb2(uv+vec2(q*2.,0.),vec2(6.,180.));float e=smoothstep(.0,.035,min(f,1.-f));float ring=.5+.5*sin((w*7.+f*3.)*6.283);c=mix(vec3(.20,.105,.05),vec3(.46,.28,.15),w*.7+ring*.25)*(.75+.5*q)*(.75+.5*g);c*=mix(.25,1.,e);h=e*.5+g*.25+ring*.08+q*.1;r=.70+.2*g;` },
  seat: { m: 3.6, size: 1024, bump: 0.025, g: `vec3 a=ash(uv,vec2(3.,1.),0.);float n=fb(uv,7.),st=fb(uv+.3,22.);float j=smoothstep(.0,.018,min(fract(uv.x*3.),1.-fract(uv.x*3.))*1.2);c=mix(vec3(.50,.42,.30),vec3(.76,.68,.54),n*.7+st*.4);c*=mix(.45,1.,j);h=j*.3+n*.3+st*.25;r=.82;` },
  paving: { m: 6, size: 1024, bump: 0.03, g: `vec3 a=ash(uv,vec2(4.,6.),.5);float n=fb(uv,6.),p=fb(uv+.6,40.);float j=smoothstep(.004,.03,a.x);c=mix(vec3(.42,.35,.25),vec3(.68,.60,.47),n*.6+a.y*.45)*(.85+.3*p);c*=mix(.38,1.,j);h=j*.5+n*.2+p*.12+a.y*.1;r=.80-.1*a.y;` },
  basalt: { m: 5, size: 1024, bump: 0.06, g: `vec4 v=vor(uv*8.,8.);float e=smoothstep(.03,.14,v.y-v.x),n=fb(uv,14.);c=mix(vec3(.065,.06,.058),vec3(.17,.16,.155),n*.7+v.z*.4);c=mix(vec3(.20,.16,.11)*n,c,e);h=e*.6+n*.15-v.x*.15;r=.62+.25*(1.-e);` },
  ground: { m: 26, size: 1024, bump: 0.10, g: `float n=fb(uv,4.),p=fb(uv+.3,30.),g=fb(uv+.7,90.);c=mix(vec3(.36,.28,.16),vec3(.52,.42,.26),n*.8+p*.3);float gr=smoothstep(.45,.80,p*.6+n*.5)*.5;c=mix(c,mix(vec3(.15,.18,.055),vec3(.30,.30,.10),g),gr);h=n*.2+p*.4+g*.3*gr;r=.97;` },
  roof: { m: 3, size: 1024, bump: 0.10, g: `vec2 q=uv*vec2(10.,7.);float x=fract(q.x),y=fract(q.y),id=h21(floor(q));float im=sqrt(max(0.,1.-pow((x-.5)/.21,2.)));float n=fb(uv,9.);c=mix(vec3(.40,.15,.075),vec3(.66,.32,.17),id*.7+n*.4);c*=mix(.55,1.05,max(im,.5-.3*y))*mix(.45,1.,smoothstep(0.,.10,y));h=im*.8+(1.-y)*.25+n*.1;r=.85;` },
  tile_floor: { m: 3, size: 512, bump: 0.02, g: `vec3 a=ash(uv,vec2(10.,20.),.5);float n=fb(uv,8.);float j=smoothstep(.002,.012,a.x);c=mix(vec3(.34,.20,.13),vec3(.54,.36,.25),a.y*.7+n*.4)*mix(.45,1.,j);h=j*.5+n*.2;r=.85;` },
  fresco: { m: 5, size: 1024, bump: 0.01, g: `float n=fb(uv,5.),p=fb(uv+.4,30.);c=mix(vec3(.34,.045,.030),vec3(.50,.09,.055),n)*(.85+.3*p);float fl=smoothstep(.70,.78,fb(uv+.1,12.));c=mix(c,vec3(.66,.56,.44),fl*.8);h=.5-fl*.5+p*.1;r=.75;` },
};
let R = null, scene, cam, quad;
const RTS = new Map();
export function initPBR(renderer) { R = renderer; scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad); }
export function pbrSet(name) {
  if (RTS.has(name)) return RTS.get(name);
  const d = S[name]; if (!d || !R) return null;
  const mk = (srgb) => { const rt = new THREE.WebGLRenderTarget(d.size, d.size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, anisotropy: 12, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace }); return rt; };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uSize: { value: d.size }, uM: { value: d.m }, uBump: { value: d.bump }, uMode: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LIB.replace('out vec4 o;', 'layout(location=0) out vec4 o;') + `\nvoid surf(vec2 uv,out vec3 c,out float h,out float r){uv=fract(uv);${d.g}}`, depthTest: false, depthWrite: false });
  quad.material = m; const prev = R.getRenderTarget(), out = { m: d.m }; const ac = R.autoClear; R.autoClear = true;
  ['map', 'normalMap', 'roughnessMap'].forEach((k, i) => { const rt = mk(i === 0); m.uniforms.uMode.value = i; R.setRenderTarget(rt); R.render(scene, cam); out[k] = rt.texture; });
  R.setRenderTarget(prev); R.autoClear = ac; m.dispose(); RTS.set(name, out); return out;
}
