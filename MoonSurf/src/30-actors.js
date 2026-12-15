/* ===== Characters: Surfer, Moonlings, Bearlings, Baron Dip ===== */
const std=(color,o)=>new THREE.MeshStandardMaterial(Object.assign({color,roughness:.4,metalness:.1},o||{}));
const basic=(color,o)=>new THREE.MeshBasicMaterial(Object.assign({color},o||{}));

/* logo badge: purple rounded square + white circle (collectible badge / emblem) */
TEX.badge=mpTex(128,128,(g,w,h)=>{drawMP(g,6,6,w-12)});
/* banner with the logo mark on the left and fitted text (Moonling flags, gate banners) */
function bannerTex(text,bg,fg,w,h){
  w=w||256;h=h||128;
  return mpTex(w,h,(g,w,h)=>{g.fillStyle=bg;rrect(g,4,4,w-8,h-8,h*.14);g.fill();g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=Math.max(3,h*.03);rrect(g,h*.08,h*.08,w-h*.16,h-h*.16,h*.1);g.stroke();
    const ls=h*.5,lx=h*.2,tx=lx+ls+h*.12,avail=w-tx-h*.18;
    g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font='900 100px system-ui,Arial,sans-serif';
    const fs=Math.min(h*.42,100*avail/Math.max(1,g.measureText(text).width));g.font='900 '+fs+'px system-ui,Arial,sans-serif';g.fillText(text,tx+avail/2,h/2+h*.03);
    drawMP(g,lx,h/2-ls/2,ls)});
}
const BANNERS=[['MoonPay','#ffffff','#5a2bc0'],['To the Moon','#7715F6','#ffffff'],['HODL','#7715F6','#ffffff'],['LFG','#ffffff','#7715F6'],['MoonPay','#7715F6','#ffffff']].map(b=>({tex:bannerTex(b[0],b[1],b[2])}));

/* ---------- Surfer ---------- */
const boardGeo=(()=>{
  const s=new THREE.Shape();
  s.moveTo(0,1.3);s.bezierCurveTo(.22,1.0,.42,.5,.4,0);s.bezierCurveTo(.4,-.6,.3,-1.0,0,-1.1);s.bezierCurveTo(-.3,-1.0,-.4,-.6,-.4,0);s.bezierCurveTo(-.42,.5,-.22,1.0,0,1.3);
  const g=new THREE.ExtrudeGeometry(s,{depth:.06,bevelEnabled:true,bevelThickness:.045,bevelSize:.05,bevelSegments:3,curveSegments:20});
  g.rotateX(-Math.PI/2);g.scale(.92,1,1.3);return g;
})();
const auraVS='varying vec3 vN,vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}';
const auraFS='uniform vec3 uColor;uniform float uA;varying vec3 vN,vV;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);gl_FragColor=vec4(uColor*(.55+f*1.6),(f*.9+.07)*uA);}';
function auraMat(color){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,uniforms:{uColor:{value:new THREE.Color(color)},uA:{value:1}},vertexShader:auraVS,fragmentShader:auraFS})}

