/* ===== Game state, player, zones, warp, camera, main loop ===== */
let surfer;
try{if(!HD.ok)throw HD.err||new Error('models missing');surfer=buildSurferHD()}catch(e){HD.ok=false;HD.err=e;console.warn('HD surfer unavailable, using the built-in rider:',e);surfer=buildSurfer()}
scene.add(surfer.root);
const DBG={cam:null};
const G={};
const P={};
const Q_BUF=.16;
let time=0,camX=0,camBlend=0,homeAng=-.3,acTrail=0,perfAcc=0,perfN=0,perfBad=0,lastFrame=0;
function freshG(){return{
  mode:'home',t:0,speed:0,scroll:0,distance:0,coinScore:0,coins:0,chain:0,combo:1,comboTimer:0,score:0,
  lives:3,maxLives:3,shield:false,magnet:0,passport:0,boost:0,invuln:0,dim:0,fudT:0,flash:0,shake:0,white:0,fovKick:0,
  zoneIdx:0,galaxy:0,warp:null,tube:null,stumble:0,cd:0,cdN:99,paused:false,dyingT:0,runSeed:1,runHue:0,baronT:5,hits:0,tunnelA:0,warpAmt:0,idleSpeed:2.4,newBest:false,pickups:0,smashed:0
}}
function freshP(){return{lane:1,from:0,to:1,laneT:1,baseX:0,x:0,y:0,vy:0,onGround:true,sliding:false,slideT:0,slideLand:false,pull:0,lean:0,crouch:0,bump:0,q:[]}}
Object.assign(G,freshG());Object.assign(P,freshP());
G.best=Store.get('best',0);G.vault=Store.get('vault',0);
const GRAV=34,JUMP_V=12.8,SLIDE_T=.78;

/* ---------- ambient + hero planets ---------- */
const AMB_KINDS=['moon','gas','ice','ringed','btc','eth','sol','vault'];
function ambientPlanets(dt,initial){
  const n=planets.filter(p=>!p.hero&&!p.home).length;
  if(n<(Q===QUALITY.low?3:5)&&(initial||Math.random()<dt*.8)){
    const side=Math.random()<.5?-1:1,kind=pick(AMB_KINDS),r=rnd(16,46);
    addPlanet(kind,side*rnd(60,130)+side*r*.4,rnd(-28,48),initial?rnd(-330,-150):-400,r,{hue:GAL_HUE[G.galaxy%GAL_HUE.length]+G.runHue,sf:rnd(.42,.6)});
  }
}
function spawnHero(zInG){
  const kind=ZONES[zInG].hero,side=Math.random()<.5?-1:1;
  addPlanet(kind,side*rnd(30,37),rnd(9,17),-300,rnd(18,24),{hue:G.galaxy?GAL_HUE[G.galaxy%GAL_HUE.length]:0,hero:true,sf:.62});
}
function homePlanets(){
  clearPlanets(false);
  addPlanet('moon',-30,22,150,44,{home:true,idle:-.35,sf:0});
  const lp=addPlanet('mplogo',aspect<1?36:58,aspect<1?17:13,175,aspect<1?22:27,{home:true,idle:-.3,sf:0});lp.g.rotation.y=Math.PI;lp.tint.set('#9b6bff');   // faces the home camera; tucked inward on narrow screens
  addPlanet('btc',-95,-12,230,34,{home:true,idle:-.4,sf:0});
}
/* the giant glowing logo planet: a slow background landmark of the first stage, and again after every warp */
function spawnLogoPlanet(){
  const side=Math.random()<.5?-1:1;
  const p=addPlanet('mplogo',side*rnd(34,46),rnd(30,38),-320,rnd(26,30),{sf:.2,hero:true});p.tint.set('#9b6bff');return p;
}

