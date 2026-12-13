// The fleurdelisa.dev landing scene: a still, pastel anime-style pergola walkway
// lined with glass hydrangea wind chimes (hanafurin). It renders once, redraws on
// resize or theme change, and animates only while an occasional breeze passes.
// Ported from a standalone prototype, so it is plain JavaScript written densely.
import * as THREE from "three";

// Keep colors as authored: the shaders treat hex values as display colors.
THREE.ColorManagement.enabled = false;

/**
 * Draw the scene into four stacked canvases and return a cleanup function.
 * @param {{bg: HTMLCanvasElement, gl: HTMLCanvasElement, fx: HTMLCanvasElement, wind: HTMLCanvasElement}} canvases
 */
export function mountWindChimes({ bg, gl, fx, wind }) {
const root=document.documentElement;
const timers=new Set();let raf=0,disposed=false;
const darkQ=matchMedia('(prefers-color-scheme: dark)');
const isDark=()=>root.dataset.theme?root.dataset.theme==='dark':darkQ.matches;
let rs=7;const rnd=()=>(rs=(rs*16807)%2147483647)/2147483647;
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);

/* ---------- palettes for day and dusk ---------- */
const PAL={
  day:{sky:['#5fb2ea','#9fd4f6','#e4f4fc'],cloud:'#ffffff',cloudShade:'#d9def7',hills:['#a9d7b9','#bfe3c6','#d3ebe0'],
    fog:'#e6f3fb',light:'#fffaf0',shadow:'#aeb9ee',skyFill:'#bfe2ff',flare:['#ffe9b8','#c9e6ff','#ffd1e6','#d9ccff'],
    glassTint:'#f4f9ff',glassLine:'#8ea6e6',lamp:'#ffe9b6'},
  dusk:{sky:['#2b2d6e','#7a6cb8','#f4b8c8'],cloud:'#f7d3e2',cloudShade:'#9f8ccc',hills:['#5d5a99','#7a6fab','#9d86b9'],
    fog:'#c9a9cf',light:'#e9d6f2',shadow:'#6e6ab6',skyFill:'#a99bdc',flare:['#ffc9b0','#d9c4ff','#ffb8d1','#c4d4ff'],
    glassTint:'#e7dcff',glassLine:'#c9b8ff',lamp:'#ffe2a8'}};
let P=PAL.day;

