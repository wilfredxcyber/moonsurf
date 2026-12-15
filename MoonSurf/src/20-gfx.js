/* ===== Graphics core: renderer, sky, stars, lanes, planets, particles, post ===== */
const canvas=$('c');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:!IS_MOBILE,alpha:false,powerPreference:'high-performance',stencil:false})}
catch(e){fatal('WebGL is not available in this browser or device, so MoonSurf cannot start.');throw e}
renderer.setClearColor(0x05010f,1);
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0x0f0524,28,150);
const camera=new THREE.PerspectiveCamera(60,1,.1,1500);
scene.add(camera);

const QUALITY={
  high:{pr:2,bloom:true,stars:2200,rocks:70,lines:90,fx:1,oct:3,shafts:6,sparks:170,mk:26,tube:1},
  medium:{pr:1.5,bloom:false,stars:1200,rocks:44,lines:60,fx:.7,oct:2,shafts:4,sparks:110,mk:20,tube:.8},
  low:{pr:1,bloom:false,stars:600,rocks:22,lines:30,fx:.4,oct:1,shafts:2,sparks:50,mk:12,tube:.55}
};
let qLevel=IS_MOBILE?'medium':'high';
let Q=QUALITY[qLevel];

/* ---------- live palette (colours are shared by reference with shaders) ---------- */
const pal={},palFrom={},palTo={};
for(const k of PAL_KEYS){pal[k]=new THREE.Color();palFrom[k]=new THREE.Color();palTo[k]=new THREE.Color()}
let palT=1,palDur=3;
function setPalette(p){for(const k of PAL_KEYS){pal[k].copy(p[k]);palFrom[k].copy(p[k]);palTo[k].copy(p[k])}palT=1}
function tweenPalette(p,dur){for(const k of PAL_KEYS){palFrom[k].copy(pal[k]);palTo[k].copy(p[k])}palT=0;palDur=dur||3}
setPalette(zonePalette(0,0,0));

/* ---------- canvas helpers ---------- */
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function canTex(w,h,fn,opts){const c=mkCanvas(w,h);fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(opts&&opts.repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping}t.anisotropy=2;return t}
function radialTex(stops,size){size=size||64;return canTex(size,size,(g,w,h)=>{const r=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);for(const s of stops)r.addColorStop(s[0],s[1]);g.fillStyle=r;g.fillRect(0,0,w,h)})}
function rrect(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
/* ---------- the MoonPay mark: a big white circle (lower left) and a small one (upper right) on the brand purple ----------
   MP.b64 is the mark prepared from the logo image supplied for this fan project (src/06-logo.js, made by tools/prep-logo.py).
   Every place that shows the mark (HUD, menus, coin face, gate, planet, banners) uses that image. The canvas drawing below
   (same two circles, measured from that file) is only what shows for the instant before the image has decoded. */
const MP={purple:'#7715F6',light:'#a07cf2',dark:'#5a2bc0',b64:MP_B64,img:null,cbs:[]};
function drawMP(g,x,y,s){
  if(MP.img){g.drawImage(MP.img,x,y,s,s);return}
  g.fillStyle=MP.purple;rrect(g,x,y,s,s,s*.26);g.fill();
  g.fillStyle='#fff';
  g.beginPath();g.arc(x+s*.4310,y+s*.5704,s*.2096,0,TAU);g.fill();
  g.beginPath();g.arc(x+s*.6913,y+s*.3073,s*.0873,0,TAU);g.fill();
}
function mpTex(w,h,fn){const c=mkCanvas(w,h),g=c.getContext('2d');const draw=()=>{g.clearRect(0,0,w,h);fn(g,w,h)};draw();const t=new THREE.CanvasTexture(c);t.anisotropy=4;MP.cbs.push(()=>{draw();t.needsUpdate=true});return t}
if(MP.b64){const im=new Image();im.onload=()=>{MP.img=im;document.documentElement.classList.add('mp-img');document.documentElement.style.setProperty('--mplogo','url('+MP.b64+')');for(const f of MP.cbs)f()};im.src=MP.b64}
const TEX={glow:radialTex([[0,'rgba(255,255,255,1)'],[.22,'rgba(255,255,255,.55)'],[.6,'rgba(255,255,255,.12)'],[1,'rgba(255,255,255,0)']],64),
  soft:radialTex([[0,'rgba(255,255,255,1)'],[.5,'rgba(255,255,255,.35)'],[1,'rgba(255,255,255,0)']],64)};
function glowSprite(color,size,op){
  const m=new THREE.SpriteMaterial({map:TEX.glow,color,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,opacity:op===undefined?1:op});
  const s=new THREE.Sprite(m);s.scale.set(size,size,1);s.userData.op=m.opacity;return s;
}
function addMat(color,op){return new THREE.MeshBasicMaterial({color,transparent:true,opacity:op===undefined?1:op,blending:THREE.AdditiveBlending,depthWrite:false,fog:false})}

/* ---------- environment (glossy reflections) ---------- */
function makeEnv(){
  const c=mkCanvas(256,128),g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,'#2a1060');gr.addColorStop(.46,'#7a45e8');gr.addColorStop(.55,'#d8c2ff');gr.addColorStop(.75,'#2c0f6a');gr.addColorStop(1,'#0c0322');
  g.fillStyle=gr;g.fillRect(0,0,256,128);
  const blob=(x,y,r,col)=>{const rg=g.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,col);rg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=rg;g.fillRect(x-r,y-r,r*2,r*2)};
  blob(54,44,34,'rgba(255,255,255,1)');blob(176,58,38,'rgba(255,176,96,.95)');blob(128,30,26,'rgba(120,255,232,.85)');blob(224,92,30,'rgba(255,100,210,.85)');blob(20,86,26,'rgba(130,160,255,.8)');
  for(let i=0;i<70;i++){g.fillStyle='rgba(255,255,255,'+rnd(.4,1)+')';g.fillRect(rnd(256),rnd(128),1.5,1.5)}
  const tex=new THREE.CanvasTexture(c);tex.mapping=THREE.EquirectangularReflectionMapping;
  try{const pm=new THREE.PMREMGenerator(renderer);const rt=pm.fromEquirectangular(tex);scene.environment=rt.texture;pm.dispose()}catch(e){console.warn('env map unavailable',e)}
  tex.dispose();
}

/* ---------- lights ---------- */
const hemi=new THREE.HemisphereLight(0xb89cff,0x1a0a40,.42);scene.add(hemi);
const keyLight=new THREE.DirectionalLight(0xe8dcff,.95);keyLight.position.set(-18,22,10);scene.add(keyLight);scene.add(keyLight.target);
const rimLight=new THREE.PointLight(0xa45bff,1.4,16,2);rimLight.position.set(0,2.4,3);scene.add(rimLight);