/* ---------- run lifecycle ---------- */
function applyHangar(){surfer.setStyle(Settings.board,Settings.trail)}
function resetRun(){
  const keep={best:G.best,vault:G.vault};
  Object.assign(G,freshG(),keep);Object.assign(P,freshP());
  G.maxLives=Settings.hard?1:3;G.lives=G.maxLives;G.runSeed=rndi(1,1e9);G.runHue=rnd(-.05,.05);
  resetWorld();clearPlanets(false);Pad.reset();Tube.reset();
  setPalette(zonePalette(0,0,G.runHue));
  surfer.root.position.set(0,0,0);surfer.root.rotation.set(0,0,0);surfer.root.scale.setScalar(1);surfer.root.visible=true;if(surfer.shadow)surfer.shadow.visible=true;
  surfer.shield.visible=surfer.passport.visible=surfer.boost.visible=surfer.magnet.visible=false;
  FX.update(0,0);glowFX.clear();confettiFX.clear();
}
function startRun(fromHome){
  SFX.init();
  resetRun();
  G.mode='countdown';G.cd=3.3;G.cdN=4;camBlend=fromHome?0:1;
  Pad.cheer=1;
  ambientPlanets(0,true);spawnHero(0);spawnLogoPlanet();
  UI.enterRun();
  SFX.setMusic(1,0,57);
}
function launch(){
  G.mode='run';G.speed=0;G.launchT=0;
  SFX.beep(true);
  shockwave(0,.5,0,0xffffff,9,.7,true);shockwave(0,1,0,0xb57bff,14,.9,false);
  FX.burst(0,.6,1,'#ffffff',30,14,.8);FX.confetti(0,2,-4,90,7,9);
  G.fovKick=14;addShake(.5);Pad.cheer=1;G.baronT=5.5;
  UI.countdownShow('GO!');
}
function die(){
  if(G.mode==='dying'||G.mode==='over')return;
  G.mode='dying';G.dyingT=0;G.lives=0;SFX.hit();SFX.over();addShake(1);G.flash=1;
  P.vy=10;P.y=Math.max(P.y,.01);P.onGround=false;P.dying=true;if(surfer.shadow)surfer.shadow.visible=false;
  FX.burst(P.x,1,0,'#ff4d6d',30,10,.7);FX.burst(P.x,1,0,'#b57bff',30,12,.7);shockwave(P.x,1,0,0xff4d6d,10,.8,false);
  UI.hudHide();
}
function endRun(){
  G.mode='over';
  const score=Math.floor(G.score);
  G.newBest=score>G.best;if(G.newBest){G.best=score;Store.set('best',G.best)}
  G.vault+=G.coins;Store.set('vault',G.vault);
  const lb=Store.get('lb',[]);lb.push({s:score,c:G.coins,d:Math.floor(G.distance),t:Date.now(),h:Settings.hard?1:0});lb.sort((a,b)=>b.s-a.s);Store.set('lb',lb.slice(0,5));
  UI.showOver();
}
function goHome(){
  resetRun();G.mode='home';camBlend=0;homePlanets();Pad.cheer=.55;glowFX.clear();confettiFX.clear();
  setPalette(zonePalette(0,0,0));SFX.setMusic(0,0,57);UI.enterHome();
}