/* ---------- three.js: soft cel shading, no outlines ---------- */
const renderer=new THREE.WebGLRenderer({canvas:gl,antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(52,1,.1,160);
const U={uLight:{value:V3(.42,.62,-.66).normalize()},uLightCol:{value:new THREE.Color()},uShadowTint:{value:new THREE.Color()},uSkyFill:{value:new THREE.Color()},
  uFog:{value:new THREE.Color()},uFogR:{value:new THREE.Vector2(14,70)},uDapple:{value:new THREE.Vector4(0,0,0,0)}};
const TOON_V=`#ifdef INST
attribute vec3 aColor;
#endif
uniform vec3 uColor;varying vec3 vN,vC,vW;
void main(){
#ifdef INST
 mat4 m=modelMatrix*instanceMatrix;vC=aColor;
#else
 mat4 m=modelMatrix;vC=uColor;
#endif
 vec4 w=m*vec4(position,1.);vN=normalize(transpose(inverse(mat3(m)))*normal);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const TOON_F=`uniform vec3 uLight,uLightCol,uShadowTint,uSkyFill,uFog;uniform vec2 uFogR;uniform vec4 uDapple;uniform float uGround,uGrain;varying vec3 vN,vC,vW;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(cameraPosition-vW);
 float d=dot(N,uLight);float lit=smoothstep(-.05,.28,d);
 vec3 base=vC;if(uGrain>0.)base*=1.-uGrain*step(.7,h(floor(vec2(vW.x*3.+vW.z*3.,vW.y*14.))));
 vec3 c=mix(base*uShadowTint,base*uLightCol,lit);
 c+=uSkyFill*.16*max(N.y,0.);
 float back=max(dot(-V,uLight),0.);c+=uLightCol*pow(1.-abs(dot(N,V)),3.)*(.06+.28*back);
 if(uGround>0.){float zz=vW.z-vW.x*.55;float s=smoothstep(.56,.6,fract((zz-uDapple.z)/uDapple.w));
   float inside=step(uDapple.y,vW.z)*step(vW.z,uDapple.x)*step(abs(vW.x),2.3);c=mix(c,c*uShadowTint*.92,s*inside*.8);}
 float fd=smoothstep(uFogR.x,uFogR.y,length(vW-cameraPosition));
 gl_FragColor=vec4(mix(c,uFog,fd),1.);}`;
function toon(color,o={}){return new THREE.ShaderMaterial({uniforms:{...U,uColor:{value:new THREE.Color(color)},uGround:{value:o.ground?1:0},uGrain:{value:o.grain||0}},vertexShader:TOON_V,fragmentShader:TOON_F,defines:o.inst?{INST:''}:{},side:THREE.DoubleSide});}
function add(parent,geo,mat,pos,rot){const m=new THREE.Mesh(geo,mat);if(pos)m.position.copy(pos);if(rot)m.rotation.copy(rot);parent.add(m);return m;}

const GLASS_V=`varying vec3 vN,vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const GLASS_F=`uniform vec3 uTint,uLine,uFog,uLightCol;uniform vec2 uFogR;varying vec3 vN,vW;
void main(){vec3 N=normalize(vN);vec3 V=normalize(cameraPosition-vW);float f=1.-abs(dot(N,V));
 vec3 nv=normalize((viewMatrix*vec4(gl_FrontFacing?N:-N,0.)).xyz);
 float streak=smoothstep(.86,.9,-nv.x*.5+nv.y*.86);float dot2=smoothstep(.955,.97,nv.x*.72+nv.y*.25+nv.z*.64);
 float a=.06+smoothstep(.35,.95,f)*.42;vec3 c=mix(uTint,uLightCol,smoothstep(.4,.95,f));c=mix(c,uLine,smoothstep(.9,.98,f)*.6);
 c=mix(c,vec3(1.),max(streak,dot2));a=max(a,max(streak,dot2)*.9);
 float fd=smoothstep(uFogR.x,uFogR.y,length(vW-cameraPosition));gl_FragColor=vec4(mix(c,uFog,fd),a*(1.-fd*.6));}`;
const glassMat=new THREE.ShaderMaterial({uniforms:{uTint:{value:new THREE.Color()},uLine:{value:new THREE.Color()},uLightCol:U.uLightCol,uFog:U.uFog,uFogR:U.uFogR},vertexShader:GLASS_V,fragmentShader:GLASS_F,transparent:true,depthWrite:false,side:THREE.DoubleSide});

/* ---------- a short walkway: eight beams of chimes, then open sky ---------- */
const HALF=1.75,POST_H=2.9,BEAM_STEP=1.5,ROWS=8,Z0=5.2;
const beamZ=[];for(let i=0;i<ROWS+2;i++)beamZ.push(Z0-i*BEAM_STEP);
const ZN=beamZ[0]+.5,ZF=beamZ[beamZ.length-1]-.5;
U.uDapple.value.set(ZN,ZF,beamZ[0],BEAM_STEP);
const wood=toon('#e3cdb0',{grain:.06});
const world=new THREE.Group();scene.add(world);
beamZ.forEach((z,i)=>{if(i%2&&i!==beamZ.length-1)return;[-HALF,HALF].forEach(x=>{add(world,new THREE.BoxGeometry(.24,POST_H,.24),wood,V3(x,POST_H/2,z));add(world,new THREE.BoxGeometry(.28,.14,.28),toon('#9aa0b8'),V3(x,.07,z));});});
[-HALF,HALF].forEach(x=>add(world,new THREE.BoxGeometry(.2,.3,ZN-ZF),wood,V3(x,POST_H+.15,(ZN+ZF)/2)));
beamZ.forEach(z=>add(world,new THREE.BoxGeometry(HALF*2+1.1,.2,.2),wood,V3(0,POST_H+.4,z)));
[-1.05,0,1.05].forEach(x=>add(world,new THREE.BoxGeometry(.14,.14,ZN-ZF),wood,V3(x,POST_H+.57,(ZN+ZF)/2)));
/* path, lawn and far meadow */
const pathMat=toon('#dcdbe6',{ground:1}),seamMat=toon('#c3c2d3',{ground:1}),grassMat=toon('#a9d98f',{ground:1});
add(world,new THREE.BoxGeometry(HALF*2+.6,.06,40),pathMat,V3(0,-.03,ZN-18));
for(let z=ZN+1.5;z>ZN-38;z-=1.4)add(world,new THREE.BoxGeometry(HALF*2+.6,.003,.025),seamMat,V3(0,.002,z));
add(world,new THREE.BoxGeometry(.025,.003,40),seamMat,V3(0,.002,ZN-18));
[-1,1].forEach(s=>add(world,new THREE.BoxGeometry(60,.04,200),grassMat,V3(s*(HALF+.3+30),-.04,ZN-90)));
add(world,new THREE.BoxGeometry(HALF*2+.6,.04,160),grassMat,V3(0,-.045,ZN-38-80));
/* hydrangea bushes along the edges and beyond the walkway */
rs=99;const bushGreens=['#8fcf8b','#a3d99a','#7fc28a'],bloom=['#a9c4f5','#c6d6fb','#f5b6cf','#c9b8f2','#9fb8f0'];const ico=new THREE.IcosahedronGeometry(1,1),ico2=new THREE.IcosahedronGeometry(1,2);
function bush(x,z,r){const b=add(world,ico,toon(bushGreens[Math.floor(rnd()*3)]),V3(x,r*.55,z));b.scale.set(r*1.25,r*.8,r);
  const col=bloom[Math.floor(rnd()*bloom.length)];const n=3+Math.floor(rnd()*4);
  for(let k=0;k<n;k++){const a=rnd()*6.28,rr=r*.7,m=add(world,ico2,toon(col),V3(x+Math.cos(a)*rr*.8,r*.75+rnd()*r*.35,z+Math.sin(a)*rr*.7));m.scale.setScalar(.16+rnd()*.12+r*.12);}}
for(let i=0;i<22;i++){const s=rnd()<.5?-1:1;bush(s*(HALF+.75+rnd()*1.6),ZN-rnd()*(ZN-ZF+2),.38+rnd()*.42);}
for(let i=0;i<26;i++){const s=rnd()<.5?-1:1;bush(s*(HALF+.6+rnd()*7),ZF-3-rnd()*22,.5+rnd()*.7);}
/* the twisted wisteria trunk beside the second post, vines over the roof */
const trunk=new THREE.Group();trunk.position.set(HALF+.34,0,beamZ[2]+.05);world.add(trunk);
const barkCols=['#c99a8a','#d4ab98','#b9b0c2','#c08d80','#cbbfcc'];
for(let s=0;s<6;s++){const pts=[],ph=s/6*Math.PI*2,rad=.12+rnd()*.08,turns=1.1+rnd()*.6;
  for(let i=0;i<=22;i++){const t=i/22,y=t*(POST_H+.35),a=ph+t*turns*Math.PI*2,r=rad*(1.25-t*.45)+(t<.08?.13*(1-t/.08):0);pts.push(V3(Math.cos(a)*r-(t>.85?(t-.85)*2.2:0),y,Math.sin(a)*r));}
  for(let i=1;i<=5;i++){const last=pts[pts.length-1];pts.push(V3(last.x-.25*(1+s%2),POST_H+.5+Math.sin(i+s)*.08,last.z-i*(.6+s*.2)*(s%3===0?-1:1)));}
  add(trunk,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),90,.08+rnd()*.05,8,false),toon(barkCols[s%5],{grain:.12}));}
