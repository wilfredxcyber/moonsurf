/* Dev-only test harness: advances the game by hand (MoonSurf.frameBody) so it runs even when the tab is hidden. See README (Testing). Not part of the game build. */
(function(){
const M=window.MoonSurf;
// kill the game's own rAF loop: only my controlled steps may advance the simulation
window.__rafReal=window.__rafReal||window.requestAnimationFrame;window.requestAnimationFrame=function(){return 0};
window.__errs=window.__errs||[];window.addEventListener('error',e=>window.__errs.push(String(e.message)));
window.__manual=true;let fake=performance.now()+1000;
window.__step=(n)=>{for(let i=0;i<n;i++){fake+=1000/60;M.frameBody(fake);if(window.__botStep)window.__botStep()}};
window.__key=k=>window.dispatchEvent(new KeyboardEvent('keydown',{key:k}));
window.__fresh=(norender)=>{M.goHome();__step(20);M.startRun(true);M.DBG.norender=!!norender;let n=0;while(M.G.mode!=='run'&&n++<900)__step(1);};
window.__bot=async()=>{const src=await fetch('/tools/test/playtest-bot.js?'+Date.now()).then(x=>x.text());(0,eval)(src)};
window.__toTube=async(settle)=>{__fresh(true);await __bot();M.G.coinScore=2980;let n=0;while(!(M.G.tube&&M.Tube.amt>.97)&&n++<60*40&&M.G.mode==='run')__step(1);__step(settle||300);M.DBG.norender=false;__step(2);return {score:Math.floor(M.G.score),phase:M.G.tube&&M.G.tube.phase,amt:+M.Tube.amt.toFixed(2),fov:+M.camera.fov.toFixed(1),hits:M.G.hits}};
return 'harness ready';
})()
