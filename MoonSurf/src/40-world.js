/* ===== World: obstacles, coins, power-ups, pattern generator, launchpad, cheering platforms ===== */
/* ---------- coins (instanced) ---------- */
const COIN_TYPES=[
  {id:'moon',val:5,col:'#8b3dff',rim:0xb57bff,glow:'#b57bff'},
  {id:'sol',val:15,col:'#14c7a0',rim:0x35f0d0,glow:'#35f0d0'},
  {id:'eth',val:25,col:'#627eea',rim:0x9aaaff,glow:'#8ea2ff'},
  {id:'btc',val:50,col:'#f7931a',rim:0xffb454,glow:'#ffb454'}
];
function coinFace(type){
  return mpTex(128,128,(g,w,h)=>{
    const rg=g.createRadialGradient(50,44,6,64,64,64);rg.addColorStop(0,'#ffffff');rg.addColorStop(.25,type.glow);rg.addColorStop(1,type.col);
    g.fillStyle=rg;g.beginPath();g.arc(64,64,62,0,TAU);g.fill();
    g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=5;g.beginPath();g.arc(64,64,54,0,TAU);g.stroke();
    g.fillStyle='#fff';g.strokeStyle='#fff';
    if(type.id==='moon'){g.fillStyle='#fff';rrect(g,29,29,70,70,18);g.fill();drawMP(g,33,33,62)}   // the Moon Coin carries the logo mark
    else if(type.id==='btc'){g.font='900 78px system-ui,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('B',64,70);g.lineWidth=6;g.beginPath();g.moveTo(56,24);g.lineTo(56,36);g.moveTo(72,24);g.lineTo(72,36);g.moveTo(56,92);g.lineTo(56,104);g.moveTo(72,92);g.lineTo(72,104);g.stroke()}
    else if(type.id==='eth'){g.fillStyle='#fff';g.beginPath();g.moveTo(64,18);g.lineTo(92,64);g.lineTo(64,80);g.lineTo(36,64);g.closePath();g.fill();g.fillStyle='rgba(235,240,255,.8)';g.beginPath();g.moveTo(64,90);g.lineTo(92,74);g.lineTo(64,112);g.lineTo(36,74);g.closePath();g.fill()}
    else{for(let i=0;i<3;i++){const y=34+i*24,s=i===1?-1:1;g.beginPath();g.moveTo(34,y+(s>0?0:16));g.lineTo(94,y+(s>0?0:16));g.lineTo(94+(s>0?-10:10)*0,y+(s>0?0:16));g.closePath();
      g.beginPath();if(s>0){g.moveTo(40,y);g.lineTo(98,y);g.lineTo(88,y+16);g.lineTo(30,y+16)}else{g.moveTo(30,y);g.lineTo(88,y);g.lineTo(98,y+16);g.lineTo(40,y+16)}g.closePath();g.fill()}}
  });
}
const coinFaceGeo=new THREE.CircleGeometry(.42,30);
const coinRimGeo=new THREE.CylinderGeometry(.42,.42,.09,30,1,true);coinRimGeo.rotateX(Math.PI/2);
const COIN_MAX=240;
const coinMeshes=COIN_TYPES.map(t=>{
  const tex=coinFace(t);
  const face=new THREE.InstancedMesh(coinFaceGeo,new THREE.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.6,metalness:.4,roughness:.35,side:THREE.DoubleSide,envMapIntensity:1}),COIN_MAX);
  const rim=new THREE.InstancedMesh(coinRimGeo,new THREE.MeshStandardMaterial({color:t.rim,emissive:t.rim,emissiveIntensity:.55,metalness:.8,roughness:.3}),COIN_MAX);
  for(const m of[face,rim]){m.frustumCulled=false;m.count=0;scene.add(m)}
  return{face,rim,n:0};
});
const coins=[];
for(let i=0;i<COIN_MAX;i++)coins.push({on:false,type:0,x:0,y:0,z:0,spin:0,grp:null,fly:0});
let coinGroupId=0;
function addCoin(type,x,y,z,grp){
  for(let i=0;i<COIN_MAX;i++){const c=coins[i];if(!c.on){c.on=true;c.type=type;c.x=x;c.y=y;c.z=z;c.spin=rnd(TAU);c.grp=grp||null;c.fly=0;if(grp)grp.live++;return c}}
  return null;
}
function coinTier(){const d=difficulty(),r=Math.random();if(r<.04+d*.04)return 3;if(r<.1+d*.08)return 2;if(r<.2+d*.1)return 1;return 0}
const _cm=new THREE.Matrix4(),_cq=new THREE.Quaternion(),_ce=new THREE.Euler(),_cp=new THREE.Vector3(),_cs=new THREE.Vector3(1,1,1);
function updateCoins(dt,speed,t){
  for(const m of coinMeshes)m.n=0;
  const ph=P.sliding?.8:1.7;
  for(let i=0;i<COIN_MAX;i++){
    const c=coins[i];if(!c.on)continue;
    c.z+=speed*dt;c.spin+=dt*3.4;
    if(G.magnet>0&&c.z>-18&&c.z<2&&G.mode!=='dying'){c.fly=Math.min(1,c.fly+dt*3);const k=1-Math.exp(-(5+c.fly*9)*dt);c.x+=(P.x-c.x)*k;c.y+=(P.y+.9-c.y)*k}
    if(G.mode==='run'||G.mode==='warp'){
      if(Math.abs(c.z)<1&&Math.abs(c.x-P.x)<(c.fly?1.2:.85)&&c.y>P.y-.45&&c.y<P.y+ph+.35){collectCoin(c);c.on=false;continue}
    }
    if(c.z>5.5){if(c.grp){c.grp.live--;if(c.grp.got>0&&!c.grp.broke){c.grp.broke=true;comboBreak()}}c.on=false;continue}
    const m=coinMeshes[c.type];if(m.n>=COIN_MAX)continue;
    const cs=.15+.85*easeOut(smooth(-172,-106,c.z));_cs.set(cs,cs,cs);   // spawn far away, grow as they approach
    _ce.set(0,c.spin,0);_cq.setFromEuler(_ce);_cp.set(c.x,c.y+Math.sin(t*3+i)*.05,c.z);_cm.compose(_cp,_cq,_cs);
    m.face.setMatrixAt(m.n,_cm);m.rim.setMatrixAt(m.n,_cm);m.n++;
  }
  for(const m of coinMeshes){m.face.count=m.rim.count=m.n;m.face.instanceMatrix.needsUpdate=m.rim.instanceMatrix.needsUpdate=true}
}
function clearCoins(){for(const c of coins){c.on=false;c.grp=null}}