const vineMat=toon('#b9927f'),leafCols=['#9fd68f','#b5e2a0','#8acb86'];
for(let v=0;v<6;v++){const z0=ZN-rnd()*(ZN-ZF-6),x0=(rnd()-.5)*HALF*2.2,pts=[];for(let i=0;i<7;i++)pts.push(V3(x0+Math.sin(i*.9+v)*.6,POST_H+.7+Math.sin(i*1.7)*.05,z0-i*1.0));
  add(world,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),40,.045,6,false),vineMat);
  pts.forEach((p,i)=>{if(i%2)return;const lc=add(world,ico,toon(leafCols[i%3]),V3(p.x+(rnd()-.5)*.5,p.y+.08,p.z));lc.scale.set(.42,.16,.36);});}
/* lantern over the middle of the path */
const lampMat=toon('#ffe9b6');const lantern=new THREE.Group();lantern.position.set(0,POST_H+.3,beamZ[5]);world.add(lantern);
add(lantern,new THREE.CylinderGeometry(.005,.005,.3,4),toon('#5a5d70'),V3(0,-.15,0));
add(lantern,new THREE.ConeGeometry(.2,.12,4),toon('#5a5d70'),V3(0,-.34,0),new THREE.Euler(0,Math.PI/4,0));
add(lantern,new THREE.CylinderGeometry(.11,.08,.2,4),lampMat,V3(0,-.5,0),new THREE.Euler(0,Math.PI/4,0));

