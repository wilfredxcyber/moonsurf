/* ===== HD surfer: the rigged "Human" mesh + "Simple Surf Board" mesh (both CC-BY-4.0, credited in-game) =====
   The human is a static mesh, so a procedural skeleton is built and the vertices are auto-skinned by
   proximity to bone segments. Legs use two-bone IK so the feet stay planted on the board. */
const HD={ok:false,err:null};
const HU=1.78/3.05; // human model units -> game units (1.78 tall)

function b64u8(s){const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
function decodeModel(m,scale){
  const p=new Int16Array(b64u8(m.p).buffer),nr=new Int8Array(b64u8(m.nr).buffer),ix=new Uint16Array(b64u8(m.ix).buffer);
  const pos=new Float32Array(p.length),nor=new Float32Array(nr.length),k=m.sc*(scale||1);
  for(let i=0;i<p.length;i++){pos[i]=p[i]*k;nor[i]=nr[i]/127}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  g.setIndex(new THREE.BufferAttribute(ix,1));return g;
}

/* bind-pose joints, game units (x>0 side shown; mirrored for the other side) */
const RJ={hips:[0,.93,.012],spine:[0,1.04,.0],chest:[0,1.27,0],neck:[0,1.47,-.005],head:[0,1.56,-.02],
  clav:[.035,1.42,0],uarm:[.205,1.375,0],farm:[.31,1.07,.005],hand:[.385,.78,.005],handEnd:[.40,.66,0],
  thigh:[.088,.92,.01],shin:[.095,.50,.025],foot:[.10,.10,.055],toe:[.115,.02,-.14]};
const _V=a=>new THREE.Vector3(a[0],a[1],a[2]);

function buildRig(){
  const bones={},list=[];
  function mk(name,parent,w){const b=new THREE.Bone();b.name=name;const wp=_V(w);b.userData.wp=wp;
    if(parent){const pb=bones[parent];b.position.copy(wp).sub(pb.userData.wp);pb.add(b)}else b.position.copy(wp);
    bones[name]=b;list.push(b);return b}
  mk('hips',null,RJ.hips);mk('spine','hips',RJ.spine);mk('chest','spine',RJ.chest);mk('neck','chest',RJ.neck);mk('head','neck',RJ.head);
  for(const s of['L','R']){const sx=s==='R'?1:-1,m=a=>[a[0]*sx,a[1],a[2]];
    mk('clav'+s,'chest',m(RJ.clav));mk('uarm'+s,'clav'+s,m(RJ.uarm));mk('farm'+s,'uarm'+s,m(RJ.farm));mk('hand'+s,'farm'+s,m(RJ.hand));
    mk('thigh'+s,'hips',m(RJ.thigh));mk('shin'+s,'thigh'+s,m(RJ.shin));mk('foot'+s,'shin'+s,m(RJ.foot))}
  return {bones,list};
}

/* proximity skinning: each vertex blends to the nearest bone segments (distance normalised by limb radius) */
function skinHuman(pos,rig){
  const idx=n=>rig.list.indexOf(rig.bones[n]),S=[];
  const seg=(bone,a,b,r,side)=>S.push({bi:idx(bone),a:_V(a),b:_V(b),r,side:side||0,ab:_V(b).sub(_V(a))});
  seg('hips',[0,.86,.01],[0,1.04,0],.19);seg('spine',[0,1.04,0],[0,1.27,0],.19);seg('chest',[0,1.27,0],[0,1.47,0],.22);
  seg('neck',[0,1.47,0],[0,1.56,-.02],.07);seg('head',[0,1.56,-.02],[0,1.78,-.02],.13);
  for(const s of['L','R']){const sx=s==='R'?1:-1,m=a=>[a[0]*sx,a[1],a[2]];
    seg('clav'+s,m(RJ.clav),m(RJ.uarm),.06,sx);seg('uarm'+s,m(RJ.uarm),m(RJ.farm),.07,sx);seg('farm'+s,m(RJ.farm),m(RJ.hand),.055,sx);seg('hand'+s,m(RJ.hand),m(RJ.handEnd),.05,sx);
    seg('thigh'+s,m(RJ.thigh),m(RJ.shin),.105,sx);seg('shin'+s,m(RJ.shin),m(RJ.foot),.075,sx);seg('foot'+s,m(RJ.foot),m(RJ.toe),.06,sx)}
  const n=pos.length/3,si=new Uint16Array(n*4),sw=new Float32Array(n*4),col=new Float32Array(n*3);
  const v=new THREE.Vector3(),t=new THREE.Vector3();
  const footIds=[idx('footL'),idx('footR')],handIds=[idx('handL'),idx('handR')],shinIds=[idx('shinL'),idx('shinR')];
  for(let i=0;i<n;i++){
    v.set(pos[i*3],pos[i*3+1],pos[i*3+2]);const c=[];
    for(const g of S){
      t.copy(v).sub(g.a);const l2=g.ab.lengthSq();let u=l2>0?clamp(t.dot(g.ab)/l2,0,1):0;
      t.copy(g.ab).multiplyScalar(u).add(g.a).sub(v);let dn=t.length()/g.r;
      if(g.side&&v.x*g.side<0)dn*=1+8*Math.min(1,-v.x*g.side/.04);
      c.push([g.bi,1/Math.pow(dn+.12,3.5)]);
    }
    c.sort((a,b)=>b[1]-a[1]);const top=c.slice(0,4);let sum=0;for(const x of top)sum+=x[1];
    let cf=0,ch=0;
    for(let k=0;k<4;k++){si[i*4+k]=top[k][0];sw[i*4+k]=top[k][1]/sum;if(footIds.includes(top[k][0]))cf+=top[k][1]/sum;if(handIds.includes(top[k][0]))ch+=top[k][1]/sum;
      if(shinIds.includes(top[k][0])&&v.y<.2)cf+=top[k][1]/sum*.9}
    const acc=Math.min(1,cf+ch);
    // silver suit, violet gloves and boots
    col[i*3]=lerp(.74,.36,acc);col[i*3+1]=lerp(.72,.22,acc);col[i*3+2]=lerp(.92,.85,acc);
  }
  return {si,sw,col};
}

/* quaternion helpers: a bone whose bind direction is `bd` is re-aimed along `dir`, with its roll following `back` */
const _fm=new THREE.Matrix4(),_fx=new THREE.Vector3(),_fy=new THREE.Vector3(),_fz=new THREE.Vector3();
function frameQuat(dir,back,out){
  _fy.copy(dir).normalize();_fz.copy(back).addScaledVector(_fy,-back.dot(_fy));if(_fz.lengthSq()<1e-6)_fz.set(0,0,1);_fz.normalize();
  _fx.crossVectors(_fy,_fz);_fm.makeBasis(_fx,_fy,_fz);return out.setFromRotationMatrix(_fm);
}

function buildSurferHD(){
  const root=new THREE.Group(),tilt=new THREE.Group();root.add(tilt);
  /* ---------- materials ---------- */
  const suitM=std(0xffffff,{vertexColors:true,metalness:.8,roughness:.32,envMapIntensity:.95,skinning:true});
  const acc=std(0x7b2cff,{emissive:0x7b2cff,emissiveIntensity:1,metalness:.3,roughness:.3});
  const chromeM=std(0xdde0f2,{metalness:.85,roughness:.26,envMapIntensity:1.1});
  const visorM=std(0x140538,{metalness:1,roughness:.04,envMapIntensity:2.4,emissive:0x2a0a66,emissiveIntensity:.5});
  const glowMat=addMat(0x9d5cff,.7);
  /* ---------- board ---------- */
  const bm=MODEL_DATA.board,BS=2.4/(bm.bb[5]-bm.bb[2]);
  const bgeo=decodeModel(bm,BS);for(const g of bm.groups)bgeo.addGroup(g.s,g.c,g.m);
  // deck height profile along the board (for foot placement / rocker)
  const NB=40,zmin=bm.bb[2]*BS,zmax=bm.bb[5]*BS,prof=new Float32Array(NB).fill(-9);
  {const p=bgeo.attributes.position.array;for(let i=0;i<p.length;i+=3){if(Math.abs(p[i])>.12)continue;const b=clamp(Math.floor((p[i+2]-zmin)/(zmax-zmin)*NB),0,NB-1);if(p[i+1]>prof[b])prof[b]=p[i+1]}
   for(let b=0;b<NB;b++)if(prof[b]<-8)prof[b]=b?prof[b-1]:0}
  const deckAt=z=>{const f=clamp((z-zmin)/(zmax-zmin)*NB-.5,0,NB-1),i=Math.floor(f),j=Math.min(NB-1,i+1);return lerp(prof[i],prof[j],f-i)};
  const deck0=deckAt(0);
  const mBack=std(0xa9adc4,{metalness:.9,roughness:.28,envMapIntensity:.85});
  const mDeck=std(0xb9bdd2,{metalness:.7,roughness:.24,envMapIntensity:.9});
  const stripeCol={value:new THREE.Color(0x9d5cff)};
  mDeck.customProgramCacheKey=()=>'deckstripe';
  mDeck.onBeforeCompile=sh=>{sh.uniforms.uStripe=stripeCol;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;uniform vec3 uStripe;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat st=smoothstep(.03,.012,abs(vOP.x))+smoothstep(.012,.0,abs(abs(vOP.x)-.2))*.7;totalEmissiveRadiance+=uStripe*st*.75;')};
  const mSide=std(0x9d5cff,{emissive:0x9d5cff,emissiveIntensity:.5,metalness:.3,roughness:.35});
  const mHole=std(0x07060c,{metalness:.2,roughness:.6});
  const mSup=std(0x2a1a55,{emissive:0x7b2cff,emissiveIntensity:.6,metalness:.6,roughness:.3});
  const mFin=std(0x9d5cff,{emissive:0x9d5cff,emissiveIntensity:1.1,metalness:.2,roughness:.25,transparent:true,opacity:.92});
  const board=new THREE.Mesh(bgeo,[mBack,mDeck,mSide,mHole,mSup,mFin]);board.position.y=.3-deck0;board.name='board';tilt.add(board);
  const DECK_Y=.3;
  // underglow + soft ground glow (same look as the original hover board)
  const under=new THREE.Mesh(new THREE.PlaneGeometry(.9,2.6),new THREE.MeshBasicMaterial({map:TEX.soft,color:0x9d5cff,transparent:true,opacity:.2,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
  under.rotation.x=-Math.PI/2;under.position.set(0,.1,0);tilt.add(under);
  const gMat=new THREE.MeshBasicMaterial({map:TEX.soft,color:0x9d5cff,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
  const gp=new THREE.Mesh(new THREE.PlaneGeometry(2.1,4),gMat);gp.rotation.x=-Math.PI/2;gp.position.set(0,.04,-.05);root.add(gp);
  // contact shadow: stays on the ground, shrinks and fades as the surfer jumps (a strong depth cue)
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.5,3.4),new THREE.MeshBasicMaterial({map:TEX.soft,color:0x07030f,transparent:true,opacity:.45,depthWrite:false,fog:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.02,.05);shadow.renderOrder=2;root.add(shadow);
  const flame=glowSprite(0x9d5cff,1.1,.7);flame.position.set(0,.3,1.25);tilt.add(flame);
  const flame2=glowSprite(0xffffff,.4,.7);flame2.position.set(0,.3,1.2);tilt.add(flame2);
  /* ---------- rider ---------- */
  const rig=buildRig(),B=rig.bones;
  const hg=decodeModel(MODEL_DATA.human,HU);
  const sk=skinHuman(hg.attributes.position.array,rig);
  hg.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(sk.si,4));hg.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sk.sw,4));hg.setAttribute('color',new THREE.Float32BufferAttribute(sk.col,3));
  const body=new THREE.SkinnedMesh(hg,suitM);body.frustumCulled=false;body.add(B.hips);body.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton(rig.list),new THREE.Matrix4());
  body.position.y=DECK_Y;tilt.add(body);
  /* accessories ride on bones (positions are bind-pose offsets from the bone) */
  const at=(bone,o)=>{bone.add(o);return o};
  const off=(bone,w)=>{const p=bone.userData.wp;return [w[0]-p.x,w[1]-p.y,w[2]-p.z]};
  // helmet + visor
  const helm=at(B.head,new THREE.Group());helm.position.set(...off(B.head,[0,1.665,-.03]));
  const shell=new THREE.Mesh(new THREE.SphereGeometry(.205,28,20),chromeM);shell.scale.set(1,1.08,1.1);helm.add(shell);
  const vis=new THREE.Mesh(new THREE.SphereGeometry(.214,28,14,Math.PI*.95,Math.PI*1.1,Math.PI*.3,Math.PI*.36),visorM);vis.scale.set(1,1.08,1.1);helm.add(vis);
  const vGlow=new THREE.Mesh(new THREE.SphereGeometry(.218,28,6,Math.PI*.95,Math.PI*1.1,Math.PI*.3,Math.PI*.04),addMat(0xc9a8ff,.9));vGlow.scale.set(1,1.08,1.1);helm.add(vGlow);
  for(const sx of[-1,1]){const e=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.05,14),acc);e.rotation.z=Math.PI/2;e.position.set(sx*.205,-.01,.01);helm.add(e)}
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,.17,6),chromeM);ant.position.set(.07,.25,.04);ant.rotation.z=-.3;helm.add(ant);
  const antB=glowSprite(0xd9bfff,.18,1);antB.position.set(.115,.33,.04);helm.add(antB);
  const ring=(bone,w,r,rx)=>{const m=new THREE.Mesh(new THREE.TorusGeometry(r,.014,6,18),acc);m.rotation.x=rx==null?Math.PI/2:rx;m.position.set(...off(bone,w));bone.add(m);return m};
  ring(B.neck,[0,1.49,-.005],.07);
  const belt=ring(B.spine,[0,1.0,.01],.165);belt.scale.set(1,.8,1);
  for(const s of['L','R']){const sx=s==='R'?1:-1;
    ring(B['farm'+s],[sx*.375,.86,.005],.046,Math.PI/2);ring(B['shin'+s],[sx*.1,.17,.05],.062);}
  // chest emblem (front) + jet pack with the badge (back)
  const chestG=new THREE.Mesh(new THREE.CircleGeometry(.075,20),new THREE.MeshBasicMaterial({map:TEX.glow,color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
  chestG.position.set(...off(B.chest,[0,1.34,-.12]));chestG.rotation.y=Math.PI;B.chest.add(chestG);
  const pack=new THREE.Mesh(new THREE.BoxGeometry(.27,.34,.12),acc);pack.position.set(...off(B.chest,[0,1.27,.22]));B.chest.add(pack);
  const logo=new THREE.Mesh(new THREE.PlaneGeometry(.22,.22),new THREE.MeshBasicMaterial({map:TEX.badge,transparent:true}));logo.position.set(0,0,.062);pack.add(logo);
  for(const sx of[-1,1]){const n=new THREE.Mesh(new THREE.CylinderGeometry(.04,.055,.1,10),chromeM);n.position.set(sx*.07,-.22,0);pack.add(n);const f=glowSprite(0xb57bff,.4,.9);f.position.set(sx*.07,-.3,0);pack.add(f)}
  // streaming scarf (kept pointing back along the board, whatever the body does)
  const scarfHold=new THREE.Group();scarfHold.position.set(...off(B.chest,[0,1.38,.2]));B.chest.add(scarfHold);
  const scarf=new THREE.Mesh(new THREE.PlaneGeometry(.2,1.5,1,12),new THREE.MeshBasicMaterial({color:0xb57bff,transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  scarf.geometry.rotateX(-Math.PI/2);scarf.position.z=.75;scarfHold.add(scarf);
  const scarfBase=Float32Array.from(scarf.geometry.attributes.position.array);
  /* ---------- auras ---------- */
  const shield=new THREE.Mesh(new THREE.SphereGeometry(1.4,28,18),auraMat(0xb57bff));shield.position.y=.95;shield.visible=false;root.add(shield);
  const passport=new THREE.Mesh(new THREE.SphereGeometry(1.55,28,18),auraMat(0xffd250));passport.position.y=.95;passport.visible=false;root.add(passport);
  const boost=new THREE.Mesh(new THREE.SphereGeometry(1.2,20,14),auraMat(0xffffff));boost.position.y=.95;boost.scale.set(1,1,2.6);boost.visible=false;root.add(boost);
  const magnet=new THREE.Mesh(new THREE.RingGeometry(1.1,1.25,40),addMat(0xff5d8a,.8));magnet.rotation.x=Math.PI/2;magnet.position.y=.2;magnet.visible=false;root.add(magnet);

  const S={root,tilt,board,body,shadow,glowMat,gMat,flame,flame2,scarf,scarfBase,shield,passport,boost,magnet,acc,hd:true,bones:B,deckAt,deck0};
  S.setStyle=function(boardId){
    const b=BOARDS.find(x=>x.id===boardId)||BOARDS[0];
    mDeck.color.set(b.deck).multiplyScalar(.82);mDeck.metalness=boardId==='obsidian'?.55:.7;mBack.color.set(b.deck).multiplyScalar(.7);
    for(const m of[mSide,mFin,mSup]){m.color.set(b.glow);m.emissive.set(b.glow)}
    stripeCol.value.set(b.glow);under.material.color.set(b.glow);gMat.color.set(b.glow);flame.material.color.set(b.glow);glowMat.color.set(b.glow);
    acc.color.set(b.glow);acc.emissive.set(b.glow);scarf.material.color.set(b.glow);
  };

  /* ---------- pose / IK ---------- */
  const K={slide:0,air:0,lean:0,crouch:0,yaw:0,pitch:0};
  const L1=_V(RJ.shin).sub(_V(RJ.thigh)).length(),L2=_V(RJ.foot).sub(_V(RJ.shin)).length();
  const bindDir={};for(const nm of['thigh','shin']){const c=nm==='thigh'?'shin':'foot';bindDir[nm]=_V(RJ[c]).sub(_V(RJ[nm])).normalize()}
  const bindQ={};for(const nm of['thigh','shin']){bindQ[nm]=frameQuat(bindDir[nm],new THREE.Vector3(0,0,1),new THREE.Quaternion())}
  const armBindDir={up:_V(RJ.farm).sub(_V(RJ.uarm)).normalize(),fo:_V(RJ.hand).sub(_V(RJ.farm)).normalize()};
  const armQ={up:frameQuat(armBindDir.up,new THREE.Vector3(0,0,1),new THREE.Quaternion()),fo:frameQuat(armBindDir.fo,new THREE.Vector3(0,0,1),new THREE.Quaternion())};
  // scratch
  const qh=new THREE.Quaternion(),qs=new THREE.Quaternion(),qc=new THREE.Quaternion(),qn=new THREE.Quaternion(),qhd=new THREE.Quaternion();
  const q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion(),q4=new THREE.Quaternion(),eul=new THREE.Euler(0,0,0,'YXZ');
  const hipsP=new THREE.Vector3(),Hj=new THREE.Vector3(),A=new THREE.Vector3(),Kp=new THREE.Vector3(),d=new THREE.Vector3(),pl=new THREE.Vector3(),tv=new THREE.Vector3(),tv2=new THREE.Vector3(),dir1=new THREE.Vector3(),dir2=new THREE.Vector3(),bk=new THREE.Vector3();
  const yAx=new THREE.Vector3(0,1,0);
  function worldQ(yaw,pitch,roll,out){ // yaw about Y, then pitch about world X, roll about world Z
    out.setFromAxisAngle(yAx,yaw);q4.setFromAxisAngle(_X,pitch);out.premultiply(q4);q4.setFromAxisAngle(_Z,roll);out.premultiply(q4);return out}
  const _X=new THREE.Vector3(1,0,0),_Z=new THREE.Vector3(0,0,1);
  const setLocal=(bone,parentQ,q)=>{bone.quaternion.copy(parentQ).invert().multiply(q)};
  const pw=new THREE.Quaternion();
  function leg(side,footZ,footYaw,hipsQ,hipsPos,lift){
    const sx=side==='R'?1:-1;
    // hip joint in mesh space
    tv.set(sx*RJ.thigh[0],RJ.thigh[1]-RJ.hips[1],RJ.thigh[2]-RJ.hips[2]).applyQuaternion(hipsQ);Hj.copy(hipsPos).add(tv);
    // ankle target (on the deck, following its rocker)
    A.set(0,deckAt(footZ)-deck0+.108+lift,footZ);
    d.copy(A).sub(Hj);let dist=d.length();const dc=clamp(dist,Math.abs(L1-L2)+.01,L1+L2-.005);d.multiplyScalar(1/dist);
    A.copy(Hj).addScaledVector(d,dc);
    const aa=(L1*L1-L2*L2+dc*dc)/(2*dc),h=Math.sqrt(Math.max(0,L1*L1-aa*aa));
    // knee points where the toes point (plus a touch outward)
    pl.set(-Math.sin(footYaw),.15,-Math.cos(footYaw));pl.addScaledVector(d,-pl.dot(d)).normalize();
    Kp.copy(Hj).addScaledVector(d,aa).addScaledVector(pl,h);
    dir1.copy(Kp).sub(Hj).normalize();dir2.copy(A).sub(Kp).normalize();bk.copy(pl).negate();
    frameQuat(dir1,bk,q1).multiply(q2.copy(bindQ.thigh).invert());           // thigh world rotation
    setLocal(B['thigh'+side],hipsQ,q1);
    frameQuat(dir2,bk,q3).multiply(q2.copy(bindQ.shin).invert());            // shin world rotation
    setLocal(B['shin'+side],q1,q3);
    q4.setFromAxisAngle(yAx,footYaw);                                          // foot flat on the deck, pointing along footYaw
    setLocal(B['foot'+side],q3,q4);
  }
  const armDir=new THREE.Vector3(),armBack=new THREE.Vector3(),fdir=new THREE.Vector3();
  function arm(side,chestQ,up,fo,roll){
    // up/fo: world direction vectors for upper arm / forearm
    armBack.set(0,0,1).applyQuaternion(chestQ);
    frameQuat(up,armBack,q1).multiply(q2.copy(armQ.up).invert());
    setLocal(B['uarm'+side],chestQ,q1);
    frameQuat(fo,armBack,q3).multiply(q2.copy(armQ.fo).invert());
    setLocal(B['farm'+side],q1,q3);
    B['hand'+side].quaternion.identity();
    B['clav'+side].quaternion.identity();
  }
  const aU=new THREE.Vector3(),aF=new THREE.Vector3();
  S.anim=function(dt,t,a){
    const lean=a.lean||0;
    K.slide=damp(K.slide,a.sliding?1:0,14,dt);K.air=damp(K.air,a.air?1:0,9,dt);K.lean=damp(K.lean,lean,12,dt);K.crouch=damp(K.crouch,a.crouch||0,16,dt);
    const sp=a.speedN||0,bst=a.boosting?1:0;
    // ---- board ----
    tilt.rotation.z=damp(tilt.rotation.z,-lean*.5,16,dt);tilt.rotation.y=damp(tilt.rotation.y,-lean*.2,14,dt);
    tilt.rotation.x=damp(tilt.rotation.x,a.air?clamp(-(a.vy||0)*.012,-.25,.25):0,10,dt);
    // ---- stance ----
    const c=clamp(.5+K.crouch*.4+K.slide*.52-K.air*.2+Math.sin(t*4.2)*.015,0,1);
    const bob=Math.sin(t*4.2+1)*.008;
    const yawH=-.95+K.lean*.12,pitchH=-.05-K.slide*.25-sp*.05,rollH=K.lean*.1;
    hipsP.set(-K.lean*.05,.108+.84-c*.41+bob+K.air*.04,.02+K.slide*-.06);
    worldQ(yawH,pitchH,rollH,qh);B.hips.position.copy(hipsP);B.hips.quaternion.copy(qh);
    // legs (front foot toward the nose = -Z)
    const spread=.38+K.slide*.1,lift=K.air*.2;
    leg('L',-spread,-1.3,qh,hipsP,lift*.6);leg('R',spread+.06,-1.05,qh,hipsP,lift);
    // torso: counter-twist so the shoulders open toward the nose, lean into the turn / the slide
    const yawS=yawH+.42,yawC=yawH+.78,pitchT=-.12-sp*.1-bst*.12-K.slide*.55+K.air*.08,rollT=-K.lean*.18;
    worldQ(yawS,pitchT*.45,rollT*.4,qs);setLocal(B.spine,qh,qs);
    worldQ(yawC,pitchT*.7,rollT*.8,qc);setLocal(B.chest,qs,qc);
    worldQ(yawC+.25+(a.look||0)*.5,pitchT*.4+.05,rollT*.4,qn);setLocal(B.neck,qc,qn);
    worldQ(yawC+.45+(a.look||0)*.7,.04+K.slide*.3-K.air*.05,rollT*.3,qhd);setLocal(B.head,qn,qhd);
    // arms: balance pose, thrown wide in the air, tucked forward when sliding
    const aw=K.air,sl=K.slide,swing=Math.sin(t*3)*.05+Math.abs(K.lean)*.25;
    // front arm (L): toward the nose, rear arm (R): behind
    aU.set(.28+aw*.5,-.3+aw*.95+sl*.1,-.9-sl*.2).normalize();aF.copy(aU).add(tv2.set(0,-.55+aw*.7,-.35+sl*-.4)).normalize();
    arm('L',qc,aU,aF);
    aU.set(.3+aw*.5,-.32+aw*.95+sl*-.2,.88+sl*.1).normalize();aF.copy(aU).add(tv2.set(0,-.5+aw*.7,.15)).normalize();
    arm('R',qc,aU,aF);
    // thruster flame + scarf
    const f=.8+.25*Math.sin(t*30)+sp*.5+bst*1.2;flame.scale.setScalar(f);flame2.scale.setScalar(.4*f);
    scarfHold.quaternion.copy(qc).invert();
    const p=scarf.geometry.attributes.position;for(let i=0;i<p.count;i++){const z=scarfBase[i*3+2];p.setY(i,Math.sin(t*9+z*3.5)*.07*(z+.75));p.setX(i,scarfBase[i*3]+Math.sin(t*7+z*2.5)*.05*(z+.75)-K.lean*.1*(z+.75))}
    p.needsUpdate=true;
    shield.rotation.y+=dt*1.4;passport.rotation.y-=dt*1.1;magnet.rotation.z+=dt*2;
    const h=Math.max(0,root.position.y-.05),k=1/(1+h*.5);
    shadow.position.y=-root.position.y+.02;shadow.scale.set(k,k,1);shadow.material.opacity=.45*k*k;
  };
  S.setStyle(Settings.board,Settings.trail);
  return S;
}
try{HD.ok=typeof MODEL_DATA==='object'&&!!MODEL_DATA.human&&!!MODEL_DATA.board}catch(e){HD.err=e}