/* ---------- pooled entity objects ---------- */
const pools={};
function acquire(kind){const p=pools[kind]||(pools[kind]=[]);let o=p.pop();if(!o)o=BUILD[kind]();o.visible=true;scene.add(o);return o}
function release(kind,o){scene.remove(o);o.visible=false;(pools[kind]||(pools[kind]=[])).push(o)}
const OBM={
  rock:std(0x6b5a88,{roughness:.8,metalness:.1,flatShading:true,emissive:0x4a1020,emissiveIntensity:.8,envMapIntensity:.5}),
  post:std(0x2c2640,{metalness:.8,roughness:.3,emissive:0x220018,emissiveIntensity:.5}),
  beam:addMat(0xff3a6e,1),
  holeDisc:basic(0x000000),
  mine:std(0x24101c,{roughness:.4,metalness:.5,emissive:0x300814,emissiveIntensity:.6}),
  candle:std(0xd0173f,{roughness:.3,metalness:.2,emissive:0xa00a2a,emissiveIntensity:1,envMapIntensity:.8}),
  wallSide:std(0x6a0a22,{roughness:.5,emissive:0x40000f,emissiveIntensity:.8}),
  warn:addMat(0xff3a5c,.9)
};
const holeEntMat=holeSwirl.material.clone();holeEntMat.uniforms={uTime:{value:0},uC1:{value:new THREE.Color(0xb57bff)},uC2:{value:new THREE.Color(0xff4a3c)}};
const holeSwirlGeo=new THREE.RingGeometry(.8,2.1,40,1);
const warnRingGeo=(()=>{const g=new THREE.RingGeometry(.55,.98,32);g.rotateX(-Math.PI/2);return g})();
TEX.excl=canTex(64,64,(g)=>{g.fillStyle='#ff3a5c';g.beginPath();g.arc(32,32,29,0,TAU);g.fill();g.fillStyle='#fff';g.font='900 44px system-ui,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('!',32,35)});
TEX.cloud=canTex(128,128,(g,w,h)=>{const rg=g.createRadialGradient(64,64,4,64,64,62);rg.addColorStop(0,'rgba(20,8,36,1)');rg.addColorStop(.55,'rgba(14,5,28,.85)');rg.addColorStop(1,'rgba(8,2,18,0)');g.fillStyle=rg;g.fillRect(0,0,w,h);
  for(let i=0;i<10;i++){const x=rnd(24,104),y=rnd(24,104),r=rnd(14,30),r2=g.createRadialGradient(x,y,0,x,y,r);r2.addColorStop(0,'rgba(30,10,50,.7)');r2.addColorStop(1,'rgba(8,2,18,0)');g.fillStyle=r2;g.fillRect(x-r,y-r,r*2,r*2)}});
TEX.arrows=canTex(128,256,(g,w,h)=>{g.fillStyle='#1a0a40';g.fillRect(0,0,w,h);g.strokeStyle='#d9c0ff';g.lineWidth=14;g.lineCap='round';g.lineJoin='round';
  for(let i=0;i<3;i++){const y=40+i*70;g.beginPath();g.moveTo(24,y+36);g.lineTo(64,y);g.lineTo(104,y+36);g.stroke()}});
const BUILD={};
/* soft glow cast on the lane under every obstacle, so the player can tell which lane it is in (also pulses brightly while it is still far away = early warning) */
const decalGeo=(()=>{const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);return g})();
function mkDecal(color,w,d,op){const m=new THREE.Mesh(decalGeo,new THREE.MeshBasicMaterial({map:TEX.soft,color,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));m.scale.set(w,1,d);m.position.y=.035;m.renderOrder=-4;m.userData.op=op;return m}
TEX.stripeP=canTex(128,32,(g,w,h)=>{g.fillStyle='#4a1fc0';g.fillRect(0,0,w,h);g.fillStyle='#f0e4ff';for(let x=-h;x<w+h;x+=32){g.beginPath();g.moveTo(x,h);g.lineTo(x+14,h);g.lineTo(x+14+h,0);g.lineTo(x+h,0);g.closePath();g.fill()}});
TEX.stripeC=canTex(128,32,(g,w,h)=>{g.fillStyle='#0b6a8a';g.fillRect(0,0,w,h);g.fillStyle='#e0fbff';for(let x=-h;x<w+h;x+=32){g.beginPath();g.moveTo(x,h);g.lineTo(x+14,h);g.lineTo(x+14+h,0);g.lineTo(x+h,0);g.closePath();g.fill()}});
OBM.stripeP=new THREE.MeshStandardMaterial({map:TEX.stripeP,emissiveMap:TEX.stripeP,emissive:0xffffff,emissiveIntensity:.95,roughness:.45});
OBM.stripeC=new THREE.MeshStandardMaterial({map:TEX.stripeC,emissiveMap:TEX.stripeC,emissive:0xffffff,emissiveIntensity:.95,roughness:.45});
BUILD.A=()=>{const g=new THREE.Group(),rocks=[];
  for(const c of[[-.5,.42,.05,.62],[.52,.36,.1,.55],[0,.55,-.12,.74]]){const r=new THREE.Mesh(rockGeo,OBM.rock);r.position.set(c[0],c[1],c[2]);r.scale.set(c[3],c[3]*.78,c[3]);r.rotation.set(rnd(3),rnd(3),rnd(3));g.add(r);rocks.push(r)}
  const gl=glowSprite(0xff6a2a,3.2,.38);gl.position.y=.5;g.add(gl);
  const tr=glowSprite(0xff9a4a,2.6,.7);tr.position.set(0,.7,-1.8);tr.visible=false;g.add(tr);
  const dec=mkDecal(0xff7a30,3.5,3.3,.5);g.add(dec);
  g.userData={rocks,gl,tr,dec};return g};
BUILD.L=()=>{const g=new THREE.Group(),beams=[];
  for(const sx of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.1,.13,4.3,10),OBM.post);p.position.set(sx*.95,2.15,0);g.add(p);const tip=glowSprite(0xff3a6e,.9,.95);tip.position.set(sx*.95,4.3,0);g.add(tip)}
  for(const y of[1.2,2.2,3.2]){const b=new THREE.Mesh(new THREE.BoxGeometry(1.8,.08,.08),OBM.beam);b.position.y=y;g.add(b);beams.push(b);const gl=glowSprite(0xff3a6e,1.6,.5);gl.position.y=y;gl.scale.set(2.6,.8,1);g.add(gl)}
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(1.85,3.05),addMat(0xff2a5a,.1));panel.position.y=2.55;g.add(panel);
  const dec=mkDecal(0xff3a6e,2.8,2.1,.55);g.add(dec);
  g.userData={beams,panel,dec};return g};
function wallBuilder(n){return()=>{const w=n===1?1.9:4.1,g=new THREE.Group();
  const geo=new THREE.BoxGeometry(w,3.8,.9);
  const front=new THREE.MeshStandardMaterial({map:n===1?TEX.wall1:TEX.wall2,emissiveMap:n===1?TEX.wall1:TEX.wall2,emissive:0xffffff,emissiveIntensity:.8,roughness:.5});
  const box=new THREE.Mesh(geo,[OBM.wallSide,OBM.wallSide,OBM.wallSide,OBM.wallSide,front,OBM.wallSide]);box.position.y=1.9;g.add(box);
  const ed=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0xff7a96}));ed.position.y=1.9;g.add(ed);
  const gl=glowSprite(0xff2a5a,w*2.2,.3);gl.position.set(0,1.9,.6);g.add(gl);
  const dec=mkDecal(0xff3a5a,w*1.4,2.7,.5);g.add(dec);g.userData={w,dec};return g}}