/* ---------- the chimes: one at each end of eight beams ---------- */
function petalGeo(){const s=new THREE.Shape();s.moveTo(0,0);s.bezierCurveTo(.2,.38,.6,.5,1,0);s.bezierCurveTo(.6,-.5,.2,-.38,0,0);
  const g=new THREE.ExtrudeGeometry(s,{depth:.06,bevelEnabled:false,curveSegments:6});g.rotateX(-Math.PI/2);
  const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,p.getY(i)+.25*z*z+.15*x*x);}g.computeVertexNormals();return g;}
const PG=petalGeo(),BR=.3;
const bellGeo=new THREE.SphereGeometry(BR,36,18,0,Math.PI*2,0,Math.PI*.64),rimGeo=new THREE.TorusGeometry(BR*Math.sin(Math.PI*.64),.009,6,32);
const stringGeo=new THREE.CylinderGeometry(.005,.005,1,4);stringGeo.translate(0,-.5,0);const stringMat=toon('#8ea6e6');
const flowerSets=[['#7fa6ef','#a3bff5','#6b93e6','#c9d8fb'],['#a993ea','#c2b2f3','#9580e0','#ddd2fa'],['#ef97ba','#f5b6cf','#e47fa8','#fbd3e2']].map(s=>s.map(c=>new THREE.Color(c)));
const stripCols=[['#9cc8f4','#cfe5fb'],['#f3b3cd','#fbdbe8'],['#c3b5f0','#e3dbfb'],['#a9dfcf','#d6f1e8']];
function tanzakuTex(i){const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');rs=11+i*13;
  const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,stripCols[i][1]);g.addColorStop(1,stripCols[i][0]);x.fillStyle=g;x.fillRect(0,0,64,256);
  x.fillStyle='rgba(255,255,255,.75)';for(let k=0;k<7;k++){const cx=10+rnd()*44,cy=16+rnd()*226,r=3+rnd()*4;for(let j=0;j<4;j++){const a=j*Math.PI/2+.4;x.beginPath();x.ellipse(cx+Math.cos(a)*r*.8,cy+Math.sin(a)*r*.8,r*.7,r*.45,a,0,7);x.fill();}}
  return new THREE.CanvasTexture(c);}