function buildSurfer(){
  const root=new THREE.Group(),tilt=new THREE.Group();root.add(tilt);
  const suit=std(0xdde0f2,{metalness:.8,roughness:.3,envMapIntensity:1.0});
  const acc=std(0x7b2cff,{emissive:0x7b2cff,emissiveIntensity:1,metalness:.3,roughness:.3});
  const visor=std(0x140538,{metalness:1,roughness:.04,envMapIntensity:2.4,emissive:0x2a0a66,emissiveIntensity:.5});
  const deckMat=std(0xdfe3ee,{metalness:.92,roughness:.22,envMapIntensity:1.0});
  const glowMat=addMat(0x9d5cff,.7);
  const board=new THREE.Mesh(boardGeo,deckMat);board.position.y=.2;tilt.add(board);
  const under=new THREE.Mesh(boardGeo,glowMat);under.scale.set(1.14,.3,1.06);under.position.y=.12;tilt.add(under);
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(.05,.012,1.7),glowMat);stripe.position.set(0,.33,-.1);tilt.add(stripe);
  const gMat=new THREE.MeshBasicMaterial({map:TEX.soft,color:0x9d5cff,transparent:true,opacity:.4,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
  const gp=new THREE.Mesh(new THREE.PlaneGeometry(2.1,4),gMat);gp.rotation.x=-Math.PI/2;gp.position.set(0,.04,-.05);root.add(gp);
  const flame=glowSprite(0x9d5cff,1.1,.7);flame.position.set(0,.24,1.2);tilt.add(flame);
  const flame2=glowSprite(0xffffff,.4,.7);flame2.position.set(0,.24,1.15);tilt.add(flame2);
  /* rider */
  const rider=new THREE.Group();rider.position.set(0,.34,.1);tilt.add(rider);
  const legs=new THREE.Group();rider.add(legs);
  function leg(x,z){const l=new THREE.Group();l.position.set(x,0,z);
    const th=new THREE.Mesh(new THREE.CylinderGeometry(.125,.095,.5,12),suit);th.position.y=.32;l.add(th);
    const boot=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),suit);boot.scale.set(.15,.09,.24);boot.position.set(0,.06,-.03);l.add(boot);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.105,.018,6,16),acc);ring.rotation.x=Math.PI/2;ring.position.y=.5;l.add(ring);return l}
  legs.add(leg(-.15,-.22),leg(.15,.2));
  const torso=new THREE.Mesh(new THREE.SphereGeometry(.3,22,16),suit);torso.scale.set(1,1.15,.84);torso.position.y=.88;rider.add(torso);
  const belt=new THREE.Mesh(new THREE.TorusGeometry(.26,.035,8,24),acc);belt.rotation.x=Math.PI/2;belt.position.y=.66;belt.scale.set(1,.86,1);rider.add(belt);
  const chest=new THREE.Mesh(new THREE.CircleGeometry(.11,20),new THREE.MeshBasicMaterial({map:TEX.glow,color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));chest.position.set(0,.98,-.255);chest.rotation.y=Math.PI;rider.add(chest);
  const pack=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),acc);pack.scale.set(.19,.27,.14);pack.position.set(0,.9,.29);rider.add(pack);
  const logo=new THREE.Mesh(new THREE.PlaneGeometry(.27,.27),new THREE.MeshBasicMaterial({map:TEX.badge,transparent:true}));logo.position.set(0,.93,.436);rider.add(logo);
  for(const sx of[-1,1]){const n=new THREE.Mesh(new THREE.CylinderGeometry(.04,.055,.1,10),suit);n.position.set(sx*.08,.64,.31);rider.add(n);const f=glowSprite(0xb57bff,.4,.9);f.position.set(sx*.08,.58,.31);rider.add(f)}
  const head=new THREE.Group();head.position.y=1.43;rider.add(head);
  const skull=new THREE.Mesh(new THREE.SphereGeometry(.28,24,18),suit);head.add(skull);
  const vis=new THREE.Mesh(new THREE.SphereGeometry(.292,24,12,Math.PI*.95,Math.PI*1.1,Math.PI*.3,Math.PI*.36),visor);head.add(vis);
  const vGlow=new THREE.Mesh(new THREE.SphereGeometry(.296,24,6,Math.PI*.95,Math.PI*1.1,Math.PI*.3,Math.PI*.05),addMat(0xc9a8ff,.9));head.add(vGlow);
  for(const sx of[-1,1]){const e=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.06,14),acc);e.rotation.z=Math.PI/2;e.position.set(sx*.28,-.01,.02);head.add(e)}
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.2,6),suit);ant.position.set(.1,.34,.1);ant.rotation.z=-.3;head.add(ant);
  const antB=glowSprite(0xd9bfff,.2,1);antB.position.set(.16,.44,.1);head.add(antB);
  function arm(sx){const a=new THREE.Group();a.position.set(sx*.33,1.12,0);
    const c=new THREE.Mesh(new THREE.CylinderGeometry(.07,.058,.44,10),suit);c.position.y=-.22;a.add(c);
    const h=new THREE.Mesh(new THREE.SphereGeometry(.075,12,10),acc);h.position.y=-.47;a.add(h);rider.add(a);return a}
  const armL=arm(-1),armR=arm(1);
  const scarf=new THREE.Mesh(new THREE.PlaneGeometry(.22,1.5,1,12),new THREE.MeshBasicMaterial({color:0xb57bff,transparent:true,opacity:.7,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  scarf.geometry.rotateX(-Math.PI/2);scarf.position.set(0,1.2,.95);rider.add(scarf);
  const scarfBase=Float32Array.from(scarf.geometry.attributes.position.array);
  /* auras */
  const shield=new THREE.Mesh(new THREE.SphereGeometry(1.35,28,18),auraMat(0xb57bff));shield.position.y=.95;shield.visible=false;root.add(shield);
  const passport=new THREE.Mesh(new THREE.SphereGeometry(1.5,28,18),auraMat(0xffd250));passport.position.y=.95;passport.visible=false;root.add(passport);
  const boost=new THREE.Mesh(new THREE.SphereGeometry(1.2,20,14),auraMat(0xffffff));boost.position.y=.95;boost.scale.set(1,1,2.6);boost.visible=false;root.add(boost);
  const magnet=new THREE.Mesh(new THREE.RingGeometry(1.1,1.25,40),addMat(0xff5d8a,.8));magnet.rotation.x=Math.PI/2;magnet.position.y=.2;magnet.visible=false;root.add(magnet);
  const S={root,tilt,rider,board,under,glowMat,deckMat,gMat,flame,flame2,armL,armR,head,legs,scarf,scarfBase,shield,passport,boost,magnet,acc,suit,vis};
  S.setStyle=function(boardId,trailId){
    const b=BOARDS.find(x=>x.id===boardId)||BOARDS[0];
    deckMat.color.set(b.deck);glowMat.color.set(b.glow);gMat.color.set(b.glow);flame.material.color.set(b.glow);
    acc.color.set(b.glow);acc.emissive.set(b.glow);scarf.material.color.set(b.glow);
    deckMat.metalness=boardId==='obsidian'?.7:.92;
  };
  S.anim=function(dt,t,a){
    const lean=a.lean;
    S.rider.position.y=.34+Math.sin(t*4.2)*.018-(a.sliding?.3:0)-(a.crouch||0)*.12;
    S.rider.scale.y=a.sliding?.58:1-(a.crouch||0)*.1;
    S.rider.rotation.x=damp(S.rider.rotation.x,a.sliding?.62:(a.air?-.08:0),18,dt);
    S.rider.rotation.z=damp(S.rider.rotation.z,-lean*.14,14,dt);
    S.tilt.rotation.z=damp(S.tilt.rotation.z,-lean*.5,16,dt);
    S.tilt.rotation.y=damp(S.tilt.rotation.y,-lean*.2,14,dt);
    S.tilt.rotation.x=damp(S.tilt.rotation.x,a.air?clamp(-a.vy*.012,-.25,.25):0,10,dt);
    const aw=a.air?2.4:.6+Math.sin(t*3)*.06+Math.abs(lean)*.5;
    S.armL.rotation.z=damp(S.armL.rotation.z,-aw+lean*.5,16,dt);S.armR.rotation.z=damp(S.armR.rotation.z,aw+lean*.5,16,dt);
    S.armL.rotation.x=S.armR.rotation.x=a.sliding?-.9:0;
    S.head.rotation.y=damp(S.head.rotation.y,a.look||0,6,dt);
    const f=.8+.25*Math.sin(t*30)+a.speedN*.5+(a.boosting?1.2:0);S.flame.scale.setScalar(1.0*f);S.flame2.scale.setScalar(.4*f);
    // scarf flutter
    const p=S.scarf.geometry.attributes.position;for(let i=0;i<p.count;i++){const z=S.scarfBase[i*3+2];p.setY(i,Math.sin(t*9+z*3.5)*.07*(z+.75)+Math.abs(lean)*0);p.setX(i,S.scarfBase[i*3]+Math.sin(t*7+z*2.5)*.05*(z+.75)-lean*.1*(z+.75))}
    p.needsUpdate=true;
    S.shield.rotation.y+=dt*1.4;S.passport.rotation.y-=dt*1.1;S.magnet.rotation.z+=dt*2;
  };
  return S;
}

/* ---------- Moonling (cheering minion with a round white moon head) ---------- */
const MLG={body:new THREE.SphereGeometry(.3,18,14),head:new THREE.SphereGeometry(.34,22,16),ball:new THREE.SphereGeometry(1,10,8),eye:new THREE.SphereGeometry(.04,8,6),arm:new THREE.CylinderGeometry(.045,.04,.2,8),pole:new THREE.CylinderGeometry(.018,.018,1.5,6),
  smile:new THREE.TorusGeometry(.06,.013,6,12,Math.PI),plane:new THREE.PlaneGeometry(.95,.48)};
const MLM={body:std(0x7b2cff,{roughness:.3,metalness:.12,emissive:0x3a10a8,emissiveIntensity:.5,envMapIntensity:1}),head:std(0xffffff,{roughness:.35,emissive:0xcfc0ff,emissiveIntensity:.22}),crater:std(0xd6cdea,{roughness:.8}),eye:basic(0x1a0a3a),cheek:basic(0xff9ad0,{transparent:true,opacity:.75}),pole:std(0xdfe3ee,{metalness:.9,roughness:.25}),halo:null};
function buildMoonling(withBanner){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);
  const m=(geo,mat,x,y,z,sx,sy,sz)=>{const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);if(sx)o.scale.set(sx,sy,sz);inner.add(o);return o};
  m(MLG.ball,MLM.body,-.12,.1,0,.1,.09,.13);m(MLG.ball,MLM.body,.12,.1,0,.1,.09,.13);
  m(MLG.body,MLM.body,0,.4,0,1,1.1,.95);
  m(MLG.head,MLM.head,0,.95,0);
  m(MLG.eye,MLM.eye,-.12,.99,-.315,1.2,1.5,1);m(MLG.eye,MLM.eye,.12,.99,-.315,1.2,1.5,1);
  const sm=m(MLG.smile,MLM.eye,0,.9,-.325);sm.rotation.z=Math.PI;
  m(MLG.ball,MLM.cheek,-.2,.92,-.29,.06,.04,.01);m(MLG.ball,MLM.cheek,.2,.92,-.29,.06,.04,.01);
  m(MLG.ball,MLM.crater,.08,1.25,.12,.07,.04,.07);m(MLG.ball,MLM.crater,-.15,1.18,.18,.05,.03,.05);m(MLG.ball,MLM.crater,.2,1.08,.2,.045,.03,.045);
  const mkArm=sx=>{const a=new THREE.Group();a.position.set(sx*.27,.52,0);const c=new THREE.Mesh(MLG.arm,MLM.body);c.position.y=-.1;a.add(c);const h=new THREE.Mesh(MLG.ball,MLM.head);h.scale.setScalar(.065);h.position.y=-.21;a.add(h);inner.add(a);return a};
  const armL=mkArm(-1),armR=mkArm(1);
  const U={inner,armL,armR,ph:rnd(TAU),banner:null,cheer:0,base:0};
  if(withBanner){const b=pick(BANNERS);const pole=new THREE.Mesh(MLG.pole,MLM.pole);pole.position.set(.4,.78,-.05);inner.add(pole);
    const pl=new THREE.Mesh(MLG.plane,new THREE.MeshBasicMaterial({map:b.tex,side:THREE.DoubleSide,fog:true}));pl.position.set(.4,1.4,-.05);inner.add(pl);U.banner=pl}
  g.userData=U;g.scale.setScalar(.85);return g;
}
function animMoonling(g,t,cheer,dt){
  const U=g.userData;if(!U)return;const k=cheer;
  const hop=Math.abs(Math.sin(t*6.5+U.ph))*.2*k;U.inner.position.y=hop;
  const w=Math.sin(t*9+U.ph);
  U.armL.rotation.z=-(.5+(2.2+w*.5)*k);U.armR.rotation.z=(.5+(2.2-w*.5)*k);
  U.inner.rotation.z=Math.sin(t*3+U.ph)*.06*k;
  if(U.banner){U.banner.rotation.z=Math.sin(t*5+U.ph)*.08*k;U.banner.rotation.y=Math.sin(t*2+U.ph)*.15}
}