BUILD.W1=wallBuilder(1);BUILD.W2=wallBuilder(2);
BUILD.H=()=>{const g=new THREE.Group();
  const disc=new THREE.Mesh(new THREE.CircleGeometry(.85,32),OBM.holeDisc);disc.position.y=1.3;g.add(disc);
  const sw=new THREE.Mesh(holeSwirlGeo,holeEntMat);sw.position.y=1.3;sw.scale.setScalar(.82);g.add(sw);   // swirl kept inside its own lane
  const gl=glowSprite(0xb04aff,4.6,.7);gl.position.y=1.3;g.add(gl);
  const gr=new THREE.Mesh(warnRingGeo,addMat(0xb04aff,.6));gr.position.y=.04;gr.scale.setScalar(1.15);g.add(gr);
  const dec=mkDecal(0xb04aff,3.4,3.4,.42);g.add(dec);
  g.userData={disc,sw,gl,gr,dec};return g};
/* tunnel-only traps: Spin Bar (slide under, like a laser gate) and Pulse Barrier (jump over, like an asteroid) */
BUILD.R=()=>{const g=new THREE.Group(),bars=[],hubs=[];
  for(const sx of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,3.9,10),OBM.post);p.position.set(sx*.95,1.95,0);g.add(p);const tip=glowSprite(0xc27bff,.9,.95);tip.position.set(sx*.95,3.9,0);g.add(tip);
    const hub=new THREE.Mesh(new THREE.TorusGeometry(.2,.04,8,18),std(0xe6d4ff,{emissive:0xc27bff,emissiveIntensity:.9}));hub.position.set(sx*.95,1.25,0);hub.rotation.y=Math.PI/2;g.add(hub);hubs.push(hub)}
  for(const y of[1.25,2.3,3.35]){const b=new THREE.Mesh(new THREE.BoxGeometry(1.8,.24,.24),OBM.stripeP);b.position.y=y;g.add(b);bars.push(b);const gl=glowSprite(0xc27bff,1.7,.5);gl.position.y=y;gl.scale.set(2.7,.9,1);g.add(gl)}
  const dec=mkDecal(0xc27bff,2.9,2.2,.55);g.add(dec);
  g.userData={bars,hubs,dec};return g};
BUILD.T=()=>{const g=new THREE.Group(),bars=[],hubs=[];
  for(const sx of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,.8,10),OBM.post);p.position.set(sx*.95,.4,0);g.add(p);const tip=glowSprite(0x62f0ff,.8,.95);tip.position.set(sx*.95,.85,0);g.add(tip);
    const hub=new THREE.Mesh(new THREE.TorusGeometry(.2,.04,8,18),std(0xe0fbff,{emissive:0x62f0ff,emissiveIntensity:.9}));hub.position.set(sx*.95,.4,0);hub.rotation.y=Math.PI/2;g.add(hub);hubs.push(hub)}
  const b=new THREE.Mesh(new THREE.BoxGeometry(1.8,.3,.3),OBM.stripeC);b.position.y=.4;g.add(b);bars.push(b);const gl=glowSprite(0x62f0ff,1.8,.55);gl.position.y=.4;gl.scale.set(2.8,1,1);g.add(gl);
  const dec=mkDecal(0x62f0ff,3.0,2.4,.55);g.add(dec);
  g.userData={bars,hubs,dec};return g};
BUILD.M=()=>{const g=new THREE.Group(),body=new THREE.Group();g.add(body);
  const s=new THREE.Mesh(new THREE.SphereGeometry(.36,14,10),OBM.mine);s.position.y=.5;body.add(s);
  const sp=new THREE.ConeGeometry(.09,.32,6);
  for(let i=0;i<12;i++){const y=1-(i+.5)/6,r=Math.sqrt(1-y*y),a=i*2.399963,n=new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);const c=new THREE.Mesh(sp,OBM.mine);c.position.copy(n).multiplyScalar(.5);c.position.y+=.5;c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),n);body.add(c)}
  const led=glowSprite(0xff2a50,.9,1);led.position.y=.9;body.add(led);
  const dec=mkDecal(0xff3a5c,2.5,2.5,.5);g.add(dec);
  g.userData={body,led,dec};return g};
BUILD.C=()=>{const g=new THREE.Group();
  const b=new THREE.Mesh(new THREE.BoxGeometry(1.15,2.5,.8),OBM.candle);b.position.y=1.6;g.add(b);
  const wk=new THREE.Mesh(new THREE.BoxGeometry(.09,3.5,.09),OBM.candle);wk.position.y=1.75;g.add(wk);
  const gl=glowSprite(0xff2a50,3.6,.45);gl.position.y=1.6;g.add(gl);
  const ed=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.15,2.5,.8)),new THREE.LineBasicMaterial({color:0xffa0b4}));ed.position.y=1.6;g.add(ed);
  const dec=mkDecal(0xff3a5c,2.2,2.2,.5);g.add(dec);
  g.userData={dec};return g};
BUILD.WARN=()=>{const g=new THREE.Group();const r=new THREE.Mesh(warnRingGeo,addMat(0xff3a5c,.9));r.position.y=.05;r.scale.setScalar(1.5);g.add(r);
  const m=new THREE.Mesh(warnRingGeo,addMat(0xff9a6a,.6));m.position.y=.06;m.scale.setScalar(.8);g.add(m);
  const ex=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.excl,transparent:true,depthWrite:false,fog:false}));ex.position.y=2.6;ex.scale.set(1.1,1.1,1);g.add(ex);
  g.userData={r,m,ex};return g};
BUILD.FUD=()=>{const g=new THREE.Group(),sp=[];
  for(let i=0;i<7;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.cloud,color:0x1a0830,transparent:true,opacity:.92,depthWrite:false}));const k=rnd(2.6,4.4);s.scale.set(k*1.4,k,1);s.position.set(rnd(-1.6,1.6),rnd(-.2,1.2),rnd(-.8,.8));g.add(s);sp.push(s);s.userData.o=rnd(TAU)}
  const bolt=glowSprite(0xc8a8ff,3.2,0);bolt.position.set(0,.6,.9);g.add(bolt);
  g.userData={sp,bolt};return g};
BUILD.RAMP=()=>{const g=new THREE.Group();
  const geo=new THREE.BoxGeometry(1.8,.14,3.4);
  const top=new THREE.MeshStandardMaterial({map:TEX.arrows,emissiveMap:TEX.arrows,emissive:0xffffff,emissiveIntensity:.9,roughness:.4});top.map.wrapS=top.map.wrapT=THREE.RepeatWrapping;
  const slab=new THREE.Mesh(geo,[OBM.post,OBM.post,top,OBM.post,OBM.post,OBM.post]);slab.rotation.x=.27;slab.position.y=.38;g.add(slab);
  const ed=new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0xe8d8ff}));ed.rotation.x=.27;ed.position.y=.38;g.add(ed);
  const gl=glowSprite(0xb57bff,5,.7);gl.position.set(0,.6,-1);g.add(gl);
  const lab=glowSprite(0xffffff,1.4,.9);lab.position.set(0,1.6,0);g.add(lab);
  g.userData={slab,gl,lab};return g};
