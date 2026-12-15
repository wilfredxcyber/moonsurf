/* Dev-only playtest bot: steers the surfer with keyboard events by reading MoonSurf.ents. See README (Testing). Not part of the game build. */
(function(){
const M=window.MoonSurf;
if(window.__botOn){window.__botOn=false;}
window.__botOn=true;
const st=window.__botStats={hits:0,deaths:0,snaps:[],acts:0,maxScore:0,frames:0};
let lastHits=0;
st.popups=[];st.kinds={};
if(!window.__mo){window.__mo=new MutationObserver(ms=>{
  const g=M.G;if(g.mode!=='run'&&g.mode!=='warp'&&g.mode!=='countdown'&&g.mode!=='dying')return;
  for(const m of ms)for(const n of m.addedNodes){
    if(n.nodeType!==1&&n.nodeType!==3)continue;
    const el=n.nodeType===1?n:n.parentElement;if(!el)continue;
    const txt=(n.textContent||'').trim();if(!txt)continue;
    const id=el.closest&&el.closest('#hudScore,#hudCoins,#hudDist,#hudComboX,#countdown,#banner,#hudPU')?1:0;
    if(!id)(window.__botStats.popups.push(el.id+'.'+el.className+':'+txt.slice(0,40)));
  }});
  window.__mo.observe(document.body,{childList:true,subtree:true,characterData:false});}
const key=k=>window.dispatchEvent(new KeyboardEvent('keydown',{key:k}));
const LANES=[-2.2,0,2.2];
function tick(){
  if(!window.__botOn)return;
  if(!window.__manual)requestAnimationFrame(tick);
  const g=M.G,P=M.P;
  st.frames++;st.maxScore=Math.max(st.maxScore,Math.floor(g.score));
  if(g.mode==='over'){ if(!st.over){st.over=true;st.deaths++;} return;}
  if(g.mode!=='run'||g.paused)return;
  const v=Math.max(g.speed,8);
  const block=[[],[],[]],jump=[[],[],[]],slide=[[],[],[]];
  for(const e of M.ents){
    if(e.kind==='F'||e.kind==='RAMP'||e.kind==='PU')continue;
    if(e.hit||e.obj.visible===false)continue;
    if(e.z<-v*2.2||e.z>2.5)continue;
    const t=-e.z/v;st.kinds[e.kind]=(st.kinds[e.kind]||0)+1;
    for(let i=0;i<3;i++){
      if(Math.abs(LANES[i]-e.x)<e.box.hw+.35){
        const k=e.kind;
        if(k==='W'||k==='H'||k==='C')block[i].push(t);
        else if(k==='A'||k==='M'||k==='T')jump[i].push(t);
        else if(k==='L'||k==='R')slide[i].push(t);
      }
    }
  }
  const lane=P.to;
  const blockedSoon=(i,T)=>block[i].some(t=>t<T&&t>-.4);
  if(blockedSoon(lane,1.25)){
    // choose best lane
    let best=-1,bs=1e9;
    for(let i=0;i<3;i++){ if(blockedSoon(i,1.8))continue; const s=Math.abs(i-lane)*10+(jump[i].length+slide[i].length)*2; if(s<bs){bs=s;best=i}}
    if(best<0){for(let i=0;i<3;i++){ if(blockedSoon(i,1.25))continue; const s=Math.abs(i-lane); if(s<bs){bs=s;best=i}}}
    if(best>=0&&best!==lane&&P.laneT>.5){ key(best>lane?'ArrowRight':'ArrowLeft'); st.acts++; }
  }
  const L=P.to;
  if(P.laneT>=1||true){
    for(const t of jump[L]) if(t>.2&&t<.34&&P.onGround){key('ArrowUp');st.acts++;break}
    for(const t of slide[L]) if(t>.14&&t<.3&&P.onGround){key('ArrowDown');st.acts++;break}
  }
  // snapshot on hit
  if(g.hits!==lastHits){
    lastHits=g.hits;st.hits=g.hits;
    st.snaps.push({score:Math.floor(g.score),speed:+g.speed.toFixed(1),lane:P.to,y:+P.y.toFixed(2),sliding:P.sliding,tube:g.tube?g.tube.phase:null,amt:+M.Tube.amt.toFixed(2),inv:+g.invuln.toFixed(2),px:+P.x.toFixed(2),hitEnts:M.ents.filter(e=>e.hit).map(e=>e.kind+'@'+e.x.toFixed(1)+','+e.z.toFixed(2)+' box'+JSON.stringify(e.box)),near:M.ents.filter(e=>e.z>-20&&e.z<8).map(e=>e.kind+'@'+e.x.toFixed(1)+','+e.z.toFixed(1)+(e.hit?'H':'')+(e.solid?'S':''))});
  }
}
window.__botStep=tick;tick();
})();