const texes=[0,1,2,3].map(tanzakuTex);
const stripGeo=new THREE.PlaneGeometry(.15,.52,1,1);stripGeo.translate(0,-.22,0);
const petalMat=toon('#ffffff',{inst:true});
const AISLE_X=HALF-.32,chimes=[];rs=42;
beamZ.slice(1,ROWS+1).forEach((z,row)=>{[-AISLE_X,AISLE_X].forEach((x0,side)=>{
  const len=.42,pivot=new THREE.Group();pivot.position.set(x0,POST_H+.3,z);world.add(pivot);
  const s=new THREE.Mesh(stringGeo,stringMat);s.scale.y=len;pivot.add(s);
  const bell=new THREE.Group();bell.position.y=-len-BR*.9;pivot.add(bell);
  const set=flowerSets[(row+side)%3],n=30,inst=new THREE.InstancedMesh(PG.clone(),petalMat,n*4);
  const cols=new Float32Array(n*4*3),M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=V3(0,1,0),one=V3(1,1,1);
  for(let i=0;i<n;i++){const y=1-(i/(n-1))*1.8,r=Math.sqrt(Math.max(0,1-y*y)),t=i*2.39996;const nrm=V3(Math.cos(t)*r,y,Math.sin(t)*r).normalize();
    q.setFromUnitVectors(up,nrm);const base=new THREE.Matrix4().compose(nrm.clone().multiplyScalar(BR*.58),q,one);const tw=rnd()*3;const c=set[Math.floor(rnd()*set.length)];
    for(let k=0;k<4;k++){M.copy(base).multiply(new THREE.Matrix4().makeRotationY(k*Math.PI/2+tw)).multiply(new THREE.Matrix4().makeRotationZ(.25)).multiply(new THREE.Matrix4().makeScale(.078,.11,.078));
      inst.setMatrixAt(i*4+k,M);cols.set([c.r,c.g,c.b],(i*4+k)*3);}}
  inst.geometry.setAttribute('aColor',new THREE.InstancedBufferAttribute(cols,3));inst.position.y=-.015;bell.add(inst);
  const glass=new THREE.Mesh(bellGeo,glassMat);glass.renderOrder=2;bell.add(glass);
  const rim=new THREE.Mesh(rimGeo,glassMat);rim.rotation.x=Math.PI/2;rim.position.y=BR*Math.cos(Math.PI*.64);rim.renderOrder=2;bell.add(rim);
  const cl=new THREE.Mesh(stringGeo,stringMat);cl.scale.y=.3;bell.add(cl);
  const strip=new THREE.Mesh(stripGeo,new THREE.MeshBasicMaterial({map:texes[(row+side*2)%4],side:THREE.DoubleSide,transparent:true,opacity:.95}));strip.position.y=-.3;strip.rotation.y=side?-.5:.5;bell.add(strip);
  bell.userData={strip,amp:.8+rnd()*.45,th:0,om:0,tw:0,tv:0,sx:.5};chimes.push(bell);
});});

/* ---------- painted sky plate behind, light and petals in front ---------- */
const bx=bg.getContext('2d'),fxc=fx.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');let W=0,H=0,DPR=1;
function cloud(p,x,y,s,seed){rs=seed;const puffs=[];for(let i=0;i<9;i++)puffs.push([x+(rnd()-.5)*s*2.2,y-rnd()*s*.7,s*(.35+rnd()*.45)]);
  p.fillStyle=P.cloudShade;puffs.forEach(([a,b,r])=>{p.beginPath();p.arc(a,b+r*.22,r,0,7);p.fill();});
  p.fillStyle=P.cloud;puffs.forEach(([a,b,r])=>{p.beginPath();p.arc(a-r*.08,b,r*.94,0,7);p.fill();});}