BUILD.shield=()=>{const g=new THREE.Group();const m=new THREE.Mesh(new THREE.PlaneGeometry(.95,.95),new THREE.MeshBasicMaterial({map:shieldTex(),transparent:true,side:THREE.DoubleSide}));g.add(m);
  const gl=glowSprite(0xb57bff,2.8,.8);g.add(gl);g.userData={m,gl};g.position.y=1;return g};
BUILD.magnet=()=>{const g=new THREE.Group();const tor=new THREE.Mesh(new THREE.TorusGeometry(.36,.13,10,20,Math.PI),std(0xff3a6e,{emissive:0xff1a50,emissiveIntensity:.7,metalness:.5,roughness:.3}));tor.rotation.z=0;tor.position.y=-.1;g.add(tor);
  for(const sx of[-1,1]){const t=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.18,10),std(0xffffff,{emissive:0xffffff,emissiveIntensity:.5}));t.position.set(sx*.36,-.19,0);g.add(t)}
  const gl=glowSprite(0xff5d8a,2.8,.8);g.add(gl);g.userData={m:tor,gl};return g};
BUILD.passport=()=>{const g=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(.62,.84,.12),[std(0x4a14b8),std(0x4a14b8),std(0x4a14b8),std(0x4a14b8),new THREE.MeshStandardMaterial({map:passportTex(),emissiveMap:passportTex(),emissive:0xffffff,emissiveIntensity:.5,roughness:.4}),std(0x4a14b8)]);g.add(b);
  const gl=glowSprite(0xffd250,2.8,.8);g.add(gl);g.userData={m:b,gl};return g};
function shieldTex(){return canTex(128,128,(g,w,h)=>{g.drawImage(TEX.badge.image,0,0);g.strokeStyle='#5a14d4';g.lineWidth=14;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(38,66);g.lineTo(58,86);g.lineTo(92,44);g.stroke();g.strokeStyle='#fff';g.lineWidth=8;g.stroke()})}
function passportTex(){return canTex(128,170,(g,w,h)=>{const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#7b2cff');gr.addColorStop(1,'#3a0e96');g.fillStyle=gr;g.fillRect(0,0,w,h);g.strokeStyle='#ffd250';g.lineWidth=4;g.strokeRect(8,8,w-16,h-16);
  g.fillStyle='#fff';g.beginPath();g.arc(64,64,26,0,TAU);g.fill();g.fillStyle='#ffd250';g.font='900 15px system-ui,Arial';g.textAlign='center';g.fillText('PASSPORT',64,126);g.font='900 22px system-ui';g.fillText('★',64,152)})}

/* ---------- difficulty / reachability model ---------- */
function difficulty(){return clamp((G.score+G.galaxy*3600)/13000,0,1.3)}
const ACT={'.':0,A:1,M:1,T:1,L:2,R:2};   // 1 = needs a jump, 2 = needs a slide (R/T are tunnel-only variants)
function reachNeed(a,b){
  const d=Math.abs(a.lane-b.lane),laneT=d===0?0:d===1?.36:.62;let actT=0;
  if(a.act&&b.act)actT=a.act===b.act?.82:.72;else if(a.act||b.act)actT=.3;
  return Math.max(laneT,actT)+(laneT>0&&actT>0?.12:0);
}
const Spawn={cursor:0,gap:0,S:[],path:{lane:1,act:0},rows:0,nextPU:12,t:0,fudT:20,rowT:0,grace:2.6,bear:0,tube:false};
function spawnReset(){Spawn.cursor=0;Spawn.gap=30;Spawn.S=[{lane:0,act:0},{lane:1,act:0},{lane:2,act:0}];Spawn.path={lane:1,act:0};Spawn.rows=0;Spawn.nextPU=10;Spawn.t=0;Spawn.fudT=22;Spawn.grace=2.6;Spawn.bear=0;Spawn.tube=false}
function candidateRow(sc,d){
  const tube=!!Spawn.tube;
  const avail=['A'];if(sc>=300)avail.push('W','L','A');if(sc>=1900)avail.push('H');
  const shapes=[['one',6]];
  if(sc>=900)shapes.push(['two',3.4]);if(sc>=1200)shapes.push(['wallPair',2]);
  if(sc>=1500)shapes.push(['allJump',1.2]);if(sc>=1900)shapes.push(['allSlide',1.2]);
  if(sc>=3000)shapes.push(['mixed',2.4]);
  if(tube)shapes.push(['allSlide',2.2]);
  let tot=0;for(const s of shapes)tot+=s[1];let r=Math.random()*tot,shape='one';for(const s of shapes){r-=s[1];if(r<=0){shape=s[0];break}}
  const c=['.','.','.'],lane=rndi(0,2);
  if(shape==='one')c[lane]=pick(avail);
  else if(shape==='two'){const o=[0,1,2];o.splice(lane,1);c[lane]=pick(avail);c[pick(o)]=pick(avail)}
  else if(shape==='wallPair'){const l=Math.random()<.5?0:1;c[l]=c[l+1]='W';const f=l===0?2:0;if(Math.random()<.4)c[f]='A'}
  else if(shape==='allJump'){c[0]=c[1]=c[2]='A'}
  else if(shape==='allSlide'){c[0]=c[1]=c[2]='L'}
  else if(shape==='mixed'){const pool=['A','L','W','H'];for(let i=0;i<3;i++)c[i]=Math.random()<.2?'.':pick(pool)}
  // inside the tunnel, many slide gates become rotating light bars and some asteroids become pulse barriers
  if(tube){for(let i=0;i<3;i++){if(c[i]==='L')c[i]=Math.random()<.75?'R':'L';else if(c[i]==='A'&&Math.random()<.35)c[i]='T'}}
  // Bearling traps (drop in later)
  if(sc>=2500&&Math.random()<.32+d*.2){for(let i=0;i<3;i++){if(c[i]==='A')c[i]='M';else if(c[i]==='W'&&Math.random()<.5)c[i]='C'}
    if(c.every(x=>x==='.')){const l=rndi(0,2);c[l]=Math.random()<.6?'M':'C'}}
  return{cells:c,shape};
}
function passables(cells){const out=[];for(let i=0;i<3;i++){const ch=cells[i];if(ACT[ch]!==undefined)out.push({lane:i,act:ACT[ch]})}return out}
function reachSet(S,P2,dt){return P2.filter(n=>S.some(p=>reachNeed(p,n)<=dt))}
function spawnerUpdate(dt,speed){
  Spawn.t+=dt;if(Spawn.grace>0){Spawn.grace-=dt}
  Spawn.cursor+=speed*dt;
  if(Spawn.cursor>=Spawn.gap){
    const over=Spawn.cursor-Spawn.gap;Spawn.cursor=over;
    makeRow(SPAWN_Z+over,Spawn.gap,speed);
    const d=difficulty(),gt=lerp(1.75,.86,Math.min(1,d))*rnd(1,1.28);
    Spawn.gap=Math.max(16,gt*speed)*(Spawn.rows%7===6?1.45:1);
  }
}
function makeRow(z,gapDist,speed){
  const sc=G.score+G.galaxy*3600,d=difficulty(),dt=gapDist/(Math.max(speed,10)*1.12);
  Spawn.rows++;
  let cells=['.','.','.'],nextS=null;
  const free=Spawn.grace>0||Spawn.rows%7===0||Spawn.rows<2;
  if(!free){
    for(let tries=0;tries<14;tries++){
      const cand=candidateRow(sc,d),ps=passables(cand.cells);if(!ps.length)continue;
      const r=reachSet(Spawn.S,ps,dt);if(!r.length)continue;
      cells=cand.cells;nextS=r;break;
    }
  }
  if(!nextS){nextS=[{lane:0,act:0},{lane:1,act:0},{lane:2,act:0}].filter(n=>Spawn.S.some(p=>reachNeed(p,n)<=dt));if(!nextS.length)nextS=[{lane:1,act:0}]}
  // coin path: prefer a lane reachable from the previous path point
  let cand=nextS.filter(n=>reachNeed(Spawn.path,n)<=dt);if(!cand.length)cand=nextS;
  const pathNew=pick(cand),prevPath=Spawn.path;
  placeRow(z,cells,speed,d);
  if(Math.random()<.82||Spawn.grace>0)placeCoinGap(z,gapDist,prevPath,pathNew,cells);
  placePower(z,gapDist,pathNew,cells);
  if(sc>=1200&&Spawn.t>Spawn.fudT&&!free){Spawn.fudT=Spawn.t+rnd(16,26)-d*6;addFud(rndi(0,2),z+gapDist*.5)}
  Spawn.S=nextS;Spawn.path=pathNew;
}
function addEnt(kind,obj,x,z,box,extra){
  obj.position.set(x,0,z);const e=Object.assign({kind,obj,x,y:0,z,vz:0,box,solid:true,hit:false,t:0,done:false},extra||{});ents.push(e);return e;
}
const ents=[];
/* Hitboxes are sized to what you can see (slightly forgiving, never bigger than the model):
   A asteroid  box  jump over it        L / R laser gate or spin bar  slide under it      W sell wall  switch lane
   H black hole  sphere around the dark core, avoid its lane          T pulse barrier  jump over it */