/* ---------- input ---------- */
function act(a){if(G.mode!=='run'||G.paused)return;P.q.push({a,t:time});if(P.q.length>5)P.q.shift()}
function startLane(nl){
  const dir=nl>P.to?1:-1;P.from=P.x-P.pull;P.to=nl;P.laneT=0;P.lane=nl;
  SFX.whoosh(dir);P.lean=dir;FX.spark(P.x,.3,.8,'#d9bfff',4,3,.5);
}
function doJump(){P.vy=JUMP_V;P.onGround=false;P.sliding=false;SFX.jump();FX.burst(P.x,.2,.6,'#e1ccff',6,3,.4);P.crouch=1}
function doSlide(){P.sliding=true;P.slideT=SLIDE_T;SFX.slide();FX.spark(P.x,.15,.8,'#ffffff',5,3,.5)}
function processInput(dt){
  for(let i=0;i<P.q.length;i++){
    const q=P.q[i];if(time-q.t>Q_BUF){P.q.splice(i--,1);continue}
    let done=false;
    if(q.a==='left'||q.a==='right'){
      const dir=q.a==='left'?-1:1;
      if(P.laneT>=.55){const nl=clamp(P.to+dir,0,2);if(nl!==P.to)startLane(nl);else{P.bump=dir;SFX.tick()}done=true}
    }else if(q.a==='jump'){
      if(G.boost>0)done=true;else if(P.onGround){doJump();done=true}
    }else if(q.a==='slide'){
      if(G.boost>0)done=true;else if(P.onGround){doSlide();done=true}else{P.vy=Math.min(P.vy,-24);P.slideLand=true;done=true}
    }
    if(done)P.q.splice(i--,1);
  }
}
function swipeTh(){return lerp(60,14,Settings.swipe)}
const Inp={on:false,id:-1,ax:0,ay:0};
canvas.addEventListener('pointerdown',e=>{SFX.init();if(G.mode!=='run'||G.paused)return;Inp.on=true;Inp.id=e.pointerId;Inp.ax=e.clientX;Inp.ay=e.clientY;try{canvas.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault()},{passive:false});
canvas.addEventListener('pointermove',e=>{
  if(!Inp.on||e.pointerId!==Inp.id)return;const dx=e.clientX-Inp.ax,dy=e.clientY-Inp.ay,th=swipeTh();
  if(Math.max(Math.abs(dx),Math.abs(dy))<th)return;
  if(Math.abs(dx)>Math.abs(dy)*1.1)act(dx>0?'right':'left');else act(dy<0?'jump':'slide');
  Inp.ax=e.clientX;Inp.ay=e.clientY;e.preventDefault();
},{passive:false});
const endPtr=e=>{if(e.pointerId===Inp.id)Inp.on=false};
canvas.addEventListener('pointerup',endPtr);canvas.addEventListener('pointercancel',endPtr);canvas.addEventListener('lostpointercapture',endPtr);
document.addEventListener('touchmove',e=>{if(!e.target.closest||!e.target.closest('.body'))e.preventDefault()},{passive:false});
document.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('keydown',e=>{
  const k=e.key;
  if(k===' '||k.startsWith('Arrow'))e.preventDefault();
  if(UI.keyScreen(k,e))return;
  if(e.repeat)return;
  if(k==='ArrowLeft'||k==='a'||k==='A')act('left');
  else if(k==='ArrowRight'||k==='d'||k==='D')act('right');
  else if(k==='ArrowUp'||k==='w'||k==='W'||k===' ')act('jump');
  else if(k==='ArrowDown'||k==='s'||k==='S')act('slide');
  else if(k==='p'||k==='P'||k==='Escape')UI.togglePause();
});

/* ---------- gameplay events ---------- */
function addShake(a){if(!Settings.shake)return;G.shake=Math.max(G.shake,a*(RM()?.15:1))}
function collectCoin(c){
  const tp=COIN_TYPES[c.type];G.chain++;G.comboTimer=2.6;
  const mult=Math.min(5,1+Math.floor(G.chain/8));if(mult>G.combo){G.combo=mult;UI.comboPop();SFX.power('boost')}G.combo=mult;
  const pts=tp.val*G.combo;G.coinScore+=pts;G.coins++;
  if(c.grp){c.grp.got++;c.grp.live--}
  SFX.coin(G.chain-1,c.type);FX.spark(c.x,c.y,c.z,tp.glow,c.type?9:5,3.5,.7);
}
function comboBreak(){G.chain=0;G.combo=1;G.comboTimer=0}
/* the obstacle breaks into glowing shards + chunky debris */
function shatter(e){
  const col=CELL_COL[e.kind]||'#ffffff',b=e.box;
  const top=Math.min(b.y1,3.4),mid=b.r?b.cy:(b.y0+top)/2,hh=b.r?b.r:(top-b.y0)/2,w=b.r?b.r:b.hw;
  const n=Math.ceil(34*Q.fx);
  for(let i=0;i<n;i++){const c=FX.rgb(i%3===0?'#ffffff':col);
    confettiFX.emit(e.x+rnd(-w,w),mid+rnd(-hh,hh),e.z+rnd(-.3,.3),rnd(-6,6),rnd(1,6.5),rnd(-3,4),rnd(.7,1.3),rnd(.2,.38),rnd(.05,.12),c[0],c[1],c[2],1,-14,.5)}
  FX.burst(e.x,mid,e.z,col,16,8,.7);
}
function smash(e){
  e.solid=false;e.obj.visible=false;G.smashed++;G.coinScore+=25;
  shatter(e);shockwave(e.x,1.2,e.z,0xffffff,3.5,.4,false);SFX.tick();
}
function obstacleHit(e){
  if(G.mode!=='run'&&G.mode!=='warp')return;
  if(G.passport>0||G.boost>0||G.warp){smash(e);return}
  if(G.invuln>0){shatter(e);e.obj.visible=false;e.solid=false;return}
  if(G.shield){G.shield=false;G.invuln=1.5;SFX.shieldBreak();addShake(.5);shockwave(P.x,1,0,0xb57bff,8,.6,false);FX.burst(P.x,1,0,'#d9bfff',26,10,.6);smash(e);return}
  // a real hit: short camera shake, the board stumbles, a brief flicker of invincibility, the obstacle breaks apart
  G.lives--;G.hits++;comboBreak();G.invuln=1.8;SFX.hit();addShake(.9);G.flash=1;G.stumble=1;G.speed=Math.max(G.speed*.84,BASE_SPEED*.8);
  FX.burst(P.x,1,0,'#ff4d6d',18,8,.6);shockwave(P.x,1,0,0xff4d6d,7,.55,false);
  shatter(e);e.obj.visible=false;e.solid=false;
  if(G.lives<=0)die();
}
function fudTouch(){G.fudT=2.6}
function rampLaunch(e){
  G.boost=1.7;G.fovKick=16;SFX.boost();SFX.power('boost');shockwave(P.x,.4,0,0xffffff,10,.7,true);shockwave(P.x,1,0,0xb57bff,12,.8,false);addShake(.35);
  FX.burst(P.x,.6,0,'#ffffff',26,12,.7);P.sliding=false;P.slideT=0;P.q.length=0;
}
function pickupPower(kind,e){
  SFX.power(kind);G.pickups++;FX.burst(e.x,1.2,e.z,kind==='shield'?'#d9bfff':kind==='magnet'?'#ff5d8a':'#ffd250',24,8,.6);shockwave(e.x,1.1,e.z,kind==='magnet'?0xff5d8a:kind==='passport'?0xffd250:0xb57bff,5,.5,false);
  if(kind==='shield')G.shield=true;
  else if(kind==='magnet')G.magnet=9;
  else if(kind==='passport'){G.passport=6;G.invuln=Math.max(G.invuln,.4)}
}

/* ---------- space tunnel stage: starts at x3,000 points and runs for TUBE_LEN points, then the next planet zone ---------- */
function startTube(){
  G.tube={t:0,start:G.score,phase:'in'};G.zoneIdx=Math.floor(G.score/1000);
  tweenPalette(zonePalette(4,G.galaxy,G.runHue),1.6);
  Tube.target=1;Spawn.tube=true;Spawn.grace=Math.max(Spawn.grace,.7);
  G.white=Math.max(G.white,.7);G.fovKick=Math.max(G.fovKick,8);SFX.tube();
}
function updateTube(dt){
  const tb=G.tube;tb.t+=dt;
  Spawn.tube=tb.phase==='in'&&G.score<tb.start+TUBE_LEN-340;   // no tunnel-only traps in the last stretch (coins inflate score faster than distance), so none drift out past the exit
  if(tb.phase==='in'&&G.score>=tb.start+TUBE_LEN){
    tb.phase='out';tb.t=0;Tube.target=0;Spawn.tube=false;
    G.white=1;G.fovKick=Math.max(G.fovKick,12);SFX.flash();      // exit flash
    enterZone(Math.floor(G.score/1000));                          // then the next planet zone
  }else if(tb.phase==='out'&&tb.t>1.4)G.tube=null;
}

/* ---------- zones & warp ---------- */
function enterZone(zi){
  G.zoneIdx=zi;const zInG=zi%10;
  const p=zonePalette(zInG,G.galaxy,G.runHue);tweenPalette(p,3.4);
  UI.banner(zInG===0?'NEW GALAXY':'NEW ORBIT');   // graphic only, no commentary text
  SFX.orbit();Cheer.spawn();spawnHero(zInG);FX.confetti(0,3,-8,40,6,8);
  SFX.setMusic(null,0,57+[0,2,5,7,3,-2,1,4,-3,0][zInG]+G.galaxy);
}
function startWarp(){
  G.warp={phase:'approach',t:0,swapped:false};G.zoneIdx=Math.floor(G.score/1000);
  SFX.rumble(4.4);holeGroup.visible=true;holeGroup.position.set(0,1.8,-190);holeGroup.scale.setScalar(1);
}
function updateWarp(dt){
  const w=G.warp;w.t+=dt;
  if(w.phase==='approach'){
    const k=clamp(w.t/3.6,0,1);G.warpAmt=k*.35;holeGroup.position.z=lerp(-190,-26,k*k);holeGroup.scale.setScalar(lerp(.8,5.2,k*k));
    holeGroup.rotation.z+=dt*.5;holeGroup.children[1].rotation.z=0;
    G.fovKick=Math.max(G.fovKick,k*20);addShake(k*.18);
    if(w.t>=3.6){w.phase='tunnel';w.t=0;G.white=1;holeGroup.visible=false;tunnel.visible=true;tunnelMat.uniforms.uA.value=0;SFX.warpFlash();stars.visible=false;rocks.visible=false}
  }else if(w.phase==='tunnel'){
    G.tunnelA=Math.min(1,G.tunnelA+dt*2.5);tunnelMat.uniforms.uA.value=G.tunnelA;G.warpAmt=Math.min(1,G.warpAmt+dt*2);G.fovKick=34;addShake(.14);
    warpCoins(dt);
    if(w.t>=4.6){w.phase='emerge';w.t=0;G.white=1;G.galaxy++;
      const p=zonePalette(0,G.galaxy,G.runHue);setPalette(p);clearPlanets(false);ambientPlanets(0,true);
      for(const r of rockData)respawnRock(r,false);
      tunnel.visible=false;stars.visible=true;rocks.visible=true;
      G.zoneIdx=Math.floor(G.score/1000);
      UI.banner('NEW GALAXY');SFX.orbit();Cheer.spawn();spawnHero(0);spawnLogoPlanet();G.baronT=2.6;
      SFX.setMusic(null,0,57+G.galaxy*2);FX.confetti(0,3,-10,70,7,9);}
  }else if(w.phase==='emerge'){
    G.tunnelA=Math.max(0,G.tunnelA-dt*3);G.warpAmt=Math.max(0,G.warpAmt-dt*1.2);G.fovKick=Math.max(G.fovKick-dt*20,0);
    if(w.t>=1.8){G.warp=null;G.warpAmt=0;Spawn.cursor=0;Spawn.gap=Math.max(Spawn.gap,38);Spawn.grace=.8;Spawn.S=[{lane:0,act:0},{lane:1,act:0},{lane:2,act:0}];Spawn.path={lane:P.lane,act:0}}
  }
}
function warpCoins(dt){
  Spawn.wt=(Spawn.wt||0)-dt;if(Spawn.wt>0)return;Spawn.wt=.085;
  const t=G.warp.t,lane=clamp(Math.round(1+Math.sin(t*1.5)*1.3),0,2);
  addCoin(Math.random()<.12?coinTier():0,LANES[lane],.9+Math.sin(t*4)*.2,SPAWN_Z+4,null);
}

/* ---------- camera ---------- */
const camPos=new THREE.Vector3(),camTarget=new THREE.Vector3(),_ct=new THREE.Vector3();
function updateCamera(dt,t){
  const rm=RM(),sn=clamp((G.speed-BASE_SPEED)/(MAX_SPEED-BASE_SPEED),0,1);
  G.fovKick=Math.max(0,G.fovKick-dt*(G.warp?0:22));
  // wide perspective: about 70 degrees at base speed, widening to about 85 as speed rises (a little more inside the tunnel and on boosts)
  const extra=(rm?.3:1)*(sn*15+G.fovKick+Tube.amt*6);
  if(DBG.cam){camera.position.set(DBG.cam[0],DBG.cam[1],DBG.cam[2]);camera.lookAt(DBG.cam[3],DBG.cam[4],DBG.cam[5]);return}
  let camZ=5.8,camY=3.05;   // low, close chase camera
  if(aspect<1){const k=clamp((1-aspect)/.55,0,1);camZ+=k*2.8;camY+=k*.9}
  const dist=Math.hypot(camY-.9,camZ);
  const need=2*Math.atan(Math.tan(Math.atan(4.1/dist))/aspect)*180/Math.PI;
  const fov=clamp(Math.max(70+extra,need+(rm?0:extra*.35)),40,rm?84:112);
  if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();const sc=Math.floor(viewH*Math.min(window.devicePixelRatio||1,Q.pr))/(2*Math.tan(fov*Math.PI/360));glowFX.mat.uniforms.uScale.value=sc;confettiFX.mat.uniforms.uScale.value=sc}
  camX=damp(camX,P.x*.62,rm?6:3.6,dt);
  let sx=0,sy=0;
  if(G.shake>.001){sx=(Math.random()-.5)*G.shake*.55;sy=(Math.random()-.5)*G.shake*.45;G.shake=Math.max(0,G.shake-dt*2.6)}
  const yBoost=G.boost>0?clamp(P.y*.25,0,.7):P.y*.18;
  const warpDip=G.warp&&G.warp.phase!=='approach'?-1.2*G.tunnelA:0;
  if(camBlend<1){
    // orbit from the hero (front) view to the chase view
    const e=easeInOut(camBlend);
    const R=lerp(aspect<1?6.6:5.2,Math.hypot(camY-1.2,camZ),e),h=lerp(1.0,camY-1.2,e);
    homeAng=Math.sin(time*.35)*.5-.3;const th=lerp(homeAng,-Math.PI,e);
    camPos.set(Math.sin(th)*R,1.2+h,-Math.cos(th)*R);
    camTarget.set(0,lerp(1.25,1.2,e),lerp(0,-14,e));
    camera.position.copy(camPos);camera.lookAt(camTarget);
    camera.fov=lerp(aspect<1?64:52,fov,e);camera.updateProjectionMatrix();
  }else{
    camera.position.set(camX+sx,camY+yBoost+sy+warpDip,camZ);
    const pitch=Math.atan((camY+warpDip-1.2)/(camZ+14));
    camera.rotation.set(-pitch,0,rm?0:-(P.x-camX)*.012);
  }
}

