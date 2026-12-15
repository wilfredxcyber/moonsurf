/* ===== Boot ===== */
const nextTick=()=>new Promise(r=>setTimeout(r,16));
async function boot(){
  const bar=$('loadBar').firstElementChild,msg=$('loadMsg');
  const step=async(m,p,fn)=>{msg.textContent=m;bar.style.width=p+'%';await nextTick();if(fn)fn();await nextTick()};
  try{
    await step('Charging the Moon Vault…',12,()=>{makeEnv();resize()});
    await step('Painting the stars…',32,()=>{setQuality(Settings.quality==='auto'?(IS_MOBILE?'medium':'high'):Settings.quality)});
    await step('Building the launchpad…',54,()=>{Pad.build();applyHangar()});
    await step('Waking the Moonlings…',76,()=>{for(const m of Pad.moonlings)animMoonling(m,0,.5,0)});
    await step('Polishing the surfer’s visor…',92,()=>{UI.init();homePlanets();goHome()});
    bar.style.width='100%';await nextTick();
    $('loading').classList.add('done');
    lastFrame=performance.now();requestAnimationFrame(frame);
    setTimeout(()=>{const l=$('loading');if(l)l.style.display='none'},800);
  }catch(err){
    console.error(err);fatal('Something went wrong while starting MoonSurf. '+(err&&err.message?err.message:'')+' Try reloading the page.');
  }
}
window.MoonSurf={frameBody,Tube,startTube,spawnLogoPlanet,shatter,entHits,placeRow,placePower,addFud,pickupPower,rampLaunch,obstacleHit,spawnHero,homePlanets,DBG,G,P,Spawn,ents,coins,surfer,Settings,startRun,goHome,UI,SFX,setQuality,enterZone,startWarp,addCoin,Baron,Cheer,die,time:()=>time,scene,camera,renderer};
if(window.THREE)boot();