const CELL_COL={A:'#ff8a4a',M:'#ff4a6a',L:'#ff3a7a',R:'#c08aff',T:'#6af0ff',W:'#ff4a6a',C:'#ff4a6a',H:'#b04aff'};
/* short warning cue before an obstacle becomes readable: a flash on the horizon in its lane */
function horizonFlash(x,z,col){const c=FX.rgb(col);glowFX.emit(x,.45,z+3,0,0,0,1.05,9,2.5,c[0],c[1],c[2],.9,0,0);glowFX.emit(x,1.3,z+3,0,0,0,.85,5,1,c[0],c[1],c[2],.7,0,0)}
function placeRow(z,cells,speed,d){
  let i=0;
  while(i<3){
    const ch=cells[i];if(ch==='.'){i++;continue}
    if(ch==='W'){const n=cells[i+1]==='W'?2:1;const x=n===2?(LANES[i]+LANES[i+1])/2:LANES[i];const o=acquire(n===2?'W2':'W1');
      addEnt('W',o,x,z,{hw:n===2?2.0:.9,y0:0,y1:3.8,hd:.5},{pk:n===2?'W2':'W1'});for(let k=0;k<n;k++)horizonFlash(LANES[i+k],z,CELL_COL.W);i+=n;continue}
    if(ch==='A'){const o=acquire('A');let vz=0,zz=z;if(G.score>3200&&Math.random()<.2+d*.2){vz=rnd(5,11)*Math.min(1.2,d+.3);zz=z*(1+vz/Math.max(speed,12));o.userData.tr.visible=true}else o.userData.tr.visible=false;
      const e=addEnt('A',o,LANES[i],zz,{hw:.9,y0:0,y1:1.0,hd:.85},{vz,pk:'A',spin:rnd(.6,1.4)*(1+d)});e.zNom=z;
      for(const r of o.userData.rocks){r.rotation.set(rnd(3),rnd(3),rnd(3))}horizonFlash(LANES[i],z,CELL_COL.A)}
    else if(ch==='L'){addEnt('L',acquire('L'),LANES[i],z,{hw:.9,y0:1.0,y1:4.3,hd:.3},{pk:'L'});horizonFlash(LANES[i],z,CELL_COL.L)}
    else if(ch==='R'){addEnt('R',acquire('R'),LANES[i],z,{hw:.9,y0:1.0,y1:3.9,hd:.3},{pk:'R'});horizonFlash(LANES[i],z,CELL_COL.R)}
    else if(ch==='T'){addEnt('T',acquire('T'),LANES[i],z,{hw:.9,y0:0,y1:.65,hd:.35},{pk:'T'});horizonFlash(LANES[i],z,CELL_COL.T)}
    else if(ch==='H'){addEnt('H',acquire('H'),LANES[i],z,{r:.9,cy:1.3,hw:.9,y0:.4,y1:2.2,hd:.9},{pk:'H',pull:true});horizonFlash(LANES[i],z,CELL_COL.H)}
    else if(ch==='M'||ch==='C'){
      const o=acquire(ch),w=acquire('WARN'),bear=acquire('BEAR');
      const side=LANES[i]<=0?-1:1;
      const warnT=lerp(1.15,.55,Math.min(1,d));
      const e=addEnt(ch,o,LANES[i],z,ch==='M'?{hw:.64,y0:0,y1:1.0,hd:.55}:{hw:.62,y0:.3,y1:2.9,hd:.45},{pk:ch,solid:false,state:'idle',warn:w,bear:bear,side,warnT,ft:0,beep:false,fd:Math.max(.38,.62-d*.2)});
      o.visible=false;w.visible=false;bear.visible=false;
    }
    i++;
  }
}
BUILD.BEAR=buildBearling;
function addFud(lane,z){const o=acquire('FUD');const e=addEnt('F',o,LANES[lane],z,{hw:2,y0:0,y1:4,hd:2.4},{pk:'FUD',solid:false});o.position.y=1.7}
function placeCoinGap(z,gapDist,a,b,cells){
  const grp={id:++coinGroupId,live:0,got:0,broke:false};
  const near=z+gapDist-3.2,far=z+2.8,L=near-far;if(L<4)return;
  const n=Math.max(3,Math.floor(L/2.6));const shape=Spawn.rows%5;
  const tier=coinTier(),all=Math.random()<.18;
  for(let k=0;k<n;k++){
    const u=n===1?0:k/(n-1),zz=near-u*L;
    let x=lerp(LANES[a.lane],LANES[b.lane],smooth(.3,.7,u));
    if(shape===3&&a.lane===b.lane)x=LANES[a.lane]+Math.sin(u*TAU*1.5)*1.1*(a.lane===1?1:(a.lane===0?.5:-.5));
    addCoin(all?coinTier():(k===(n>>1)?tier:0),clamp(x,-2.3,2.3),.85,zz,grp);
  }
  // arcs / low trails on the row itself
  const e=ents.length?ents[ents.length-1]:null;
  const pc=cells[b.lane];
  if(b.act===1&&(pc==='A'||pc==='M')){const g2={id:++coinGroupId,live:0,got:0,broke:false};for(let k=0;k<5;k++){const u=k/4;addCoin(0,LANES[b.lane],1.15+Math.sin(u*Math.PI)*1.25,z+2.6-u*5.2,g2)}}
  if(b.act===2&&pc==='L'){const g2={id:++coinGroupId,live:0,got:0,broke:false};for(let k=0;k<4;k++)addCoin(0,LANES[b.lane],.5,z+2.4-k*1.6,g2)}
}
function placePower(z,gapDist,path,cells){
  if(Spawn.t<Spawn.nextPU)return;Spawn.nextPU=Spawn.t+rnd(15,24);
  const zz=z+gapDist*.5,r=Math.random();
  if(r<.28){const o=acquire('RAMP');addEnt('RAMP',o,LANES[path.lane],zz,{hw:.95,y0:0,y1:.9,hd:1.7},{pk:'RAMP',solid:false});
    const g2={id:++coinGroupId,live:0,got:0,broke:false};for(let k=0;k<7;k++){const u=k/6;addCoin(k%3===1?coinTier():0,LANES[path.lane],2.3+Math.sin(u*Math.PI)*.8,zz-4.5-k*2.1,g2)}return}
  const kind=r<.54?'shield':r<.8?'magnet':'passport';
  const o=acquire(kind);const e=addEnt('PU',o,LANES[path.lane],zz,{hw:.8,y0:.2,y1:2.2,hd:.8},{pk:kind,solid:false,pu:kind});o.position.y=1.05;
}