/* ---------- player ---------- */
function updatePlayer(dt,t){
  processInput(dt);
  if(P.laneT<1){P.laneT=Math.min(1,P.laneT+dt/.12)}
  const e=P.laneT*P.laneT*(3-2*P.laneT);
  P.baseX=lerp(P.from,LANES[P.to],e);
  P.x=P.baseX+P.pull;
  P.lean=damp(P.lean,P.laneT<1?(LANES[P.to]-P.from>0?1:-1):0,P.laneT<1?30:10,dt);
  P.bump=damp(P.bump,0,10,dt);
  if(G.boost>0){
    P.y=damp(P.y,2.5+Math.sin(t*5)*.1,6,dt);P.vy=0;P.onGround=false;P.sliding=false;
  }else{
    if(!P.onGround){P.vy-=GRAV*dt;P.y+=P.vy*dt;
      if(P.y<=0){P.y=0;P.vy=0;P.onGround=true;SFX.land();FX.burst(P.x,.1,.8,'#e1ccff',8,4,.4);P.crouch=1;if(P.slideLand){P.slideLand=false;doSlide()}}}
  }
  P.crouch=damp(P.crouch,0,12,dt);
  if(P.sliding){P.slideT-=dt;if(P.slideT<=0)P.sliding=false}
}
function poseSurfer(dt,t){
  const sr=surfer.root;
  sr.position.x=P.x+P.bump*.12;sr.position.y=P.y;sr.position.z=0;
  if(G.mode==='dying'){return}
  surfer.anim(dt,t,{lean:P.lean,sliding:P.sliding,air:!P.onGround,vy:P.vy,crouch:P.crouch,speedN:clamp(G.speed/MAX_SPEED,0,1),boosting:G.boost>0,look:Math.sin(t*.6)*.3});
  // stumble after a hit: the board pitches forward and wobbles, then recovers
  const sk=G.stumble;sr.rotation.x=-.28*sk*sk;sr.rotation.z=sk>0?Math.sin(t*32)*.3*sk:0;
  sr.visible=!(G.invuln>0&&G.passport<=0&&Math.floor(t*14)%2===0);
  surfer.shield.visible=G.shield;surfer.shield.material.uniforms.uA.value=.8+.2*Math.sin(t*6);
  surfer.passport.visible=G.passport>0;surfer.passport.material.uniforms.uA.value=G.passport<1.5?(Math.floor(t*10)%2?1:.3):1;
  surfer.boost.visible=G.boost>0;surfer.magnet.visible=G.magnet>0;surfer.magnet.scale.setScalar(1+.1*Math.sin(t*8));
  rimLight.position.set(P.x,2.6,3);
}
const _tc=new THREE.Color(),_tc2=new THREE.Color();
function emitTrail(dt,t){
  const sp=Math.max(G.speed,3),tr=TRAILS.find(x=>x.id===Settings.trail)||TRAILS[0];
  acTrail+=dt*(55+sp*2)*(Q.fx>.5?1:.6);
  while(acTrail>=1){acTrail-=1;
    if(tr.c){_tc.set(tr.c[0]);_tc2.set(tr.c[1])}else{_tc.setHSL((t*.4+Math.random()*.1)%1,.85,.6);_tc2.setHSL((t*.4+.1)%1,.6,.85)}
    const k=Math.random(),r=_tc.r+(_tc2.r-_tc.r)*k*k,g=_tc.g+(_tc2.g-_tc.g)*k*k,b=_tc.b+(_tc2.b-_tc.b)*k*k;
    glowFX.emit(P.x+rnd(-.14,.14),P.y+.26+rnd(0,.12),1.15+rnd(0,.15),rnd(-.25,.25),rnd(0,.4),rnd(-.4,.2),rnd(.45,.75),rnd(.55,.8),.05,r,g,b,.85,0,0);
  }
}