/* ---------- sky + nebula (full-screen quad, never fogged) ---------- */
const skyMat=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,fog:false,
  uniforms:{uTop:{value:pal.top},uMid:{value:pal.mid},uLow:{value:pal.low},uN1:{value:pal.n1},uN2:{value:pal.n2},uTime:{value:0},uAsp:{value:1},uOct:{value:3},uDrift:{value:0},uBright:{value:1}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.9999,1.);}',
  fragmentShader:`uniform vec3 uTop,uMid,uLow,uN1,uN2;uniform float uTime,uAsp,uDrift,uBright;uniform int uOct;varying vec2 vUv;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){if(i>=uOct)break;v+=a*vn(p);p=p*2.03+17.;a*=.5;}return v;}
void main(){
  vec2 uv=vUv;float d=abs(uv.y-.52);
  vec3 col=mix(uLow,uMid,smoothstep(0.,.34,d));col=mix(col,uTop,smoothstep(.22,.62,d));
  vec2 p=vec2(uv.x*uAsp,uv.y)*2.3+vec2(uDrift,0.);
  float n=fbm(p+uTime*.012);float m=fbm(p*1.7+vec2(5.2,1.3)-uTime*.01);
  col+=uN1*smoothstep(.36,.85,n)*.46*(.5+.7*(1.-d*1.4));
  col+=uN2*smoothstep(.56,.95,m)*.24*(.4+.8*(1.-d*1.6));
  gl_FragColor=vec4(col*uBright,1.);}`});
const sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),skyMat);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);

/* ---------- wrap-around point fields (stars + rail orbs) ---------- */
function wrapPoints(n,gen,blend){
  const pos=new Float32Array(n*3),size=new Float32Array(n),layer=new Float32Array(n),col=new Float32Array(n*3);
  for(let i=0;i<n;i++)gen(i,pos,size,layer,col);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aSize',new THREE.BufferAttribute(size,1));
  g.setAttribute('aLayer',new THREE.BufferAttribute(layer,1));g.setAttribute('aColor',new THREE.BufferAttribute(col,3));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:blend||THREE.AdditiveBlending,fog:false,
    uniforms:{uScroll:{value:0},uSpan:{value:290},uZ0:{value:-265},uTime:{value:0},uPR:{value:1},uTint:{value:new THREE.Color(1,1,1)}},
    vertexShader:`attribute float aSize,aLayer;attribute vec3 aColor;uniform float uScroll,uSpan,uZ0,uTime,uPR;varying vec3 vC;varying float vA;
void main(){vec3 p=position;p.z=mod(p.z+uScroll*aLayer-uZ0,uSpan)+uZ0;vec4 mv=viewMatrix*modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
float tw=.78+.22*sin(uTime*(1.2+aLayer*2.)+p.x*3.1+p.y);gl_PointSize=aSize*uPR*tw*clamp(160./(-mv.z),.5,2.6);vC=aColor;
vA=smoothstep(uZ0,uZ0+70.,p.z)*(1.-smoothstep(4.,22.,p.z));}`,
    fragmentShader:`uniform vec3 uTint;varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.7);gl_FragColor=vec4(vC*uTint,a*vA);}`});
  const p=new THREE.Points(g,m);p.frustumCulled=false;return p;
}
const STAR_COLS=[[1,1,1],[.82,.76,1],[1,.86,.94],[.78,.94,1],[1,.95,.8]];
const stars=wrapPoints(2200,(i,pos,size,layer,col)=>{
  let x,y;do{x=rnd(-170,170);y=rnd(-90,110)}while(Math.abs(x)<9&&y<12&&y>-8);
  pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=rnd(-265,25);layer[i]=rnd(.12,.95);size[i]=rnd(1.6,5.2)*(.55+layer[i]*.5);
  const c=pick(STAR_COLS);col[i*3]=c[0];col[i*3+1]=c[1];col[i*3+2]=c[2]});
stars.renderOrder=-50;scene.add(stars);
const rails=wrapPoints(70,(i,pos,size,layer,col)=>{
  const side=i%2?1:-1,k=(i>>1);pos[i*3]=side*4.35;pos[i*3+1]=.28;pos[i*3+2]=-265+k*8.3;layer[i]=1;size[i]=15;col[i*3]=.75;col[i*3+1]=.55;col[i*3+2]=1});
rails.renderOrder=-10;scene.add(rails);
/* depth layer: foreground sparks. Close-to-camera glints that rush past faster than the lanes (parallax layer 1.05-1.7) */
const sparks=wrapPoints(170,(i,pos,size,layer,col)=>{
  const side=Math.random()<.5?-1:1;pos[i*3]=side*rnd(1.3,7.5);pos[i*3+1]=rnd(.25,5.5);pos[i*3+2]=rnd(-70,10);layer[i]=rnd(1.05,1.7);size[i]=rnd(3.5,8.5);
  const c=pick(STAR_COLS);col[i*3]=c[0];col[i*3+1]=c[1];col[i*3+2]=c[2]});
sparks.material.uniforms.uSpan.value=80;sparks.material.uniforms.uZ0.value=-70;sparks.renderOrder=-8;scene.add(sparks);

/* ---------- light-ribbon lanes ---------- */
const ribbonMats=[];
const ribbonGeo=new THREE.PlaneGeometry(1.7,240,1,1);ribbonGeo.rotateX(-Math.PI/2);
for(let i=0;i<3;i++){
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
    uniforms:{uColor:{value:pal.rail},uScroll:{value:0},uAct:{value:i===1?1:0},uFade:{value:1}},
    vertexShader:'varying vec2 vUv;varying float vZ;void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vZ=wp.z;gl_Position=projectionMatrix*viewMatrix*wp;}',
    fragmentShader:`uniform vec3 uColor;uniform float uScroll,uAct,uFade;varying vec2 vUv;varying float vZ;
void main(){
  float x=abs(vUv.x-.5)*2.;float d=-vZ;
  float edge=smoothstep(.62,.9,x)*(1.-smoothstep(.93,1.,x));
  float core=1.-smoothstep(0.,.9,x);
  float s=vZ-uScroll;
  float dash=smoothstep(.0,.06,fract(s*.07))*(1.-smoothstep(.45,.5,fract(s*.07)));
  float pulse=pow(.5+.5*sin(s*.2),8.);
  float fade=(1.-smoothstep(36.,175.,d))*smoothstep(-14.,3.,d+14.);
  float a=edge*.8+core*(.05+.16*uAct)+core*dash*.09+core*pulse*.28;
  vec3 c=mix(uColor,vec3(1.),edge*.4+pulse*.3)*(1.+uAct*.3);
  gl_FragColor=vec4(c,a*fade*uFade);}`});
  const mesh=new THREE.Mesh(ribbonGeo,m);mesh.position.set(LANES[i],.02,-90);mesh.renderOrder=-5;mesh.frustumCulled=false;scene.add(mesh);ribbonMats.push(m);
}