/* ---------- Bearling (grumpy dark-red minion who builds traps) ---------- */
function buildBearling(){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);
  const red=std(0x9a1830,{roughness:.45,emissive:0x50061a,emissiveIntensity:.6}),light=std(0xd0485e,{roughness:.5,emissive:0x40061a,emissiveIntensity:.4}),dark=std(0x2a0612,{roughness:.6});
  const m=(geo,mat,x,y,z,sx,sy,sz)=>{const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);if(sx)o.scale.set(sx,sy,sz);inner.add(o);return o};
  m(MLG.ball,red,0,.62,0,.5,.46,.44);
  m(MLG.ball,red,0,1.2,0,.4,.36,.36);
  m(MLG.ball,red,-.3,1.5,0,.14,.14,.1);m(MLG.ball,red,.3,1.5,0,.14,.14,.1);
  m(MLG.ball,light,-.3,1.5,-.04,.08,.08,.05);m(MLG.ball,light,.3,1.5,-.04,.08,.08,.05);
  m(MLG.ball,light,0,1.1,-.3,.17,.12,.1);m(MLG.ball,dark,0,1.15,-.4,.045,.035,.03);
  m(MLG.ball,basic(0xffffff),-.15,1.26,-.31,.09,.095,.04);m(MLG.ball,basic(0xffffff),.15,1.26,-.31,.09,.095,.04);
  m(MLG.ball,basic(0x1a0008),-.14,1.25,-.345,.045,.05,.02);m(MLG.ball,basic(0x1a0008),.14,1.25,-.345,.045,.05,.02);
  const b1=m(new THREE.BoxGeometry(.2,.05,.05),dark,-.15,1.37,-.33);b1.rotation.z=-.5;const b2=m(new THREE.BoxGeometry(.2,.05,.05),dark,.15,1.37,-.33);b2.rotation.z=.5;
  const fr=m(MLG.smile,dark,0,1.0,-.38);fr.scale.setScalar(1.1);
  const armL=m(MLG.ball,red,-.5,.7,-.15,.13,.2,.13),armR=m(MLG.ball,red,.5,.7,-.15,.13,.2,.13);
  const pod=m(new THREE.CylinderGeometry(.7,.55,.16,24),std(0x2c2638,{metalness:.8,roughness:.3}),0,.02,0);
  const pg=glowSprite(0xff3a5c,1.8,.85);pg.position.set(0,-.1,0);inner.add(pg);
  const bomb=m(new THREE.SphereGeometry(.2,12,10),std(0x1a1020,{roughness:.4,emissive:0x400010}),0,.78,-.5);
  const fuse=glowSprite(0xff7a40,.45,1);fuse.position.set(0,1.0,-.5);inner.add(fuse);
  g.userData={inner,armL,armR,bomb,fuse,pg,ph:rnd(TAU)};g.scale.setScalar(1.15);return g;
}