/* the sky is three layers: gradient and stars, clouds (each its own sprite so it can drift), then hills in front */
const skyC=document.createElement('canvas'),hillC=document.createElement('canvas');let clouds=[];
function layer(c,w,h){c.width=Math.ceil(w*DPR);c.height=Math.ceil(h*DPR);const p=c.getContext('2d');p.setTransform(DPR,0,0,DPR,0,0);return p;}
function paintSky(horizon){
  let p=layer(skyC,W,H);
  const g=p.createLinearGradient(0,0,0,horizon);g.addColorStop(0,P.sky[0]);g.addColorStop(.55,P.sky[1]);g.addColorStop(1,P.sky[2]);p.fillStyle=g;p.fillRect(0,0,W,H);
  if(isDark()){rs=5;p.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<70;i++){p.beginPath();p.arc(rnd()*W,rnd()*horizon*.6,rnd()*1.3+.3,0,7);p.fill();}}
  const u=Math.min(W,H);
  clouds=[[.18,horizon-u*.02,u*.16],[.5,horizon-u*.01,u*.2],[.86,horizon-u*.03,u*.15],[.32,horizon*.38,u*.09],[.72,horizon*.24,u*.11]].map(([fx,y,s])=>{
    const x=W*fx,pad=s*2,oy=s*1.6,c=document.createElement('canvas');cloud(layer(c,pad*2,s*2.7),pad,oy,s,Math.floor(x*7+y*13)+3);
    return {c,x,y,pad,oy,v:s*.05};});   // bigger, nearer clouds drift a little faster: roughly 4 to 8 px a second
  p=layer(hillC,W,H);
  P.hills.forEach((c,i)=>{p.fillStyle=c;p.beginPath();p.moveTo(0,H);for(let x=0;x<=W;x+=W/24){const y=horizon-u*(.05-i*.016)*(1+Math.sin(x*.012+i*2)*.5)+i*3;p.lineTo(x,y);}p.lineTo(W,H);p.fill();});
  composeSky();
}
const t0=performance.now();
function composeSky(){
  const t=reduce.matches?0:(performance.now()-t0)/1000;
  bx.setTransform(1,0,0,1,0,0);bx.drawImage(skyC,0,0);
  clouds.forEach(k=>{const span=W+k.pad*2,x=((k.x+k.pad+k.v*t)%span+span)%span-k.pad;
    bx.drawImage(k.c,Math.round((x-k.pad)*DPR*2)/2,Math.round((k.y-k.oy)*DPR));});
  bx.drawImage(hillC,0,0);
}
function paintFx(sun){
  const p=fxc;p.setTransform(DPR,0,0,DPR,0,0);p.clearRect(0,0,W,H);const u=Math.min(W,H);
  if(!isDark()){   // the sun's glow, rays, lens flare and disc belong to daytime only
  const g=p.createRadialGradient(sun.x,sun.y,0,sun.x,sun.y,u*.55);g.addColorStop(0,'rgba(255,252,240,.7)');g.addColorStop(.14,'rgba(255,246,225,.25)');g.addColorStop(1,'rgba(255,246,225,0)');
  p.fillStyle=g;p.fillRect(0,0,W,H);
  p.save();p.globalCompositeOperation='screen';rs=21;
  for(let i=0;i<9;i++){const a=Math.PI*.55+rnd()*Math.PI*.7,len=u*(.6+rnd()*.7),wd=.03+rnd()*.05;p.fillStyle=`rgba(255,250,235,${.04+rnd()*.05})`;
    p.beginPath();p.moveTo(sun.x,sun.y);p.lineTo(sun.x+Math.cos(a-wd)*len,sun.y+Math.sin(a-wd)*len);p.lineTo(sun.x+Math.cos(a+wd)*len,sun.y+Math.sin(a+wd)*len);p.fill();}
  const cx=W/2,cy=H/2;[[.35,.05,0],[.62,.11,1],[.9,.035,2],[1.25,.08,3],[1.6,.15,1]].forEach(([t,r,c])=>{const x=sun.x+(cx-sun.x)*t*1.3,y=sun.y+(cy-sun.y)*t*1.3,rr=u*r;
    const gg=p.createRadialGradient(x,y,0,x,y,rr);gg.addColorStop(0,P.flare[c]+'00');gg.addColorStop(.7,P.flare[c]+'55');gg.addColorStop(1,P.flare[c]+'00');p.fillStyle=gg;p.beginPath();p.arc(x,y,rr,0,7);p.fill();});
  p.restore();
  const g2=p.createRadialGradient(sun.x,sun.y,0,sun.x,sun.y,u*.06);g2.addColorStop(0,'#ffffff');g2.addColorStop(1,'rgba(255,255,255,0)');p.fillStyle=g2;p.beginPath();p.arc(sun.x,sun.y,u*.06,0,7);p.fill();
  }
  rs=33;const petal=['#f8c3d6','#fbd9e5','#c9d8fb','#dccff8','#ffffff'];
  for(let i=0;i<34;i++){const x=rnd()*W,y=rnd()*H*.85,s=3+rnd()*6,a=rnd()*6.28;p.save();p.translate(x,y);p.rotate(a);p.globalAlpha=.55+rnd()*.4;p.fillStyle=petal[Math.floor(rnd()*5)];
    p.beginPath();p.ellipse(0,0,s,s*.6,0,0,7);p.fill();p.restore();}
  for(let i=0;i<10;i++){const x=rnd()*W,y=rnd()*H*.7,r=6+rnd()*16;p.globalAlpha=.12+rnd()*.12;p.fillStyle='#ffffff';p.beginPath();p.arc(x,y,r,0,7);p.fill();}
  p.globalAlpha=1;
  const v=new THREE.Vector3();rs=55;chimes.forEach((b,i)=>{if(i%3)return;b.getWorldPosition(v);v.y+=BR*.55;v.x-=BR*.3;v.project(camera);const x=(v.x+1)/2*W,y=(1-v.y)/2*H,s=u*.022*(.5+rnd()*.6);
    p.strokeStyle='rgba(255,255,255,.95)';p.lineWidth=1.4;p.beginPath();p.moveTo(x-s,y);p.lineTo(x+s,y);p.moveTo(x,y-s);p.lineTo(x,y+s);p.stroke();
    const gg=p.createRadialGradient(x,y,0,x,y,s*.6);gg.addColorStop(0,'rgba(255,255,255,.9)');gg.addColorStop(1,'rgba(255,255,255,0)');p.fillStyle=gg;p.beginPath();p.arc(x,y,s*.6,0,7);p.fill();});
}