/* ---------- main step per mode ---------- */
function ambientWorld(dt,ws,t,speedForLines){
  G.scroll+=ws*dt;
  updateRocks(dt,ws);updateShafts(dt,ws);updatePlanets(dt,ws,t);updateShocks(dt);updateSpeedLines(dt,ws,speedForLines);
  FX.update(dt,ws);Cheer.update(dt,ws,t);Baron.update(dt,ws,t);Pad.update(dt,ws,t);
}
function stepHome(dt,t){
  ambientWorld(dt,G.idleSpeed,t,0);
  camBlend=0;
  P.x=0;P.y=0;P.lean=0;poseSurfer(dt,t);
  surfer.root.position.y=.05+Math.sin(t*1.6)*.06;
  surfer.root.rotation.y=Math.sin(t*.5)*.25;
  if(Math.random()<dt*.9&&Pad.group.visible)FX.confetti(rnd(-5,5),3.2,rnd(-6,2),10,2,5);
  ambientPlanets(dt,false);
}
function stepCountdown(dt,t){
  ambientWorld(dt,G.idleSpeed,t,0);
  if(camBlend<1)camBlend=Math.min(1,camBlend+dt/1.5);
  G.cd-=dt;
  const n=Math.ceil(G.cd);
  if(n<=3&&n>=1&&n<G.cdN){G.cdN=n;SFX.beep(false);UI.countdownShow(String(n));FX.confetti(rnd(-4,4),2,-5,18,3,6);Pad.cheer=1}
  if(G.cd<=0)launch();
  P.x=0;P.lean=0;poseSurfer(dt,t);
  surfer.root.rotation.y=damp(surfer.root.rotation.y,0,4,dt);
  surfer.root.position.y=.05+Math.sin(t*3)*.03+camBlend*0;
  ambientPlanets(dt,false);
}
function stepRun(dt,t){
  G.t+=dt;G.launchT=(G.launchT||0)+dt;
  // speed curve (distance driven) + boosts
  const base=(BASE_SPEED+(MAX_SPEED-BASE_SPEED)*(1-Math.exp(-G.distance/3800)))*(1+Math.min(G.galaxy,4)*.035);
  let target=base;
  if(G.boost>0)target=base*1.65;
  if(G.warp){target=G.warp.phase==='tunnel'?92:(G.warp.phase==='approach'?lerp(base,78,clamp(G.warp.t/3.6,0,1)):lerp(92,base,clamp(G.warp.t/1.8,0,1)))}
  G.speed=damp(G.speed,target,G.boost>0||G.warp?4:(G.launchT<2.4?2.2:1.1),dt);
  const sp=G.speed;G.distance+=sp*dt;G.score=G.distance+G.coinScore;
  // timers
  G.invuln=Math.max(0,G.invuln-dt);if(G.magnet>0)G.magnet=Math.max(0,G.magnet-dt);if(G.passport>0)G.passport=Math.max(0,G.passport-dt);
  if(G.boost>0){G.boost=Math.max(0,G.boost-dt);if(G.boost===0)G.invuln=Math.max(G.invuln,.9)}
  if(G.comboTimer>0){G.comboTimer-=dt;if(G.comboTimer<=0&&G.chain>0)comboBreak()}
  G.fudT=Math.max(0,G.fudT-dt);G.dim=damp(G.dim,G.fudT>0?1:0,G.fudT>0?5:1.8,dt);
  G.flash=Math.max(0,G.flash-dt*2.2);G.white=Math.max(0,G.white-dt*1.6);G.stumble=Math.max(0,G.stumble-dt*2.2);
  updatePlayer(dt,t);
  // world
  if(!G.warp||G.warp.phase==='emerge'&&false){}
  if(!G.warp&&G.launchT>.4)spawnerUpdate(dt,sp);
  updateEnts(dt,sp,t);updateCoins(dt,sp,t);
  // speed lines always rush past (a constant sense of depth), more with speed, boosts, the warp and the tunnel
  ambientWorld(dt,sp,t,.22+clamp((sp-17)/22,0,1)*.4+(G.boost>0?.45:0)+(G.warp?.5:0)+Tube.amt*.35);
  ambientPlanets(dt,false);
  emitTrail(dt,t);
  // zones: every 1,000 points a new orbit; the tunnel stage at x3,000; a black-hole warp every 10,000
  const zi=Math.floor(G.score/1000);
  if(!G.warp&&!G.tube&&zi>G.zoneIdx){if(zi%10===0)startWarp();else if(zi%10===TUBE_ZONE)startTube();else enterZone(zi)}
  if(G.warp)updateWarp(dt);
  if(G.tube)updateTube(dt);
  // baron (a laugh far off in the distance, no text)
  if(G.baronT>0){G.baronT-=dt;if(G.baronT<=0&&!G.warp)Baron.show()}
  Pad.cheer=Math.max(.2,Pad.cheer-dt*.15);
  poseSurfer(dt,t);surfer.root.rotation.y=damp(surfer.root.rotation.y,0,6,dt);
  SFX.setMusic(sp<17?1:sp<27?2:3,clamp((sp-BASE_SPEED)/(MAX_SPEED-BASE_SPEED),0,1));
  UI.hudUpdate();
}
function stepDying(dt,t){
  G.dyingT+=dt;const sl=.45,d=dt*sl;
  G.speed=damp(G.speed,0,2.2,dt);G.flash=Math.max(0,G.flash-dt*1.2);G.dim=damp(G.dim,0,2,dt);
  ambientWorld(d,G.speed,t,.0);updateEnts(d,G.speed,t);updateCoins(d,G.speed,t);
  P.vy-=GRAV*.5*d;P.y+=P.vy*d;const sr=surfer.root;sr.position.y=P.y;sr.rotation.x+=dt*5;sr.rotation.z+=dt*7;sr.position.z-=dt*6;
  const k=clamp(1-(G.dyingT-.5)/.9,0,1);sr.scale.setScalar(Math.max(.01,k));
  if(G.dyingT>1.5)endRun();
}
function stepOver(dt,t){
  G.speed=damp(G.speed,0,2,dt);G.dim=damp(G.dim,0,2,dt);G.flash=Math.max(0,G.flash-dt);
  ambientWorld(dt,Math.max(G.speed,G.idleSpeed),t,0);
  surfer.root.visible=false;
}
function step(dt,t){
  switch(G.mode){case'home':stepHome(dt,t);break;case'countdown':stepCountdown(dt,t);break;case'run':stepRun(dt,t);break;case'dying':stepDying(dt,t);break;case'over':stepOver(dt,t);break}
}