/* ---------- side rails + floating light markers: strong depth cues that rush toward the camera ---------- */
const sideGeo=new THREE.PlaneGeometry(.3,240,1,1);sideGeo.rotateX(-Math.PI/2);
const sideMats=[];
for(const sx of[-1,1]){
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
    uniforms:{uColor:{value:pal.rail},uScroll:{value:0}},
    vertexShader:'varying vec2 vUv;varying float vZ;void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vZ=wp.z;gl_Position=projectionMatrix*viewMatrix*wp;}',
    fragmentShader:`uniform vec3 uColor;uniform float uScroll;varying vec2 vUv;varying float vZ;
void main(){float x=abs(vUv.x-.5)*2.;float d=-vZ;float line=1.-smoothstep(.05,1.,x);float s=vZ-uScroll;float pulse=pow(.5+.5*sin(s*.3),6.);
  float fade=(1.-smoothstep(30.,190.,d))*smoothstep(-12.,2.,d+10.);
  vec3 c=mix(uColor,vec3(1.),line*.4+pulse*.45);gl_FragColor=vec4(c,line*(.62+pulse*.55)*fade);}`});
  const mesh=new THREE.Mesh(sideGeo,m);mesh.position.set(sx*3.95,.05,-90);mesh.renderOrder=-5;mesh.frustumCulled=false;scene.add(mesh);sideMats.push(m);
}
const MK_N=26,MK_SPAN=190,MK_GAP=MK_SPAN/(MK_N/2);
const markers=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.34,0),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),MK_N);
markers.frustumCulled=false;markers.renderOrder=-6;scene.add(markers);
const _mk=new THREE.Color();
function updateMarkers(t,scroll){
  const n=Q.mk;
  for(let i=0;i<MK_N;i++){
    if(i>=n){_m4.makeScale(0,0,0);markers.setMatrixAt(i,_m4);continue}
    const side=i%2?1:-1,k=i>>1,zFar=-MK_SPAN+12;
    const z=zFar+(((k*MK_GAP+scroll)%MK_SPAN)+MK_SPAN)%MK_SPAN;
    const y=1.5+Math.sin(t*1.6+i*1.7)*.3+(k%3)*.5,x=side*(5.2+(k%2)*.55);
    const near=1-smooth(2,11,z),far=smooth(zFar,zFar+75,z),f=far*near*(1-Tube.amt);   // hidden while the tunnel walls are up
    _e.set(0,t*1.3+i,t*.7+i*.4);_q.setFromEuler(_e);_v3.set(x,y,z);const sc=(.85+.18*Math.sin(t*3+i))*(.35+.65*f);_s3.set(sc,sc*1.35,sc);_m4.compose(_v3,_q,_s3);markers.setMatrixAt(i,_m4);
    _mk.copy(pal.rail).lerp(_white,.45+.3*Math.sin(t*2+i)).multiplyScalar(f);markers.setColorAt(i,_mk);
  }
  markers.count=MK_N;markers.instanceMatrix.needsUpdate=true;if(markers.instanceColor)markers.instanceColor.needsUpdate=true;
}

/* ---------- drifting decor: asteroids (instanced), light shafts ---------- */
const ROCK_MAX=70;
const rockGeo=(()=>{const g=new THREE.IcosahedronGeometry(1,1);const p=g.attributes.position;
  const h3=(x,y,z)=>{const s=Math.sin(Math.round(x*500)*127.1+Math.round(y*500)*311.7+Math.round(z*500)*74.7)*43758.5453;return s-Math.floor(s)};
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+(h3(x,y,z)-.5)*.55;p.setXYZ(i,x*k,y*k*.9,z*k)}
  g.computeVertexNormals();return g})();
const rockMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8,metalness:.1,flatShading:true,envMapIntensity:.6,emissive:0x2a1650,emissiveIntensity:.8});
const rocks=new THREE.InstancedMesh(rockGeo,rockMat,ROCK_MAX);rocks.frustumCulled=false;scene.add(rocks);
const rockData=[];
function respawnRock(r,far){
  const side=Math.random()<.5?-1:1;
  r.x=side*rnd(8,52);r.y=rnd(-10,26);if(Math.abs(r.x)<14&&r.y>-3&&r.y<9)r.x=side*rnd(15,40);
  r.z=far?rnd(-240,-120):rnd(-240,18);r.s=rnd(.5,3.2)*(Math.random()<.12?2.6:1);r.rx=rnd(TAU);r.ry=rnd(TAU);r.vx=rnd(-.6,.6);r.vy=rnd(-.6,.6);
}
for(let i=0;i<ROCK_MAX;i++){const r={};respawnRock(r,false);rockData.push(r);rocks.setColorAt(i,new THREE.Color().setHSL(rnd(.7,.84),rnd(.2,.45),rnd(.5,.75)))}
if(rocks.instanceColor)rocks.instanceColor.needsUpdate=true;
const _m4=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_v3=new THREE.Vector3(),_s3=new THREE.Vector3();
function updateRocks(dt,speed){
  const n=Q.rocks;
  for(let i=0;i<n;i++){const r=rockData[i];r.z+=speed*dt;r.rx+=r.vx*dt;r.ry+=r.vy*dt;if(r.z>20)respawnRock(r,true);
    const k=(.15+.85*smooth(-250,-140,r.z))*(1-Tube.amt);   // far away they start small and grow as they approach; gone inside the tunnel
    _e.set(r.rx,r.ry,0);_q.setFromEuler(_e);_v3.set(r.x,r.y,r.z);_s3.set(r.s*k,r.s*.85*k,r.s*k);_m4.compose(_v3,_q,_s3);rocks.setMatrixAt(i,_m4)}
  rocks.count=n;rocks.instanceMatrix.needsUpdate=true;
}
const shaftTex=canTex(32,128,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.3,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);
  const gx=g.createLinearGradient(0,0,w,0);gx.addColorStop(0,'rgba(0,0,0,1)');gx.addColorStop(.5,'rgba(0,0,0,0)');gx.addColorStop(1,'rgba(0,0,0,1)');g.globalCompositeOperation='destination-out';g.fillStyle=gx;g.fillRect(0,0,w,h)});