/* ---------- entity update ---------- */
const _tv=new THREE.Vector3();
/* Fair, swept 3D collision: the player is a box (0.6 wide, 0.8 deep, 1.7 tall standing / 0.8 sliding). The obstacle is a box or a sphere
   that matches its model. The obstacle's z travel during the frame is swept, so nothing tunnels at speed and nothing clips from the side. */
const PL_HW=.3,PL_HD=.4;
function entHits(e,zPrev){
  const b=e.box,ph=P.sliding?.8:1.7,lo=Math.min(zPrev,e.z),hi=Math.max(zPrev,e.z);
  if(b.r){   // sphere (black hole core)
    const ez=hi<-PL_HD?-PL_HD-hi:lo>PL_HD?lo-PL_HD:0;
    const ex=Math.max(0,Math.abs(P.x-e.x)-PL_HW);
    const ey=b.cy<P.y?P.y-b.cy:(b.cy>P.y+ph?b.cy-(P.y+ph):0);
    return ex*ex+ey*ey+ez*ez<b.r*b.r;
  }
  if(hi<-(b.hd+PL_HD)||lo>(b.hd+PL_HD))return false;
  return Math.abs(P.x-e.x)<b.hw+PL_HW&&P.y<b.y1&&P.y+ph>b.y0;
}
function zTouch(e,zPrev,hd){const lo=Math.min(zPrev,e.z),hi=Math.max(zPrev,e.z);return hi>-hd&&lo<hd}
function updateEnts(dt,speed,t){
  holeEntMat.uniforms.uTime.value=t;
  const ph=P.sliding?.8:1.7;let pull=0;
  for(let i=ents.length-1;i>=0;i--){
    const e=ents[i],o=e.obj,b=e.box,u=o.userData,zPrev=e.z;
    e.z+=(speed+e.vz)*dt;e.t+=dt;
    if(e.kind==='A'){for(const r of o.userData.rocks){r.rotation.x+=e.spin*dt;r.rotation.y+=e.spin*.7*dt}o.userData.gl.material.opacity=.3+.1*Math.sin(t*5+i)}
    else if(e.kind==='L'){const f=.75+.25*Math.sin(t*22+i*3);for(const bm of o.userData.beams)bm.scale.y=.8+.5*f;o.userData.panel.material.opacity=.07+.05*f}
    else if(e.kind==='R'||e.kind==='T'){for(let k=0;k<u.bars.length;k++)u.bars[k].rotation.x+=dt*(k%2?-4.4:4.4);for(const h of u.hubs)h.rotation.x+=dt*3.2}
    else if(e.kind==='H'){o.userData.sw.rotation.z=-t*2;o.userData.gr.scale.setScalar(1.15+.08*Math.sin(t*4));
      const dz=e.z;if(dz<2&&dz>-14){const k=smooth(-14,0,dz)*(1-smooth(.6,2,dz));pull+=clamp(e.x-P.x,-2.2,2.2)*.22*k}}
    else if(e.kind==='F'){const u=o.userData;for(const s of u.sp){s.position.y+=Math.sin(t*1.5+s.userData.o)*.002}
      u.bolt.material.opacity=Math.random()<.04?.9:u.bolt.material.opacity*.8}
    else if(e.kind==='RAMP'){o.userData.gl.material.opacity=.5+.25*Math.sin(t*6);o.userData.lab.position.y=1.5+Math.sin(t*4)*.15;o.userData.lab.material.opacity=.6+.3*Math.sin(t*6)}
    else if(e.kind==='PU'){o.rotation.y+=dt*2.2;o.position.y=1.05+Math.sin(t*3+i)*.14;o.userData.gl.material.opacity=.6+.25*Math.sin(t*5)}
    else if(e.kind==='M'||e.kind==='C')updateTrap(e,dt,speed,t);
    if(e.kind!=='M'&&e.kind!=='C'){o.position.x=e.x;if(e.kind!=='PU'&&e.kind!=='F')o.position.y=0;o.position.z=e.z}
    // spawn far away, scale up smoothly as it approaches (fog fades the model, the lane glow pulses as an early warning)
    const su=easeOut(smooth(-172,-106,e.z));o.scale.setScalar(.08+.92*su);
    if(u.dec)u.dec.material.opacity=u.dec.userData.op*(1+(1-su)*1.5+.1*Math.sin(t*9+i));
    // collisions
    if(!e.done&&e.z>-6&&zPrev<6&&(G.mode==='run'||G.mode==='warp')){
      if(e.solid&&!e.hit&&entHits(e,zPrev)){e.hit=true;obstacleHit(e)}
      else if(e.kind==='F'&&zTouch(e,zPrev,b.hd)&&Math.abs(P.x-e.x)<b.hw)fudTouch();
      else if(e.kind==='RAMP'&&!e.hit&&zTouch(e,zPrev,b.hd)&&Math.abs(P.x-e.x)<b.hw&&P.y<1.1){e.hit=true;rampLaunch(e)}
      else if(e.kind==='PU'&&!e.hit&&zTouch(e,zPrev,1.1)&&Math.abs(P.x-e.x)<1.1&&P.y<2.6&&P.y+ph>.1){e.hit=true;e.done=true;pickupPower(e.pu,e);releaseEnt(i)}
    }
    if(e.z>DESPAWN_Z){releaseEnt(i)}
  }
  P.pull=damp(P.pull,clamp(pull,-.6,.6),8,dt);
}
function releaseEnt(i){const e=ents[i];if(!e)return;
  if(e.kind==='M'||e.kind==='C'){if(e.warn)release('WARN',e.warn);if(e.bear)release('BEAR',e.bear);e.warn=e.bear=null}
  if(e.pk)release(e.pk,e.obj);ents.splice(i,1)}