/* ---------- Baron Dip ---------- */
function candleChartTex(w,h,alpha){
  return canTex(w,h,(g)=>{
    if(!alpha){const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#3a0612');gr.addColorStop(1,'#12020a');g.fillStyle=gr;g.fillRect(0,0,w,h)}
    g.strokeStyle='rgba(255,90,120,.16)';g.lineWidth=1;for(let i=1;i<6;i++){g.beginPath();g.moveTo(0,h*i/6);g.lineTo(w,h*i/6);g.stroke()}
    const n=Math.max(5,Math.round(w/34));let y=h*.16;
    for(let i=0;i<n;i++){const x=(i+.5)*w/n,cw=w/n*.5,drop=h*(.035+Math.random()*.09),len=h*(.05+Math.random()*.1);y+=drop*.9;
      const top=y-len*.2,bot=y+len;g.strokeStyle='#ff3d63';g.lineWidth=Math.max(2,w/110);g.beginPath();g.moveTo(x,top-h*.045);g.lineTo(x,bot+h*.05);g.stroke();
      const grd=g.createLinearGradient(0,top,0,bot);grd.addColorStop(0,'#ff7a95');grd.addColorStop(1,'#d01238');g.fillStyle=grd;g.fillRect(x-cw/2,top,cw,bot-top);y=bot*.92+y*.08}
    g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=Math.max(2,w/90);g.setLineDash([w/30,w/45]);g.beginPath();g.moveTo(0,h*.14);g.lineTo(w,h*.9);g.stroke();g.setLineDash([]);
  });
}
TEX.wall1=candleChartTex(256,512,false);TEX.wall2=candleChartTex(512,512,false);
function buildBaron(){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);
  const nf={fog:false};
  const cloakTex=canTex(128,128,(c,w,h)=>{for(let i=0;i<8;i++){c.fillStyle=i%2?'#14020a':'#b01230';c.fillRect(i*w/8,0,w/8+1,h)}const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.55)');c.fillStyle=gr;c.fillRect(0,0,w,h)},{repeat:true});
  const cloak=new THREE.Mesh(new THREE.CylinderGeometry(.55,1.5,4.4,24,1,true),std(0xffffff,Object.assign({map:cloakTex,side:THREE.DoubleSide,roughness:.6,emissive:0x40000c,emissiveIntensity:.5},nf)));cloak.position.y=2.2;inner.add(cloak);
  const collar=new THREE.Mesh(new THREE.CylinderGeometry(1.1,.6,1.2,4,1,true),std(0x7a0c22,Object.assign({side:THREE.DoubleSide,roughness:.6,emissive:0x30000a},nf)));collar.position.set(0,4.55,.1);collar.rotation.y=Math.PI/4;inner.add(collar);
  const head=new THREE.Group();head.position.y=4.95;inner.add(head);
  const skin=std(0xc9b4d8,Object.assign({roughness:.6},nf));
  const skull=new THREE.Mesh(new THREE.SphereGeometry(.5,22,16),skin);skull.scale.set(.95,1.12,.95);head.add(skull);
  const face=new THREE.Mesh(new THREE.PlaneGeometry(.95,.95),new THREE.MeshBasicMaterial({map:canTex(128,128,(c,w,h)=>{
    c.fillStyle='#ff2a50';c.shadowColor='#ff2a50';c.shadowBlur=10;
    c.beginPath();c.moveTo(18,50);c.lineTo(50,64);c.lineTo(52,50);c.closePath();c.fill();c.beginPath();c.moveTo(110,50);c.lineTo(78,64);c.lineTo(76,50);c.closePath();c.fill();
    c.shadowBlur=0;c.fillStyle='#1a0008';c.beginPath();c.moveTo(24,84);c.quadraticCurveTo(64,128,104,84);c.quadraticCurveTo(64,100,24,84);c.fill();
    c.fillStyle='#fff';for(let i=0;i<5;i++){const x=34+i*15;c.beginPath();c.moveTo(x,92-Math.abs(i-2)*1.5);c.lineTo(x+7,92-Math.abs(i-2)*1.5);c.lineTo(x+3.5,102-Math.abs(i-2)*3);c.fill()}
    c.strokeStyle='#5a3a78';c.lineWidth=3;c.beginPath();c.moveTo(56,78);c.lineTo(60,82);c.stroke();
  }),transparent:true,fog:false}));face.position.set(0,-.02,.485);head.add(face);
  const hat=new THREE.Mesh(new THREE.CylinderGeometry(.4,.46,.85,18),std(0x120414,Object.assign({roughness:.4},nf)));hat.position.y=.82;head.add(hat);
  const brim=new THREE.Mesh(new THREE.CylinderGeometry(.74,.74,.07,22),std(0x120414,nf));brim.position.y=.42;head.add(brim);
  const band=new THREE.Mesh(new THREE.CylinderGeometry(.47,.47,.16,18),std(0xd0123a,Object.assign({emissive:0x900020,emissiveIntensity:.8},nf)));band.position.y=.55;head.add(band);
  const sleeveG=new THREE.CylinderGeometry(.12,.3,1.6,10);const sleeveM=std(0x9c0e28,Object.assign({roughness:.6,emissive:0x30000a},nf));
  const armL=new THREE.Group(),armR=new THREE.Group();armL.position.set(-.6,4.1,.1);armR.position.set(.6,4.1,.1);
  const sl=new THREE.Mesh(sleeveG,sleeveM);sl.position.y=-.8;armL.add(sl);const sr=sl.clone();armR.add(sr);inner.add(armL,armR);
  const emb=new THREE.Mesh(new THREE.PlaneGeometry(5.2,5.2),new THREE.MeshBasicMaterial({map:candleChartTex(256,256,true),transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));emb.position.set(0,3.3,-1.8);inner.add(emb);
  const eg=glowSprite(0xff2a50,14,.55);eg.position.set(0,3,-1.2);inner.add(eg);
  const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(2.2,1),std(0x1c1226,Object.assign({flatShading:true,roughness:.9},nf)));rock.scale.set(1.6,.55,1.6);rock.position.y=-.5;inner.add(rock);
  g.userData={inner,head,armL,armR,emb,eg,ph:0};return g;
}