const shafts=[];
for(let i=0;i<6;i++){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(3+rnd(4),60),new THREE.MeshBasicMaterial({map:shaftTex,color:0xffffff,transparent:true,opacity:.0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  m.userData={z:rnd(-220,0),x:(i%2?1:-1)*rnd(7,26),a:rnd(.04,.1)};m.rotation.set(0,rnd(-.4,.4),rnd(-.5,.5)+(i%2?-.3:.3));m.position.set(m.userData.x,rnd(8,26),m.userData.z);m.renderOrder=-20;scene.add(m);shafts.push(m);
}
function updateShafts(dt,speed){
  for(let i=0;i<shafts.length;i++){const m=shafts[i],u=m.userData;m.visible=i<Q.shafts&&Tube.amt<.4;if(!m.visible)continue;
    u.z+=speed*dt*.9;if(u.z>30){u.z=-230;u.x=(Math.random()<.5?-1:1)*rnd(7,28)}
    m.position.z=u.z;m.position.x=u.x;m.material.color.copy(pal.n2);m.material.opacity=u.a*smooth(-230,-150,u.z)*(1-smooth(-20,25,u.z))*(RM()?.5:1)}
}

/* ---------- particles (CPU simulated, one draw call each) ---------- */
class Particles{
  constructor(max,additive,square){
    this.max=max;this.i=0;this.fxScale=1;
    this.pos=new Float32Array(max*3);this.col=new Float32Array(max*4);this.size=new Float32Array(max);
    this.vel=new Float32Array(max*3);this.life=new Float32Array(max);this.ml=new Float32Array(max);this.s0=new Float32Array(max);this.s1=new Float32Array(max);this.gr=new Float32Array(max);this.a0=new Float32Array(max);this.dr=new Float32Array(max);
    const g=this.geo=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor',new THREE.BufferAttribute(this.col,4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize',new THREE.BufferAttribute(this.size,1).setUsage(THREE.DynamicDrawUsage));
    this.mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,fog:false,
      uniforms:{uScale:{value:600},uSq:{value:square?1:0}},
      vertexShader:'attribute vec4 aColor;attribute float aSize;uniform float uScale;varying vec4 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*uScale/max(.5,-mv.z);vC=aColor;}',
      fragmentShader:'uniform float uSq;varying vec4 vC;void main(){vec2 d=gl_PointCoord-.5;float a;if(uSq>.5){a=1.-smoothstep(.82,1.,max(abs(d.x),abs(d.y))*2.);}else{a=pow(max(0.,1.-length(d)*2.),1.5);}gl_FragColor=vec4(vC.rgb,vC.a*a);}'});
    this.pts=new THREE.Points(g,this.mat);this.pts.frustumCulled=false;this.live=0;
  }
  emit(x,y,z,vx,vy,vz,life,s0,s1,r,g,b,a,grav,drag){
    const k=this.i;this.i=(this.i+1)%this.max;const p=k*3;
    this.pos[p]=x;this.pos[p+1]=y;this.pos[p+2]=z;this.vel[p]=vx;this.vel[p+1]=vy;this.vel[p+2]=vz;
    this.life[k]=life;this.ml[k]=life;this.s0[k]=s0;this.s1[k]=s1;this.gr[k]=grav||0;this.dr[k]=drag||0;this.a0[k]=a===undefined?1:a;
    this.col[k*4]=r;this.col[k*4+1]=g;this.col[k*4+2]=b;this.col[k*4+3]=0;this.size[k]=s0;
  }
  update(dt,wz){
    let live=0;const L=this.life,P=this.pos,V=this.vel;
    for(let k=0;k<this.max;k++){
      if(L[k]<=0)continue;L[k]-=dt;
      if(L[k]<=0){this.size[k]=0;this.col[k*4+3]=0;continue}
      live++;const p=k*3,t=1-L[k]/this.ml[k];
      if(this.dr[k]){const f=Math.max(0,1-this.dr[k]*dt);V[p]*=f;V[p+1]*=f;V[p+2]*=f}
      V[p+1]+=this.gr[k]*dt;P[p]+=V[p]*dt;P[p+1]+=V[p+1]*dt;P[p+2]+=(V[p+2]+wz)*dt;
      this.size[k]=this.s0[k]+(this.s1[k]-this.s0[k])*t;
      this.col[k*4+3]=this.a0[k]*(t<.12?t/.12:1-(t-.12)/.88);
    }
    this.live=live;
    this.geo.attributes.position.needsUpdate=true;this.geo.attributes.aColor.needsUpdate=true;this.geo.attributes.aSize.needsUpdate=true;
  }
  clear(){this.life.fill(0);this.size.fill(0);this.col.fill(0)}
}
const glowFX=new Particles(1400,true,false);glowFX.pts.renderOrder=5;scene.add(glowFX.pts);
const confettiFX=new Particles(500,false,true);confettiFX.pts.renderOrder=6;scene.add(confettiFX.pts);
const _c=new THREE.Color();
const FX={
  rgb(c){_c.set(c);return [_c.r,_c.g,_c.b]},
  spark(x,y,z,color,n,spd,life){const c=FX.rgb(color);n=Math.ceil(n*Q.fx);for(let i=0;i<n;i++){const a=rnd(TAU),e=rnd(-.4,1),s=rnd(.3,1)*(spd||5);
    glowFX.emit(x,y,z,Math.cos(a)*s,e*s,Math.sin(a)*s,rnd(.35,.8)*(life||1),rnd(.25,.5),0,c[0],c[1],c[2],1,-2,1.5)}},
  burst(x,y,z,color,n,spd,size){const c=FX.rgb(color);n=Math.ceil(n*Q.fx);for(let i=0;i<n;i++){const a=rnd(TAU),b=rnd(TAU),s=rnd(.4,1)*spd;
    glowFX.emit(x,y,z,Math.cos(a)*Math.cos(b)*s,Math.sin(b)*s,Math.sin(a)*Math.cos(b)*s,rnd(.4,.9),size||.5,0,c[0],c[1],c[2],1,0,2)}},
  confetti(x,y,z,n,spread,up){const cols=['#b57bff','#ffffff','#ffc531','#ff5fb7','#35f0d0','#7b9bff'];n=Math.ceil(n*Q.fx);
    for(let i=0;i<n;i++){const c=FX.rgb(pick(cols));confettiFX.emit(x+rnd(-.5,.5),y,z+rnd(-.5,.5),rnd(-spread,spread),rnd(.4,1)*up,rnd(-spread,spread)*.6,rnd(1.4,2.6),rnd(.12,.24),rnd(.1,.2),c[0],c[1],c[2],1,-9,.6)}},
  update(dt,wz){glowFX.update(dt,wz);confettiFX.update(dt,wz)}
};
/* shockwave rings */
const shockGeo=new THREE.RingGeometry(.86,1,48);
const shocks=[];
for(let i=0;i<8;i++){const m=new THREE.Mesh(shockGeo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));m.visible=false;m.renderOrder=8;scene.add(m);shocks.push({m,t:0,d:1,max:1,on:false,wz:0})}
let shockI=0;
function shockwave(x,y,z,color,max,dur,flat,drift){
  const s=shocks[shockI++%shocks.length];s.on=true;s.t=0;s.d=dur||.6;s.max=max||6;s.wz=drift||0;s.m.visible=true;s.m.material.color.set(color);
  s.m.position.set(x,y,z);s.m.rotation.set(flat?-Math.PI/2:0,0,0);s.m.scale.setScalar(.1);
}
function updateShocks(dt){
  for(const s of shocks){if(!s.on)continue;s.t+=dt;const k=s.t/s.d;if(k>=1){s.on=false;s.m.visible=false;continue}
    s.m.position.z+=s.wz*dt;s.m.scale.setScalar(.2+s.max*easeOut(k));s.m.material.opacity=.9*(1-k)*(1-k)}
}
/* speed lines */
const SL_MAX=90;
const slPos=new Float32Array(SL_MAX*6),slCol=new Float32Array(SL_MAX*6),slData=[];
const slGeo=new THREE.BufferGeometry();slGeo.setAttribute('position',new THREE.BufferAttribute(slPos,3).setUsage(THREE.DynamicDrawUsage));slGeo.setAttribute('color',new THREE.BufferAttribute(slCol,3).setUsage(THREE.DynamicDrawUsage));
const slMat=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
const speedLines=new THREE.LineSegments(slGeo,slMat);speedLines.frustumCulled=false;speedLines.renderOrder=7;scene.add(speedLines);
function resetLine(l,far){const a=rnd(TAU),r=rnd(2.6,15);l.a=a;l.r=r;l.x=Math.cos(a)*r*1.2;l.y=Math.sin(a)*r*.7+2;if(Math.abs(l.x)<1.4&&l.y<3)l.x+=Math.sign(l.x||1)*2.4;l.z=far?rnd(-150,-30):rnd(-150,10);l.k=rnd(.6,1.4)}
for(let i=0;i<SL_MAX;i++){const l={};resetLine(l,false);slData.push(l)}
function updateSpeedLines(dt,speed,intensity){
  slMat.opacity=clamp(intensity,0,1)*(RM()?.35:1);speedLines.visible=slMat.opacity>.01;if(!speedLines.visible)return;
  const n=Q.lines,len=clamp(speed*.1,1,9)*(1+intensity);
  for(let i=0;i<SL_MAX;i++){const l=slData[i],o=i*6;
    if(i>=n){slPos[o]=slPos[o+1]=slPos[o+2]=slPos[o+3]=slPos[o+4]=slPos[o+5]=0;continue}
    l.z+=speed*1.25*l.k*dt;if(l.z>12)resetLine(l,true);
    slPos[o]=l.x;slPos[o+1]=l.y;slPos[o+2]=l.z;slPos[o+3]=l.x;slPos[o+4]=l.y;slPos[o+5]=l.z-len*l.k;
    const b=.8*(1-smooth(-10,12,l.z)*.0);slCol[o]=.78*b;slCol[o+1]=.62*b;slCol[o+2]=b;slCol[o+3]=0;slCol[o+4]=0;slCol[o+5]=0}
  slGeo.attributes.position.needsUpdate=true;slGeo.attributes.color.needsUpdate=true;
}