function updateTrap(e,dt,speed,t){
  const o=e.obj,w=e.warn,bear=e.bear;
  if(e.state==='idle'){if(e.z>-118){e.state='warn';e.wt=0;w.visible=true;bear.visible=true;bear.position.set(e.side*6.8,3.4,e.z);if(!e.beep){e.beep=true;SFX.warn()}}}
  if(e.state==='warn'){
    e.wt+=dt;const f=Math.sin(e.wt*(14+e.wt*10))>0?1:.25;w.position.set(e.x,0,e.z);w.userData.r.material.opacity=.9*f;w.userData.m.material.opacity=.7*f;w.userData.ex.material.opacity=f;w.userData.r.scale.setScalar(1.5+.2*Math.sin(e.wt*12));
    bear.position.set(e.side*6.8,3.4+Math.sin(t*5+e.x)*.25,e.z+Math.sin(t*2)*.6);bear.rotation.y=e.side>0?-.9:.9;bear.userData.armL.rotation.z=Math.sin(t*10)*.5;bear.userData.fuse.material.opacity=.6+.4*Math.sin(t*30);
    if(e.wt>=e.warnT){e.state='fall';e.ft=0;o.visible=true;e.sx=bear.position.x;e.sy=bear.position.y;e.sz=bear.position.z-e.z;e.fz=e.z}
  }else if(e.state==='fall'){
    e.ft+=dt;const u=Math.min(1,e.ft/e.fd);
    o.position.set(lerp(e.sx,e.x,u),lerp(e.sy,0,u*u)+Math.sin(u*Math.PI)*1.2,e.z+lerp(e.sz,0,u));o.rotation.y+=dt*9;
    w.position.set(e.x,0,e.z);const f=Math.sin(t*30)>0?1:.4;w.userData.r.material.opacity=.9*f;w.userData.ex.material.opacity=f;
    bear.position.set(e.side*6.8,3.4,e.z);bear.userData.armL.rotation.z=-1.2;bear.userData.armR.rotation.z=1.2;
    if(u>=1){e.state='land';e.solid=true;w.visible=false;o.rotation.y=0;o.position.set(e.x,0,e.z);shockwave(e.x,.06,e.z,0xff3a5c,2.8,.45,true,speed);FX.spark(e.x,.4,e.z,'#ff4a6a',10,4);SFX.land2();e.bt=0}
  }else if(e.state==='land'){
    o.position.set(e.x,0,e.z);if(e.kind==='M'){o.userData.led.material.opacity=.5+.5*Math.sin(t*12)}
    e.bt=(e.bt||0)+dt;bear.position.x+=e.side*dt*5.5;bear.position.y+=dt*2.2;bear.position.z=e.z;bear.rotation.y+=dt*4;
    if(Math.abs(bear.position.x)>30){bear.visible=false}
  }
  if(e.state!=='fall'&&e.state!=='land'){}
}
function clearEnts(){for(let i=ents.length-1;i>=0;i--)releaseEnt(i)}

/* ---------- Launchpad (home / start line) ---------- */
const Pad={group:new THREE.Group(),z:0,moonlings:[],cheer:.5,built:false,gate:null,orb:null,lights:null};
Pad.build=function(){
  const g=Pad.group;
  const craterTex=canTex(512,512,(c,w,h)=>{c.fillStyle='#8f84ad';c.fillRect(0,0,w,h);for(let i=0;i<260;i++){const x=rnd(w),y=rnd(h),r=rnd(3,26)*rnd(.4,1);const rg=c.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,'rgba(60,40,100,.5)');rg.addColorStop(.8,'rgba(60,40,100,.18)');rg.addColorStop(1,'rgba(255,255,255,.18)');c.fillStyle=rg;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
    for(let i=0;i<500;i++){c.fillStyle='rgba(255,255,255,'+rnd(.03,.12)+')';c.fillRect(rnd(w),rnd(h),rnd(1,3),rnd(1,3))}});
  const isl=new THREE.Mesh(new THREE.CylinderGeometry(1,.5,1,48,1),[std(0x4a4068,{roughness:.95,flatShading:true,envMapIntensity:.3}),std(0x7a6e9c,{map:craterTex,roughness:.95,envMapIntensity:.25}),std(0x3a2f58)]);
  isl.scale.set(12.5,3.6,26);isl.position.set(0,-1.9,-6);g.add(isl);
  const ring=new THREE.Mesh((()=>{const r=new THREE.RingGeometry(.955,1,72);r.rotateX(-Math.PI/2);return r})(),addMat(0xb57bff,.9));ring.scale.set(12.5,1,26);ring.position.set(0,-.07,-6);g.add(ring);
  const ring2=new THREE.Mesh((()=>{const r=new THREE.RingGeometry(.9,.94,72);r.rotateX(-Math.PI/2);return r})(),addMat(0xffffff,.35));ring2.scale.set(12.5,1,26);ring2.position.set(0,-.07,-6);g.add(ring2);
  const sl=new THREE.Mesh(new THREE.PlaneGeometry(7.2,.34),addMat(0xffffff,.95));sl.rotation.x=-Math.PI/2;sl.position.set(0,.04,-1.9);g.add(sl);
  const sl2=new THREE.Mesh(new THREE.PlaneGeometry(7.2,1.1),addMat(0xb57bff,.3));sl2.rotation.x=-Math.PI/2;sl2.position.set(0,.035,-1.9);g.add(sl2);
  // launch gate
  const gate=new THREE.Group();gate.position.z=-17;g.add(gate);Pad.gate=gate;
  const chrome=std(0xdfe2f0,{metalness:.95,roughness:.2,envMapIntensity:1.4});
  for(const sx of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.26,.34,6,16),chrome);p.position.set(sx*4.5,3,0);gate.add(p);const gl=glowSprite(0xb57bff,3,.8);gl.position.set(sx*4.5,6.1,0);gate.add(gl);
    const base=new THREE.Mesh(new THREE.CylinderGeometry(.55,.65,.4,16),std(0x5a14d4,{emissive:0x5a14d4,emissiveIntensity:.6,metalness:.4,roughness:.3}));base.position.set(sx*4.5,.2,0);gate.add(base)}
  const beam=new THREE.Mesh(new THREE.BoxGeometry(9.4,.55,.7),chrome);beam.position.y=6.1;gate.add(beam);
  const strip=new THREE.Mesh(new THREE.BoxGeometry(9.2,.12,.1),addMat(0xb57bff,1));strip.position.set(0,6.1,-.38);gate.add(strip);
  const orb=new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.4),new THREE.MeshBasicMaterial({map:TEX.badge,transparent:true,side:THREE.DoubleSide}));orb.position.y=9.8;gate.add(orb);Pad.orb=orb;
  const og=glowSprite(0xb57bff,6.5,.5);og.position.y=9.8;gate.add(og);
  // starting-line banners: "MoonPay" hangs under the beam, "To the Moon" flies above it (both carry the logo mark)
  const mkBan=(txt,bg,fg,w,h,y)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:bannerTex(txt,bg,fg,1024,Math.round(1024*h/w)),transparent:true,side:THREE.DoubleSide}));m.position.set(0,y,.12);gate.add(m);return m};
  Pad.banners=[mkBan('MoonPay','#7715F6','#ffffff',7.6,1.5,5.1),mkBan('To the Moon','#ffffff','#5a2bc0',6.4,1.2,7.45)];
  // bunting lights along the beam
  const lp=[],lc=[];for(let i=0;i<22;i++){const u=i/21,x=lerp(-4.5,4.5,u);lp.push(x,5.6-Math.sin(u*Math.PI)*.0-Math.sin(u*Math.PI*6)*.12,-.4);const c=pick([[1,.3,.7],[.4,1,.9],[1,.85,.3],[.7,.5,1]]);lc.push(c[0],c[1],c[2])}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));lg.setAttribute('color',new THREE.Float32BufferAttribute(lc,3));
  const lights=new THREE.Points(lg,new THREE.PointsMaterial({size:.5,map:TEX.glow,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));gate.add(lights);Pad.lights=lights;
  // crowd
  const spots=[[-4.7,2.6,0],[-5.1,-.8,1],[-4.8,-4.4,0],[-6.2,.9,1],[-6.5,-2.6,0],[-5.5,5,1]];
  for(const sx of[-1,1])for(const s of spots){const m=buildMoonling(s[2]===1);m.position.set(sx*Math.abs(s[0]),0,s[1]);m.rotation.y=-sx*Math.PI/2+rnd(-.35,.35);m.scale.multiplyScalar(1.1);g.add(m);Pad.moonlings.push(m)}
  // lamp posts
  for(const sx of[-1,1])for(const z of[3,-6]){const l=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,2.2,8),chrome);l.position.set(sx*3.75,1.1,z);g.add(l);const gl=glowSprite(0xd9bfff,1.2,.9);gl.position.set(sx*3.75,2.3,z);g.add(gl)}
  scene.add(g);Pad.built=true;
};
Pad.reset=function(){Pad.z=0;Pad.group.position.z=0;Pad.group.visible=true};
Pad.update=function(dt,speed,t){
  const g=Pad.group;if(!g.visible)return;
  Pad.z+=speed*dt;g.position.z=Pad.z;
  if(Pad.z>48){g.visible=false;return}
  Pad.orb.rotation.y=Math.sin(t*.8)*.5;
  if(Pad.banners)for(let i=0;i<Pad.banners.length;i++)Pad.banners[i].rotation.x=Math.sin(t*1.5+i*1.3)*.035;
  const n=Q.fx<.5?4:Pad.moonlings.length;
  for(let i=0;i<Pad.moonlings.length;i++){const m=Pad.moonlings[i];m.visible=i<n||i%2===0;if(m.visible)animMoonling(m,t,Pad.cheer,dt)}
};