function applyTheme(){P=isDark()?PAL.dusk:PAL.day;
  U.uLightCol.value.set(P.light);U.uShadowTint.value.set(P.shadow);U.uSkyFill.value.set(P.skyFill);U.uFog.value.set(P.fog);
  glassMat.uniforms.uTint.value.set(P.glassTint);glassMat.uniforms.uLine.value.set(P.glassLine);lampMat.uniforms.uColor.value.set(P.lamp);}
function draw(){
  DPR=Math.min(devicePixelRatio||1,2);W=gl.clientWidth;H=gl.clientHeight;if(!W||!H)return;
  [bg,fx].forEach(c=>{c.width=W*DPR;c.height=H*DPR;});
  renderer.setSize(W,H,false);camera.aspect=W/H;camera.fov=W/H<.8?68:50;
  camera.position.set(0,1.45,ZN+2.6);camera.lookAt(0,1.9,-20);camera.updateProjectionMatrix();camera.updateMatrixWorld();scene.updateMatrixWorld();
  const hz=V3(0,0,-150).project(camera),horizon=(1-hz.y)/2*H;
  wind.width=W*DPR;wind.height=H*DPR;
  const v=new THREE.Vector3();chimes.forEach(b=>{b.parent.getWorldPosition(v);v.project(camera);b.userData.sx=(v.x+1)/2;});
  paintSky(horizon);renderer.render(scene,camera);paintFx({x:W*.8,y:Math.max(H*.1,horizon*.32)});
}
applyTheme();draw();