/* ---------- planets ---------- */
const planets=[];
function planetTexture(style,rng){
  const w=512,h=256,c=mkCanvas(w,h),g=c.getContext('2d'),cols=style.cols;
  g.fillStyle=cols[0];g.fillRect(0,0,w,h);
  if(style.bands){
    const n=style.bandN||16;for(let i=0;i<n;i++){const y0=i/n*h,y1=(i+1)/n*h+1;g.globalAlpha=.85;g.fillStyle=cols[Math.floor(rng()*cols.length)];
      g.beginPath();g.moveTo(0,y0);for(let x=0;x<=w;x+=16)g.lineTo(x,y0+Math.sin(x*.03+i*1.7)*3*rng());g.lineTo(w,y1);g.lineTo(0,y1);g.closePath();g.fill()}
    g.globalAlpha=1;
    for(let i=0;i<26;i++){const x=rng()*w,y=rng()*h,rx=20+rng()*60,ry=3+rng()*9;const rg=g.createRadialGradient(x,y,0,x,y,rx);const cc=cols[Math.floor(rng()*cols.length)];rg.addColorStop(0,cc);rg.addColorStop(1,'rgba(255,255,255,0)');g.globalAlpha=.4;g.fillStyle=rg;g.save();g.translate(x,y);g.scale(1,ry/rx);g.translate(-x,-y);g.fillRect(x-rx,y-rx,rx*2,rx*2);g.restore()}
  }else{
    for(let i=0;i<110;i++){const x=rng()*w,y=rng()*h,r=8+rng()*46;const rg=g.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,cols[Math.floor(rng()*cols.length)]);rg.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=.3;g.fillStyle=rg;g.fillRect(x-r,y-r,r*2,r*2)}
    g.globalAlpha=1;
    if(style.craters)for(let i=0;i<70;i++){const x=rng()*w,y=rng()*h,r=3+rng()*rng()*26;g.strokeStyle='rgba(30,10,60,.35)';g.lineWidth=1.5+r*.08;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke();g.strokeStyle='rgba(255,255,255,.22)';g.beginPath();g.arc(x-r*.12,y-r*.12,r,Math.PI*1.05,Math.PI*1.65);g.stroke();g.fillStyle='rgba(30,10,60,.14)';g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
  }
  if(style.lines){g.globalAlpha=.55;g.strokeStyle=style.lines;g.lineWidth=1.4;for(let i=0;i<14;i++){g.beginPath();let x=rng()*w,y=rng()*h;g.moveTo(x,y);for(let k=0;k<6;k++){x+=rng()*50-25;y+=rng()*50-25;g.lineTo(x,y)}g.stroke()}}
  g.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.anisotropy=2;return t;
}
function ringGeo(inner,outer,seg){const g=new THREE.RingGeometry(inner,outer,seg,1);const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const d=Math.hypot(p.getX(i),p.getY(i));uv.setXY(i,(d-inner)/(outer-inner),.5)}return g}
const ringTexCache={};
function ringTex(c1){if(ringTexCache[c1])return ringTexCache[c1];const t=canTex(256,2,(g,w)=>{const rg=g.createLinearGradient(0,0,w,0);rg.addColorStop(0,'rgba(255,255,255,0)');rg.addColorStop(.08,'rgba(255,255,255,.9)');rg.addColorStop(.3,'rgba(255,255,255,.35)');rg.addColorStop(.42,'rgba(255,255,255,.85)');rg.addColorStop(.6,'rgba(255,255,255,.2)');rg.addColorStop(.8,'rgba(255,255,255,.7)');rg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=rg;g.fillRect(0,0,w,2)});return ringTexCache[c1]=t}
const PLANET_STYLES={
  moon:{cols:['#b6abd0','#9d92bb','#cfc6e4','#8a7fa8'],craters:true,rough:.95,metal:0,atmo:'#b9a5ff',ring:null},
  btc:{cols:['#ff9b2a','#ffb454','#e0701a','#ffd08a','#c85a10'],bands:true,rough:.6,metal:.1,atmo:'#ffa43c',ring:'#ffcc88'},
  eth:{cols:['#4b5fe8','#7c8cff','#3342b8','#b6c4ff','#2a2f8c'],bands:true,bandN:12,rough:.45,metal:.2,atmo:'#7c8cff',ring:'#b6c4ff',lines:'rgba(220,230,255,.7)'},
  sol:{cols:['#19c9a8','#35f0d0','#0e8c7c','#a6ffe9','#ffd89b'],bands:true,bandN:10,rough:.5,metal:.15,atmo:'#35f0d0',ring:null},
  moonpay:{cols:['#8a3dff','#a566ff','#6a22e0','#d0aaff'],rough:.28,metal:.35,atmo:'#b57bff',ring:null,emis:.55,lines:'rgba(255,255,255,.4)'},
  gas:{cols:['#ff4f7e','#ff86a0','#c42a58','#ffb07a','#7a1236'],bands:true,rough:.55,metal:.1,atmo:'#ff5d86',ring:null},
  ice:{cols:['#bfeeff','#8ad4f2','#e8fbff','#5cb4dc'],craters:true,rough:.3,metal:.2,atmo:'#9fe6ff',ring:'#dff6ff',lines:'rgba(255,255,255,.6)'},
  ringed:{cols:['#3ecf72','#7dffa8','#1f9a50','#d6ffb0'],bands:true,bandN:14,rough:.55,metal:.1,atmo:'#5bff9c',ring:'#c6ffd0'},
  sun:{cols:['#ffd45a','#fff1a8','#ffab1f','#ffe79a'],rough:.4,metal:0,atmo:'#ffd250',ring:null,emis:1.1},
  vault:{cols:['#3a1a8a','#5b2bd0','#241058','#ffcf5a'],rough:.35,metal:.5,atmo:'#b57bff',ring:'#ffd36a',emis:.3,lines:'rgba(255,211,106,.8)'}
};
/* giant glowing MoonPay-style logo "planet": the mark itself, a big halo and a tilted ring */
function makeLogoPlanet(radius){
  const g=new THREE.Group();
  const tex=mpTex(512,512,(c,w,h)=>{drawMP(c,24,24,w-48)});
  const body=new THREE.Mesh(new THREE.PlaneGeometry(radius*2,radius*2),new THREE.MeshBasicMaterial({map:tex,transparent:true,fog:false,side:THREE.DoubleSide,depthWrite:false}));g.add(body);
  const halo=glowSprite(0x8a52ff,radius*5.6,.66);halo.renderOrder=-30;g.add(halo);
  const halo2=glowSprite(0xe7d8ff,radius*3,.3);halo2.renderOrder=-29;g.add(halo2);
  const ring=new THREE.Mesh(ringGeo(radius*1.4,radius*2.05,72),new THREE.MeshBasicMaterial({map:ringTex('r'),color:0xb99aff,transparent:true,side:THREE.DoubleSide,depthWrite:false,fog:false,opacity:.8}));
  ring.rotation.x=Math.PI/2-.55;ring.rotation.y=.25;g.add(ring);
  g.userData={body,tex:{dispose(){tex.dispose()}},mat:body.material,ring,moon:null,radius,sway:true,halo};
  return g;
}
function makePlanet(kind,radius,rng,hue){
  if(kind==='mplogo')return makeLogoPlanet(radius);
  const st=PLANET_STYLES[kind]||PLANET_STYLES.gas;
  const sc=st.cols.map(c=>hue?shiftCss(c,hue):c),style=Object.assign({},st,{cols:sc});
  const g=new THREE.Group(),tex=planetTexture(style,rng);
  const mat=new THREE.MeshStandardMaterial({map:tex,roughness:st.rough,metalness:st.metal*.6,fog:false,envMapIntensity:.22,emissive:new THREE.Color(sc[0]),emissiveIntensity:st.emis||.05,emissiveMap:st.emis?tex:null});
  const body=new THREE.Mesh(new THREE.SphereGeometry(radius,36,24),mat);body.rotation.z=rnd(-.3,.3);g.add(body);
  const atmo=glowSprite(hue?shiftCss(st.atmo,hue):st.atmo,radius*(kind==='sun'?6.4:3.5),kind==='moon'?.25:.55);atmo.renderOrder=-30;g.add(atmo);
  let ring=null;
  if(st.ring){const rm=new THREE.MeshBasicMaterial({map:ringTex('r'),color:new THREE.Color(hue?shiftCss(st.ring,hue):st.ring),transparent:true,side:THREE.DoubleSide,depthWrite:false,fog:false,opacity:.85});
    ring=new THREE.Mesh(ringGeo(radius*1.35,radius*2.3,64),rm);ring.rotation.x=Math.PI/2-.42;ring.rotation.y=rnd(-.3,.3);g.add(ring)}
  let moon=null;
  if(kind==='moonpay'||kind==='eth'){moon=new THREE.Mesh(new THREE.SphereGeometry(radius*.2,20,14),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.35,emissive:0xffffff,emissiveIntensity:.35,fog:false}));moon.position.set(radius*1.75,radius*.55,radius*.4);g.add(moon);
    const mg=glowSprite(0xffffff,radius*1.2,.7);mg.position.copy(moon.position);g.add(mg)}
  g.userData={body,tex,mat,ring,moon,radius};
  return g;
}
function addPlanet(kind,x,y,z,radius,opts){
  opts=opts||{};const rng=mulberry32(opts.seed||rndi(1,1e9));
  const g=makePlanet(kind,radius,rng,opts.hue||0);g.position.set(x,y,z);scene.add(g);
  const p={g,x,y,z,r:radius,sf:opts.sf===undefined?.5:opts.sf,rot:rnd(.02,.07),hero:!!opts.hero,tint:new THREE.Color(PLANET_STYLES[kind]?PLANET_STYLES[kind].atmo:'#fff'),moonA:rnd(TAU),idle:opts.idle||0,home:!!opts.home,kind};
  planets.push(p);return p;
}
function disposePlanet(p){scene.remove(p.g);const u=p.g.userData;u.tex.dispose();u.mat.dispose();u.body.geometry.dispose();p.g.traverse(o=>{if(o.isSprite&&o.material)o.material.dispose()});if(u.ring){u.ring.geometry.dispose();u.ring.material.dispose()}if(u.moon){u.moon.geometry.dispose();u.moon.material.dispose()}}
function updatePlanets(dt,speed,t){
  for(let i=planets.length-1;i>=0;i--){const p=planets[i];
    p.z+=(speed*p.sf+p.idle)*dt;p.g.position.z=p.z;p.g.visible=p.home||Tube.amt<.5;   // planets step aside while the tunnel walls are up (the entry flash covers the swap)
    if(p.g.userData.sway){const u=p.g.userData;u.body.rotation.y=Math.sin(t*.35+p.moonA)*.3;u.body.rotation.x=Math.sin(t*.27+p.moonA*2)*.06;u.halo.material.opacity=.6+.08*Math.sin(t*1.7)}
    else p.g.userData.body.rotation.y+=p.rot*dt;
    if(p.g.userData.moon){p.moonA+=dt*.35;const r=p.r*1.9,m=p.g.userData.moon;m.position.set(Math.cos(p.moonA)*r,p.r*.45+Math.sin(p.moonA*.7)*p.r*.2,Math.sin(p.moonA)*r*.55)}
    if(p.z>200+p.r*2||p.dead){disposePlanet(p);planets.splice(i,1)}}
}
function clearPlanets(homeOnly){for(let i=planets.length-1;i>=0;i--){if(homeOnly&&!planets[i].home)continue;disposePlanet(planets[i]);planets.splice(i,1)}}