/* ---------- cheering platforms (zone change / new galaxy) ---------- */
const Cheer={list:[]};
function buildCheerPlatform(){
  const g=new THREE.Group();
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(2.1,1.6,.4,28),std(0xdfe2f0,{metalness:.9,roughness:.25,envMapIntensity:1.3}));g.add(disc);
  const rim=new THREE.Mesh((()=>{const r=new THREE.RingGeometry(1.8,2.05,40);r.rotateX(-Math.PI/2);return r})(),addMat(0xb57bff,1));rim.position.y=.22;g.add(rim);
  const gl=glowSprite(0xb57bff,6,.6);gl.position.y=-.3;g.add(gl);
  const ms=[];for(const p of[[-.95,.2,.25],[0,.2,-.6],[.95,.2,.25]]){const m=buildMoonling(true);m.position.set(p[0],p[1],p[2]);g.add(m);ms.push(m)}
  g.userData={ms,pop:0,popped:false};g.visible=false;scene.add(g);return g;
}
Cheer.spawn=function(){
  for(const side of[-1,1]){
    let p=Cheer.list.find(q=>!q.userData.active&&q.userData.side===side);
    if(!p){p=buildCheerPlatform();p.userData.side=side;Cheer.list.push(p)}
    p.userData.active=true;p.userData.pop=0;p.userData.popped=false;p.userData.z=-128-(side>0?8:0);p.userData.y=1.6;p.position.set(side*5.9,1.6,p.userData.z);p.scale.setScalar(.01);p.visible=true;
    for(const m of p.userData.ms)m.rotation.y=-side*Math.PI/2+rnd(-.5,.2);
  }
};
Cheer.update=function(dt,speed,t){
  for(const p of Cheer.list){const u=p.userData;if(!u.active)continue;
    u.z+=speed*dt;p.position.z=u.z;p.position.y=u.y+Math.sin(t*2+u.side)*.15;
    if(u.z>-100){u.pop=Math.min(1,u.pop+dt*2.2);const k=u.pop,s=k<1?1+Math.sin(k*Math.PI)*.18:1;p.scale.setScalar(Math.max(.01,easeOut(k)*s))}
    if(u.z>-26&&!u.popped){u.popped=true;FX.confetti(p.position.x,2.2,u.z,36,4,7);shockwave(p.position.x,1.6,u.z,0xb57bff,5,.7,false,speed)}
    for(const m of u.ms)animMoonling(m,t,1,dt);
    if(u.z>24){u.active=false;p.visible=false}
  }
};
Cheer.clear=function(){for(const p of Cheer.list){p.userData.active=false;p.visible=false}};

/* ---------- Baron Dip appearance ---------- */
const Baron={obj:null,active:false,t:0,z:-210,x:30,y:16,laughT:0};
Baron.show=function(){
  if(!Baron.obj){Baron.obj=buildBaron();Baron.obj.scale.setScalar(3.1);scene.add(Baron.obj)}
  Baron.active=true;Baron.t=0;Baron.z=-215;Baron.x=(Math.random()<.5?-1:1)*rnd(24,36);Baron.y=rnd(12,20);Baron.obj.visible=true;Baron.obj.position.set(Baron.x,Baron.y,Baron.z);Baron.obj.rotation.y=0;
  FX.burst(Baron.x,Baron.y+10,Baron.z+2,'#ff2a50',40,24,5);
  SFX.laugh();   // Baron Dip only laughs in the distance: no popup text
};
Baron.update=function(dt,speed,t){
  if(!Baron.active)return;Baron.t+=dt;const u=Baron.obj.userData;
  Baron.z+=speed*dt*.16;Baron.obj.position.set(Baron.x,Baron.y+Math.sin(t*1.3)*.8,Baron.z);
  const laugh=Baron.t<5.2?1:0;
  u.inner.position.y=Math.abs(Math.sin(t*14))*.22*laugh;u.head.rotation.x=-.28*laugh+Math.sin(t*14)*.09*laugh;u.head.rotation.z=Math.sin(t*7)*.07*laugh;
  u.armL.rotation.z=.5+Math.sin(t*14)*.18*laugh;u.armR.rotation.z=-.5-Math.sin(t*14+1)*.18*laugh;
  u.eg.material.opacity=.45+.15*Math.sin(t*10);
  if(Baron.t>8.5){FX.burst(Baron.x,Baron.y+10,Baron.z,'#ff2a50',30,20,5);Baron.obj.visible=false;Baron.active=false}
};
Baron.hide=function(){Baron.active=false;if(Baron.obj)Baron.obj.visible=false};

function resetWorld(){
  clearEnts();clearCoins();Cheer.clear();Baron.hide();spawnReset();
}
