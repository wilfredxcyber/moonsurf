/* ===== UI: HUD, banners, menus, settings, hangar, leaderboard ===== */
const ICON={
  svg:p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>',
  hangar:'<path d="M2.5 15.5c5-1.5 13-1.5 19-7-4-1-9 .5-12 3.5"/><path d="M6 19h12"/>',
  board:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  how:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 1 1 3.6 2.4c-.7.4-1.1 1-1.1 1.8M12 17h.01"/>',
  credits:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5l-5.3 2.9 1.2-6L3.4 9.3l6-.7z"/>'
};
const $hud=$('hud'),$score=$('hudScore'),$coins=$('hudCoins'),$dist=$('hudDist'),$comboX=$('hudComboX'),$lives=$('hudLives'),$pu=$('hudPU'),$speed=$('hudSpeed').firstElementChild;
const cache={};
const setTxt=(el,key,v)=>{if(cache[key]!==v){cache[key]=v;el.textContent=v}};
const UI={
  cur:'home',ret:'home',
  init(){
    $('homeRow').innerHTML=[['hangar','Hangar'],['board','Leaderboard'],['settings','Settings'],['how','How to play'],['credits','Credits']].map(a=>`<button class="btn ghost" data-act="open:${a[0]}">${ICON.svg(ICON[a[0]])}${a[1]}</button>`).join('');
    document.addEventListener('click',e=>{
      const b=e.target.closest('[data-act]');if(!b)return;SFX.init();UI.act(b.dataset.act,b)});
    $('btnPause').addEventListener('click',()=>{SFX.init();UI.togglePause()});
    $('howBody').innerHTML=UI.howHtml();$('creditsBody').innerHTML=UI.creditsHtml();
    UI.renderSettings();
    document.addEventListener('visibilitychange',()=>{if(document.hidden){if((G.mode==='run'||G.mode==='countdown')&&!G.paused)UI.togglePause();SFX.suspend()}else SFX.resume()});
    window.addEventListener('blur',()=>{if((G.mode==='run'||G.mode==='countdown')&&!G.paused)UI.togglePause()});
    $('fps').classList.toggle('hidden',!Settings.fps);
  },
  act(a,el){
    if(a==='play'){SFX.click();startRun(true)}
    else if(a.startsWith('open:')){SFX.click();UI.open(a.slice(5),UI.cur==='pause'?'pause':'home')}
    else if(a==='back'){SFX.back();UI.show(UI.ret)}
    else if(a==='resume')UI.togglePause();
    else if(a==='restart'){SFX.click();G.paused=false;SFX.duck(false);startRun(false)}
    else if(a==='home'){SFX.click();G.paused=false;SFX.duck(false);goHome()}
    else if(a==='pauseSettings'){SFX.click();UI.open('settings','pause')}
  },
  show(id){
    for(const s of document.querySelectorAll('.screen'))s.classList.toggle('show',s.id===id);
    UI.cur=id;
  },
  hideAll(){for(const s of document.querySelectorAll('.screen'))s.classList.remove('show');UI.cur=''},
  open(id,ret){UI.ret=ret||'home';
    if(id==='hangar')UI.renderHangar();if(id==='board')UI.renderBoard();if(id==='settings')UI.renderSettings();
    UI.show(id)},
  enterHome(){$hud.classList.remove('show');UI.show('home');$('homeBest').textContent=fmt(G.best);$('homeVault').textContent=fmt(G.vault);cache.score=-1},
  enterRun(){UI.hideAll();$hud.classList.add('show');UI.buildLives();cache.score=-1;cache.pu='';cache.cx=null;$('toasts').innerHTML=''},
  hudHide(){$hud.classList.remove('show')},
  keyScreen(k,e){
    if(UI.cur==='home'&&(k==='Enter')){startRun(true);return true}
    if(UI.cur==='over'&&(k==='Enter'||k===' ')){startRun(false);return true}
    if(['hangar','board','settings','how','credits'].includes(UI.cur)&&(k==='Escape')){UI.show(UI.ret);return true}
    if(UI.cur==='pause'&&(k==='Escape'||k==='p'||k==='P')){UI.togglePause();return true}
    return false;
  },
  togglePause(){
    if(G.mode!=='run'&&G.mode!=='countdown')return;
    if(!G.paused){G.paused=true;SFX.duck(true);UI.show('pause');Inp.on=false}
    else{G.paused=false;SFX.duck(false);UI.hideAll();if(G.mode==='run')G.invuln=Math.max(G.invuln,.9);lastFrame=performance.now()}
  },
  /* ----- HUD ----- */
  buildLives(){$lives.innerHTML='';for(let i=0;i<G.maxLives;i++){const d=document.createElement('div');d.className='life';$lives.appendChild(d)}cache.lives=-1},
  hudUpdate(){
    const sc=Math.floor(G.score);
    if(cache.score!==sc){cache.score=sc;$score.textContent=fmt(sc)}
    setTxt($coins,'coins',String(G.coins));setTxt($dist,'dist',fmt(G.distance)+' m');
    setTxt($comboX,'cx',G.combo>=2?'×'+G.combo:'');   // the combo multiplier rides next to the coin count (no popup)
    if(cache.lives!==G.lives){cache.lives=G.lives;[...$lives.children].forEach((d,i)=>d.classList.toggle('off',i>=G.lives))}
    // power-up icons (no labels)
    const key=(G.shield?'s':'')+(G.magnet>0?'m':'')+(G.passport>0?'p':'')+(G.boost>0?'b':'');
    if(cache.pu!==key){cache.pu=key;let h='';
      if(G.shield)h+='<div class="pu"><b style="background:#7b3fe4">✓</b></div>';
      if(G.magnet>0)h+='<div class="pu"><b style="background:#ff3a6e">U</b><s><i id="puM"></i></s></div>';
      if(G.passport>0)h+='<div class="pu"><b style="background:#ffc531;color:#3a2200">★</b><s><i id="puP"></i></s></div>';
      if(G.boost>0)h+='<div class="pu"><b style="background:#fff;color:#5a2bc0">»</b></div>';
      $pu.innerHTML=h;cache.pm=cache.pp=null}
    if(G.magnet>0){cache.pm=cache.pm||$('puM');if(cache.pm)cache.pm.style.width=G.magnet/9*100+'%'}
    if(G.passport>0){cache.pp=cache.pp||$('puP');if(cache.pp)cache.pp.style.width=G.passport/6*100+'%'}
    $speed.style.width=clamp((G.speed-BASE_SPEED)/(MAX_SPEED-BASE_SPEED),0,1)*100+'%';
  },
  comboPop(){$comboX.classList.add('pop');setTimeout(()=>$comboX.classList.remove('pop'),160)},
  setZoneName(){},
  /* menu-only hint (e.g. a locked Hangar item). During a run, a countdown or a crash there are NO toasts at all. */
  toast(text,cls){
    if(G.mode==='run'||G.mode==='countdown'||G.mode==='dying'||G.mode==='warp')return;
    const box=$('toasts');while(box.children.length>1)box.removeChild(box.firstChild);
    const d=document.createElement('div');d.className='toast '+(cls||'');d.textContent=text;box.appendChild(d);setTimeout(()=>d.remove(),2200);
  },
  /* zone banner: a short graphic animation, no commentary line */
  banner(t1){const b=$('banner');b.querySelector('.t1').textContent=t1;b.classList.remove('go');void b.offsetWidth;b.classList.add('go')},
  countdownShow(txt){const c=$('countdown');c.textContent=txt;c.classList.remove('go');void c.offsetWidth;c.classList.add('go')},
  fps(v){const f=$('fps');f.textContent=Math.round(v)+' fps · '+qLevel},
  fx(){
    const rm=RM();
    const f=G.flash*(rm?.3:.85),d=G.dim*.88,w=G.white*(rm?.35:1);
    if(Math.abs((cache.fxF||0)-f)>.01){cache.fxF=f;$('fxFlash').style.opacity=f}
    if(Math.abs((cache.fxD||0)-d)>.01){cache.fxD=d;$('fxDim').style.opacity=d}
    if(Math.abs((cache.fxW||0)-w)>.01){cache.fxW=w;$('fxWhite').style.opacity=w}
    scene.fog.near=Settings.fog?lerp(28,10,G.dim):150;scene.fog.far=Settings.fog?lerp(150,58,G.dim):330;
  },
  /* ----- screens ----- */
  showOver(){
    const sc=Math.floor(G.score);
    $('overScore').textContent=fmt(sc);$('overCoins').textContent=fmt(G.coins);$('overDist').textContent=fmt(G.distance)+' m';$('overBest').textContent=fmt(G.best);
    $('newBest').classList.toggle('hidden',!G.newBest);$('overTitle').textContent=G.newBest?'New best!':'Run over';
    $('overVault').innerHTML='Moon Vault <b>+'+fmt(G.coins)+'</b> coins · total <b>'+fmt(G.vault)+'</b>'+(Settings.hard?' · <b>Hard mode</b>':'');
    UI.show('over');
  },
  renderBoard(){
    const lb=Store.get('lb',[]);let h='';
    for(let i=0;i<5;i++){const r=lb[i];
      h+=r?`<div class="lb"><div class="rk">${i+1}</div><div class="sc">${fmt(r.s)}</div><div class="meta">${fmt(r.d)} m · ${fmt(r.c)} coins<br>${new Date(r.t).toLocaleDateString()}${r.h?' · hard':''}</div></div>`
          :`<div class="lb" style="opacity:.45"><div class="rk">${i+1}</div><div class="sc">—</div><div class="meta">no run yet</div></div>`}
    $('boardBody').innerHTML=h+'<div class="center" style="font-size:12px;opacity:.6;margin-top:6px">Local top 5 on this device.</div>';
  },
  renderHangar(){
    const sw=(arr,cur,kind)=>arr.map(o=>{const lock=G.best<o.req;const col=kind==='b'?o.glow:(o.c?o.c[0]:'#ff7bd0');
      const bg=kind==='b'?`radial-gradient(circle at 35% 30%,#fff,${o.deck} 45%,${o.glow})`:(o.c?`radial-gradient(circle at 35% 30%,#fff,${o.c[1]} 30%,${o.c[0]})`:'conic-gradient(#ff5fb7,#ffc531,#9dff4a,#2ee6ff,#9d5cff,#ff5fb7)');
      return `<button class="sw-item ${cur===o.id?'on':''} ${lock?'lock':''}" data-pick="${kind}:${o.id}"><i style="color:${col};background:${bg}"></i>${o.name}<em>${lock?'Best '+fmt(o.req):(cur===o.id?'Equipped':'Unlocked')}</em></button>`}).join('');
    $('hangarBody').innerHTML=`<div class="h3" style="margin-top:0">Board</div><div class="grid">${sw(BOARDS,Settings.board,'b')}</div><div class="h3">Trail</div><div class="grid">${sw(TRAILS,Settings.trail,'t')}</div>`;
    for(const b of $('hangarBody').querySelectorAll('[data-pick]'))b.onclick=()=>{
      const [k,id]=b.dataset.pick.split(':'),list=k==='b'?BOARDS:TRAILS,o=list.find(x=>x.id===id);
      if(G.best<o.req){UI.toast('Reach a best score of '+fmt(o.req)+' to unlock','bad');SFX.back();return}
      if(k==='b')Settings.board=id;else Settings.trail=id;saveSettings();applyHangar();SFX.click();UI.renderHangar();
    };
  },
  renderSettings(){
    const defs=[
      ['sound','Sound effects','toggle'],['music','Music','toggle'],['volume','Master volume','range',0,1,.05],
      ['quality','Graphics quality','seg',[['auto','Auto'],['high','High'],['medium','Med'],['low','Low']]],
      ['shake','Screen shake','toggle'],['fog','Fog','toggle'],['swipe','Swipe sensitivity','range',0,1,.05],
      ['reduced','Reduced motion','toggle','Calmer camera, fewer flashes'],['hard','Hard mode','toggle','One hit ends the run (a shield still saves you)'],['fps','Show FPS','toggle']
    ];
    let h='';
    for(const d of defs){const k=d[0],v=Settings[k];
      h+=`<div class="set"><label>${d[1]}${d[3]&&d[2]==='toggle'?'<small>'+d[3]+'</small>':''}</label>`;
      if(d[2]==='toggle')h+=`<button class="sw ${v?'on':''}" data-set="${k}" aria-label="${d[1]}"></button>`;
      else if(d[2]==='range')h+=`<input type="range" min="${d[3]}" max="${d[4]}" step="${d[5]}" value="${v}" data-range="${k}">`;
      else h+=`<div class="seg">${d[3].map(o=>`<button class="${v===o[0]?'on':''}" data-seg="${k}:${o[0]}">${o[1]}</button>`).join('')}</div>`;
      h+='</div>'}
    $('settingsBody').innerHTML=h;
    for(const b of $('settingsBody').querySelectorAll('[data-set]'))b.onclick=()=>{const k=b.dataset.set;Settings[k]=!Settings[k];b.classList.toggle('on',Settings[k]);UI.applySetting(k);SFX.click()};
    for(const r of $('settingsBody').querySelectorAll('[data-range]'))r.oninput=()=>{const k=r.dataset.range;Settings[k]=parseFloat(r.value);UI.applySetting(k)};
    for(const b of $('settingsBody').querySelectorAll('[data-seg]'))b.onclick=()=>{const [k,v]=b.dataset.seg.split(':');Settings[k]=v;UI.renderSettings();UI.applySetting(k);SFX.click()};
  },
  applySetting(k){
    saveSettings();
    if(k==='sound'||k==='music'||k==='volume'){SFX.init();SFX.apply();if(k==='volume')SFX.coin(4,0)}
    if(k==='quality')applyQualitySetting();
    if(k==='fps')$('fps').classList.toggle('hidden',!Settings.fps);
  },
  howHtml(){
    const L=(c,t,d)=>`<div class="legend"><div class="dot" style="color:${c};background:${c}22;border:1.5px solid ${c}88">${t}</div><div>${d}</div></div>`;
    return `<div class="h3" style="margin-top:0">Controls</div>
<p style="margin:4px 0">Swipe <b>left / right</b> to change lanes, <b>up</b> to jump, <b>down</b> to slide.<br>Keyboard: <span class="kbd">←</span><span class="kbd">→</span> or <span class="kbd">A</span><span class="kbd">D</span>, jump <span class="kbd">Space</span>/<span class="kbd">W</span>, slide <span class="kbd">S</span>, pause <span class="kbd">P</span>.</p>
<div class="h3">Baron Dip’s traps</div>
${L('#ff9a5a','▲','<b>Low asteroids</b>: jump over them.')}
${L('#ff3a6e','═','<b>Laser gates</b>: slide under the beams.')}
${L('#ff4d6d','▮','<b>Sell walls</b>: switch lanes.')}
${L('#b04aff','◉','<b>Rug Pull black holes</b>: stay out of their lane.')}
${L('#c27bff','⟳','<b>Tunnel only</b>: spinning light bars (slide under) and pulse barriers (jump).')}
${L('#9a8ab8','☁','<b>FUD clouds</b>: they dim your view for a moment.')}
${L('#ff2a50','!','<b>Bearlings</b> drop traps. A flashing ring on the lane warns you first.')}
<p style="margin:4px 0;opacity:.8">Every obstacle glows on its lane and flashes on the horizon before it arrives. There is always a safe route.</p>
<div class="h3">Power-ups</div>
${L('#b57bff','✓','<b>Verified Shield</b> absorbs one hit.')}
${L('#ff5d8a','U','<b>Wallet Magnet</b> pulls coins to you.')}
${L('#ffffff','»','<b>On-Ramp Boost</b>: drive up the glowing ramp for a speed burst.')}
${L('#ffd250','★','<b>Passport</b> makes you invincible for a while.')}
<div class="h3">Coins and score</div>
<p style="margin:4px 0">Chain Moon Coins without missing for a combo up to <b>x5</b>. Orange <b>BTC</b>, blue-violet <b>ETH</b> and teal <b>SOL</b> coins are worth more.</p>
<p style="margin:4px 0">Score = distance + coins × combo. Every <b>1,000</b> points you reach a new orbit. At <b>3,000</b> the run flies through a glowing space tunnel. At <b>10,000</b> you warp through a black hole into a new galaxy. Three hits end a run.</p>`;
  },
  creditsHtml(){
    return `<p><b>MoonSurf: Ride the Moon</b> is a fan-made game created for MoonPay’s prompt competition. It is <b>not an official MoonPay product</b> and is not affiliated with or endorsed by MoonPay.</p>
<p>Baron Dip, the Bearlings and the Moonlings are original characters made for this game. The world, effects and music are generated in code with Three.js and the WebAudio API. No image or audio files are loaded.</p>
<p style="font-size:12.5px;opacity:.85">The MoonPay name and logo mark belong to MoonPay. They appear here only because this is a fan game made for MoonPay’s prompt competition; the mark was prepared from a logo image supplied for this project.</p>
<p><b>3D models.</b> The Moon Surfer is built from two community models, restyled for this game (skeleton and skinning added, recolored, board simplified):</p>
<p style="font-size:12.5px;opacity:.9">This work is based on “Human” (<a href="https://sketchfab.com/3d-models/human-03a70758739544b3aa705c13af3872b1" target="_blank" rel="noopener noreferrer">sketchfab.com/3d-models/human-03a70758739544b3aa705c13af3872b1</a>) by aaron.kalvin (<a href="https://sketchfab.com/aaron.kalvin" target="_blank" rel="noopener noreferrer">sketchfab.com/aaron.kalvin</a>) licensed under CC-BY-4.0 (<a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">creativecommons.org/licenses/by/4.0</a>).</p>
<p style="font-size:12.5px;opacity:.9">This work is based on “Simple Surf Board” (<a href="https://sketchfab.com/3d-models/simple-surf-board-96cfd8998bdc44a2817e73e287d0133e" target="_blank" rel="noopener noreferrer">sketchfab.com/3d-models/simple-surf-board-96cfd8998bdc44a2817e73e287d0133e</a>) by Fernando (<a href="https://sketchfab.com/AlcGames" target="_blank" rel="noopener noreferrer">sketchfab.com/AlcGames</a>) licensed under CC-BY-4.0 (<a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">creativecommons.org/licenses/by/4.0</a>).</p>
<p style="opacity:.8">Nothing in this game is financial advice. Even Bitcoin dipped. Surf again.</p>
<p style="opacity:.6;font-size:12.5px">Coin wording like On-Ramp, Verified, Passport and Moon Vault is playful theming only.</p>`;
  }
};