/* nearest planet drives the key light direction + tint */
const keyDir=new THREE.Vector3(-.5,.8,.3),keyTarget=new THREE.Vector3(),keyCol=new THREE.Color();
function updateKeyLight(dt,px){
  let best=null,bd=1e9;
  for(const p of planets){const d=Math.hypot(p.x,p.y*.6,p.z+30)-p.r;if(d<bd){bd=d;best=p}}
  /* light comes from the nearest planet's side, but always from the camera-facing hemisphere so planets read lit, not silhouetted */
  if(best){const sx=best.x-px<0?-1:1;keyTarget.set(sx*(8+Math.min(20,Math.abs(best.x-px)*.3)),14+Math.max(-6,Math.min(10,best.y*.2)),24).normalize()}else keyTarget.set(-.5,.8,.3).normalize();
  keyDir.lerp(keyTarget,1-Math.exp(-1.4*dt));
  keyLight.position.copy(keyDir).multiplyScalar(40);keyLight.position.x+=px;
  keyLight.target.position.set(px,0,0);
  keyCol.copy(pal.key);if(best)keyCol.lerp(best.tint,.28);keyLight.color.copy(keyCol);
  hemi.color.copy(pal.key).lerp(pal.low,.4);hemi.groundColor.copy(pal.mid).multiplyScalar(.6);
}