/* ---------- a rare breeze: every 18 to 34 s a gust front crosses the screen left to right ---------- */
const wx=wind.getContext('2d');
let gust=null,running=false,last=0;
function startGust(){
  if(reduce.matches||document.hidden){schedule();return;}
  const petals=[];for(let i=0;i<14;i++)petals.push({x:-.05-Math.random()*.35,y:.15+Math.random()*.6,s:4+Math.random()*6,a:Math.random()*6,sp:.9+Math.random()*.5,w:Math.random()*6,c:['#f8c3d6','#fbd9e5','#c9d8fb','#dccff8','#ffffff'][i%5]});
  const streaks=[];for(let i=0;i<6;i++)streaks.push({y:.12+Math.random()*.62,len:.12+Math.random()*.12,lag:Math.random()*.18,ph:Math.random()*6});
  gust={t:0,dur:4.2,petals,streaks};if(!running){running=true;last=performance.now();raf=requestAnimationFrame(tick);}
}
function later(fn,ms){const t=setTimeout(()=>{timers.delete(t);if(!disposed)fn();},ms);timers.add(t);}
function schedule(){later(startGust,18000+Math.random()*16000);}
function tick(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;let moving=false;
  let front=-1,env=0;
  if(gust){gust.t+=dt;const k=gust.t/gust.dur;front=-.3+k*1.7;env=Math.sin(Math.min(1,k)*Math.PI);if(k>=1.15)gust=null;}
  chimes.forEach(b=>{const d=b.userData,f=env>0?1.6*d.amp*Math.exp(-(((d.sx-front)/.13)**2)):0;
    d.om+=(f-15*d.th-1.1*d.om)*dt;d.th+=d.om*dt;
    d.tv+=(f*.5-22*d.tw-1.6*d.tv)*dt;d.tw+=d.tv*dt;
    b.parent.rotation.z=-d.th;b.parent.rotation.x=d.th*.18;b.rotation.y=d.tw*.6;
    d.strip.rotation.x=-Math.abs(d.tw)*1.4;d.strip.rotation.z=-d.tw*.9;
    if(Math.abs(d.th)>.0008||Math.abs(d.om)>.004||Math.abs(d.tw)>.0008||Math.abs(d.tv)>.004)moving=true;});
  renderer.render(scene,camera);
  wx.setTransform(DPR,0,0,DPR,0,0);wx.clearRect(0,0,W,H);
  if(gust){moving=true;
    wx.lineCap='round';
    gust.streaks.forEach(st=>{const hx=(front-st.lag)*W,L=st.len*W,y=st.y*H;
      [[`rgba(140,150,225,${.3*env})`,4],[`rgba(255,255,255,${.85*env})`,1.8]].forEach(([c,w])=>{wx.strokeStyle=c;wx.lineWidth=w;
        wx.beginPath();wx.moveTo(hx-L,y);wx.bezierCurveTo(hx-L*.6,y-10*Math.sin(st.ph),hx-L*.3,y+12,hx,y-4);wx.stroke();});});
    gust.petals.forEach(pt=>{pt.x+=dt*.42*pt.sp;pt.a+=dt*5;const x=pt.x*W,y=(pt.y+Math.sin(pt.x*9+pt.w)*.03)*H;
      wx.save();wx.translate(x,y);wx.rotate(pt.a);wx.globalAlpha=.95*Math.min(1,env*2);wx.fillStyle=pt.c;wx.beginPath();wx.ellipse(0,0,pt.s,pt.s*.55,0,0,7);wx.fill();wx.restore();});
    wx.globalAlpha=1;}
  if(disposed)return;
  if(moving)raf=requestAnimationFrame(tick);
  else{running=false;chimes.forEach(b=>{const d=b.userData;d.th=d.om=d.tw=d.tv=0;b.parent.rotation.set(0,0,0);b.rotation.y=0;d.strip.rotation.x=d.strip.rotation.z=0;});renderer.render(scene,camera);schedule();}
}
later(startGust,5000);

/* ---------- clouds drift slowly and constantly, redrawn about 20 times a second ---------- */
let cloudRaf=0,cloudLast=0;
function drift(now){if(disposed)return;cloudRaf=requestAnimationFrame(drift);if(now-cloudLast<50)return;cloudLast=now;composeSky();}
function startDrift(){cancelAnimationFrame(cloudRaf);if(reduce.matches)composeSky();else cloudRaf=requestAnimationFrame(drift);}
startDrift();reduce.addEventListener('change',startDrift);
const ro=new ResizeObserver(()=>requestAnimationFrame(draw));ro.observe(gl);
const onTheme=()=>{applyTheme();draw();};
darkQ.addEventListener('change',onTheme);
const mo=new MutationObserver(onTheme);mo.observe(root,{attributes:true,attributeFilter:['data-theme']});

return () => {
  disposed = true;
  cancelAnimationFrame(raf);
  cancelAnimationFrame(cloudRaf);
  reduce.removeEventListener("change", startDrift);
  timers.forEach(clearTimeout);
  ro.disconnect();
  mo.disconnect();
  darkQ.removeEventListener("change", onTheme);
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
  });
  renderer.dispose();
};
}