/* ---------- loop ---------- */
function perf(dt){
  if(G.mode!=='run'||G.paused){perfAcc=0;perfN=0;return}
  perfAcc+=dt;perfN++;
  if(perfN>=100){const fps=perfN/perfAcc;perfAcc=0;perfN=0;
    if(Settings.fps)UI.fps(fps);
    if(Settings.quality==='auto'&&fps<46&&G.t>6){perfBad++;if(perfBad>=2){perfBad=0;if(qLevel==='high')setQuality('medium');else if(qLevel==='medium')setQuality('low')}}else perfBad=0}
}
function frame(ms){requestAnimationFrame(frame);frameBody(ms)}
/* one simulation + render step; tests can call this by hand (MoonSurf.frameBody) with a steady fake clock */
function frameBody(ms){
  let dt=(ms-lastFrame)/1000;lastFrame=ms;if(!(dt>0)||dt>.25)dt=.016;dt=Math.min(dt,.05)*(DBG.ts||1);
  if(!G.paused){time+=dt;step(dt,time)}
  updateCamera(G.paused?0:dt,time);
  Tube.update(G.paused?0:dt,time,G.scroll);
  updateGfx(G.paused?0:dt,time,G.scroll,G.speed);
  updateKeyLight(G.paused?0:dt,P.x);
  // dom fx
  UI.fx();
  if(DBG.norender){}else if(Post.on)Post.render(RM()?G.warpAmt*.4:G.warpAmt);else renderer.render(scene,camera);
  if(G.mode==='run'&&!DBG.norender)perf(dt);
}