/* ---------- tunnel + black hole (warp) ---------- */
const tunnelMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending,fog:false,
  uniforms:{uTime:{value:0},uA:{value:0},uC1:{value:new THREE.Color(0x8b3dff)},uC2:{value:new THREE.Color(0xffffff)},uScroll:{value:0}},
  vertexShader:'varying vec2 vUv;varying float vZ;void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vZ=wp.z;gl_Position=projectionMatrix*viewMatrix*wp;}',
  fragmentShader:`uniform float uTime,uA,uScroll;uniform vec3 uC1,uC2;varying vec2 vUv;varying float vZ;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){
  float ang=vUv.x*6.2831853;float d=-vZ;
  float s=vZ-uScroll*1.2;
  float rings=pow(.5+.5*sin(s*.5),10.);
  float streak=0.;
  for(int i=0;i<3;i++){float f=float(i);float a=ang*(5.+f*3.)+s*.02*(f+1.)+uTime*(1.+f*.6);streak+=pow(.5+.5*sin(a+sin(s*.04+f)*3.),9.)*(.6-f*.12);}
  float fade=smoothstep(260.,20.,d)*smoothstep(-6.,10.,d);
  vec3 c=mix(uC1,uC2,clamp(streak*.7+rings*.6,0.,1.));
  float a=(streak*.75+rings*.55+.12)*fade*uA;
  gl_FragColor=vec4(c*(.7+streak),a);}`});
const tunnel=new THREE.Mesh(new THREE.CylinderGeometry(8.5,8.5,520,40,1,true),tunnelMat);
tunnel.rotation.x=Math.PI/2;tunnel.position.set(0,1.6,-220);tunnel.visible=false;tunnel.frustumCulled=false;tunnel.renderOrder=3;scene.add(tunnel);
const holeGroup=new THREE.Group();holeGroup.visible=false;scene.add(holeGroup);
const holeDisc=new THREE.Mesh(new THREE.CircleGeometry(1,48),new THREE.MeshBasicMaterial({color:0x000000,fog:false}));holeDisc.renderOrder=2;holeGroup.add(holeDisc);
const holeSwirl=new THREE.Mesh(new THREE.RingGeometry(1,2.7,64,1),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
  uniforms:{uTime:{value:0},uC1:{value:new THREE.Color(0xb57bff)},uC2:{value:new THREE.Color(0xff6a3c)}},
  vertexShader:'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float uTime;uniform vec3 uC1,uC2;varying vec2 vP;
void main(){float r=length(vP);float a=atan(vP.y,vP.x);float k=(r-1.)/1.7;
  float sw=.5+.5*sin(a*3.+log(r)*7.-uTime*3.);float sw2=.5+.5*sin(a*5.-r*8.+uTime*2.);
  vec3 c=mix(uC2,uC1,k);float al=(1.-k)*(.35+.65*sw)*(.6+.4*sw2)*smoothstep(0.,.08,k);
  gl_FragColor=vec4(c*1.6,al);}`}));
holeSwirl.renderOrder=4;holeGroup.add(holeSwirl);
const holeGlow=glowSprite(0xb57bff,9,.8);holeGlow.renderOrder=1;holeGroup.add(holeGlow);

/* ---------- post: custom bloom (high quality only) ---------- */
const Post={on:false,ready:false,w:2,h:2};
Post.init=function(){
  if(Post.ready)return true;
  try{
    const o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false};
    const so=Object.assign({},o,{depthBuffer:true});
    Post.rtS=(renderer.capabilities.isWebGL2&&THREE.WebGLMultisampleRenderTarget)?new THREE.WebGLMultisampleRenderTarget(4,4,so):new THREE.WebGLRenderTarget(4,4,so);
    Post.rtA=new THREE.WebGLRenderTarget(4,4,o);Post.rtB=new THREE.WebGLRenderTarget(4,4,o);
    const vs='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
    Post.mBright=new THREE.ShaderMaterial({uniforms:{t:{value:null}},vertexShader:vs,depthTest:false,depthWrite:false,
      fragmentShader:'uniform sampler2D t;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(max(c.r,c.g),c.b);float k=smoothstep(.78,1.05,l);gl_FragColor=vec4(c*k,1.);}'});
    Post.mBlur=new THREE.ShaderMaterial({uniforms:{t:{value:null},d:{value:new THREE.Vector2(1,0)}},vertexShader:vs,depthTest:false,depthWrite:false,
      fragmentShader:'uniform sampler2D t;uniform vec2 d;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*.2270270;c+=(texture2D(t,vUv+d*1.3846).rgb+texture2D(t,vUv-d*1.3846).rgb)*.3162162;c+=(texture2D(t,vUv+d*3.2308).rgb+texture2D(t,vUv-d*3.2308).rgb)*.0702703;gl_FragColor=vec4(c,1.);}'});
    Post.mComp=new THREE.ShaderMaterial({uniforms:{tS:{value:null},tB:{value:null},uBloom:{value:.6},uWarp:{value:0}},vertexShader:vs,depthTest:false,depthWrite:false,
      fragmentShader:`uniform sampler2D tS,tB;uniform float uBloom,uWarp;varying vec2 vUv;
void main(){vec2 d=vUv-.5;float r=length(d);vec3 c;
  if(uWarp>.01){float s=uWarp*.2;c=vec3(0.);for(int i=0;i<6;i++){float k=float(i)/5.;vec2 uv=.5+d*(1.-s*k*(.45+r));c.r+=texture2D(tS,uv+d*s*.03).r;c.g+=texture2D(tS,uv).g;c.b+=texture2D(tS,uv-d*s*.03).b;}c/=6.;}
  else c=texture2D(tS,vUv).rgb;
  c+=texture2D(tB,vUv).rgb*uBloom;gl_FragColor=vec4(c,1.);}`});
    Post.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),Post.mBright);Post.quad.frustumCulled=false;
    Post.qs=new THREE.Scene();Post.qs.add(Post.quad);Post.qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    Post.ready=true;Post.resize(Post.w,Post.h);return true;
  }catch(e){console.warn('bloom unavailable',e);Post.ready=false;return false}
};
Post.resize=function(w,h){Post.w=w;Post.h=h;if(!Post.ready)return;Post.rtS.setSize(w,h);const bw=Math.max(2,w>>2),bh=Math.max(2,h>>2);Post.rtA.setSize(bw,bh);Post.rtB.setSize(bw,bh);Post.mBlur.userData.px=[1/bw,1/bh]};
Post.pass=function(mat,src,dst){Post.quad.material=mat;if(mat.uniforms.t)mat.uniforms.t.value=src;renderer.setRenderTarget(dst);renderer.render(Post.qs,Post.qc)};
Post.render=function(warp){
  renderer.setRenderTarget(Post.rtS);renderer.render(scene,camera);
  Post.pass(Post.mBright,Post.rtS.texture,Post.rtA);
  const px=Post.mBlur.userData.px;
  for(let i=0;i<2;i++){Post.mBlur.uniforms.d.value.set(px[0]*(1+i),0);Post.pass(Post.mBlur,Post.rtA.texture,Post.rtB);Post.mBlur.uniforms.d.value.set(0,px[1]*(1+i));Post.pass(Post.mBlur,Post.rtB.texture,Post.rtA)}
  Post.mComp.uniforms.tS.value=Post.rtS.texture;Post.mComp.uniforms.tB.value=Post.rtA.texture;Post.mComp.uniforms.uWarp.value=warp;
  Post.quad.material=Post.mComp;renderer.setRenderTarget(null);renderer.render(Post.qs,Post.qc);
};

/* ---------- sizing / quality ---------- */
let viewW=1,viewH=1,aspect=1;
function resize(){
  viewW=Math.max(1,window.innerWidth);viewH=Math.max(1,window.innerHeight);aspect=viewW/viewH;
  const pr=Math.min(window.devicePixelRatio||1,Q.pr);
  renderer.setPixelRatio(pr);renderer.setSize(viewW,viewH,false);
  camera.aspect=aspect;camera.updateProjectionMatrix();
  skyMat.uniforms.uAsp.value=aspect;
  const dw=Math.floor(viewW*pr),dh=Math.floor(viewH*pr);Post.w=dw;Post.h=dh;if(Post.ready)Post.resize(dw,dh);
  const sc=dh/(2*Math.tan(camera.fov*Math.PI/360));glowFX.mat.uniforms.uScale.value=sc;confettiFX.mat.uniforms.uScale.value=sc;
  stars.material.uniforms.uPR.value=pr*.9;rails.material.uniforms.uPR.value=pr;sparks.material.uniforms.uPR.value=pr;
}
function setQuality(level){
  qLevel=level;Q=QUALITY[level];
  Post.on=Q.bloom&&Post.init();if(!Q.bloom)Post.on=false;
  skyMat.uniforms.uOct.value=Q.oct;stars.geometry.setDrawRange(0,Q.stars);sparks.geometry.setDrawRange(0,Q.sparks);resize();
}
function applyQualitySetting(){
  const s=Settings.quality;
  setQuality(s==='auto'?qLevel:s);
}
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',()=>setTimeout(resize,200));

/* ---------- per-frame world uniforms ---------- */
function updateGfx(dt,time,scroll,speed,sx){
  if(palT<1){palT=Math.min(1,palT+dt/palDur);const e=easeInOut(palT);for(const k of PAL_KEYS)pal[k].copy(palFrom[k]).lerp(palTo[k],e)}
  scene.fog.color.copy(pal.fog).lerp(pal.low,.3);renderer.setClearColor(pal.top);   // distant things fade toward the horizon glow
  skyMat.uniforms.uTime.value=time;skyMat.uniforms.uDrift.value=scroll*.0004;skyMat.uniforms.uBright.value=1-.62*Tube.amt;   // dim sky behind the tunnel rings
  for(const m of sideMats)m.visible=Tube.amt<.5;
  stars.material.uniforms.uScroll.value=scroll*.9;stars.material.uniforms.uTime.value=time;
  sparks.material.uniforms.uScroll.value=scroll;sparks.material.uniforms.uTime.value=time;
  for(const m of sideMats)m.uniforms.uScroll.value=scroll;
  updateMarkers(time,scroll);
  rails.material.uniforms.uScroll.value=scroll;rails.material.uniforms.uTime.value=time;rails.material.uniforms.uTint.value.copy(pal.rail).lerp(_white,.35);
  for(const m of ribbonMats){m.uniforms.uScroll.value=scroll}
  tunnelMat.uniforms.uTime.value=time;tunnelMat.uniforms.uScroll.value=scroll;
  holeSwirl.material.uniforms.uTime.value=time;
}
const _white=new THREE.Color(1,1,1);
