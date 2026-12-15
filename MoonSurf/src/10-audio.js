/* ===== WebAudio: soft, minimal synth (sine + triangle only, no files) =====
   Calm 90 BPM pad with a very light arpeggio, soft pops, quiet whooshes, muted thuds.
   No sawtooth, square or noise sources anywhere. Master volume defaults to 40%. */
const SFX=(()=>{
  let ctx=null,master,sfxBus,musicBus,musicLP,comp,echo,timer=null,duckV=1;
  const S={ready:false};
  const midi=m=>440*Math.pow(2,(m-69)/12);
  const ok=()=>ctx&&S.ready&&Settings.sound;
  function out(g,o){const bus=o&&o.bus||sfxBus;if(o&&o.pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=o.pan;g.connect(p);p.connect(bus)}else g.connect(bus)}
  /* one soft voice: sine (default) or triangle, short attack, smooth exponential fade */
  function tone(o){
    const t=o.t||ctx.currentTime,osc=ctx.createOscillator(),g=ctx.createGain();
    osc.type=o.type==='triangle'?'triangle':'sine';osc.frequency.setValueAtTime(o.f,t);
    if(o.f2)osc.frequency.exponentialRampToValueAtTime(Math.max(1,o.f2),t+(o.glide||o.d));
    if(o.det)osc.detune.value=o.det;
    const a=Math.max(o.a||.012,.008),d=Math.max(o.d||.2,a+.03),v=o.v||.08;
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+d);
    if(o.lp){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(o.lp,t);if(o.lp2)f.frequency.exponentialRampToValueAtTime(o.lp2,t+d);osc.connect(f);f.connect(g)}else osc.connect(g);
    out(g,o);osc.start(t);osc.stop(t+d+.05);return osc;
  }
  /* ---------- music: one calm looping pad + a very light arpeggio, ~90 BPM ---------- */
  const M={bpm:90,step:0,bar:0,next:0,level:0,root:57,on:false};
  const PROG=[[0,[0,3,7,10]],[-4,[0,4,7,11]],[3,[0,4,7,11]],[-2,[0,4,7,9]]];   // Am7 · Fmaj7 · Cmaj7 · G6
  const ARP=[0,1,2,3,2,1,2,1];
  function pad(t,root,chord,dur){
    for(let i=0;i<3;i++)for(const det of[-4,4]){
      const osc=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();
      osc.type=i===0?'triangle':'sine';osc.frequency.value=midi(root+chord[i]);osc.detune.value=det;
      f.type='lowpass';f.frequency.value=1100;
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.017,t+dur*.34);g.gain.linearRampToValueAtTime(.0001,t+dur*1.06);
      osc.connect(f);f.connect(g);g.connect(musicBus);osc.start(t);osc.stop(t+dur*1.1);
    }
    tone({t,f:midi(root-12),type:'sine',a:.5,d:dur*.95,v:.03,bus:musicBus});
  }
  function pluck(t,m,v,d){tone({t,f:midi(m),type:'triangle',a:.012,d:d||.6,v,lp:2400,lp2:900,bus:musicBus});tone({t,f:midi(m)*2,type:'sine',a:.012,d:(d||.6)*.5,v:v*.28,bus:musicBus})}
  function schedStep(st,t){
    const ch=PROG[M.bar%4],r=M.root+ch[0],tri=ch[1],s16=60/M.bpm/4;
    if(st===0)pad(t,r,tri,s16*16);
    // arpeggio on eighth notes: sparse on the menu, a touch fuller while running
    const every=M.level>=1?2:4;
    if(st%every===0){
      const i=(st/every)|0,tones=[tri[0],tri[1],tri[2],tri[3],tri[0]+12,tri[1]+12];
      const n=ARP[(i+(M.bar%2)*2)%8]%tones.length;
      pluck(t,r+12+tones[n],M.level>=1?.026:.022,M.level>=1?.55:.8);
    }
  }
  function tick(){
    if(!ctx||!M.on)return;
    const s16=60/M.bpm/4;
    if(M.next<ctx.currentTime-.2)M.next=ctx.currentTime+.05;
    while(M.next<ctx.currentTime+.14){
      schedStep(M.step,M.next);
      M.next+=s16;M.step++;
      if(M.step>=16){M.step=0;M.bar++}
    }
  }
  S.init=function(){
    if(ctx){if(ctx.state==='suspended')ctx.resume();return}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    try{ctx=new AC({latencyHint:'interactive'})}catch(e){try{ctx=new AC()}catch(e2){return}}
    comp=ctx.createDynamicsCompressor();comp.threshold.value=-18;comp.knee.value=30;comp.ratio.value=3;comp.attack.value=.01;comp.release.value=.25;
    master=ctx.createGain();sfxBus=ctx.createGain();musicBus=ctx.createGain();musicLP=ctx.createBiquadFilter();musicLP.type='lowpass';musicLP.frequency.value=9000;
    sfxBus.connect(master);musicBus.connect(musicLP);musicLP.connect(master);master.connect(comp);comp.connect(ctx.destination);
    // soft dotted echo for the arpeggio
    try{echo=ctx.createDelay(1);echo.delayTime.value=60/M.bpm*.75;const fb=ctx.createGain();fb.gain.value=.32;const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1800;const wet=ctx.createGain();wet.gain.value=.5;
      musicLP.connect(echo);echo.connect(lp);lp.connect(fb);fb.connect(echo);lp.connect(wet);wet.connect(master)}catch(e){}
    S.ready=true;S.apply();M.on=true;M.next=ctx.currentTime+.1;
    timer=setInterval(tick,28);
  };
  S.apply=function(){
    if(!ctx)return;const t=ctx.currentTime;
    master.gain.setTargetAtTime(Settings.volume,t,.06);
    sfxBus.gain.setTargetAtTime(Settings.sound?1:0,t,.04);
    musicBus.gain.setTargetAtTime(Settings.music?.55*duckV:0,t,.2);
  };
  S.suspend=function(){if(ctx&&ctx.state==='running')ctx.suspend()};
  S.resume=function(){if(ctx&&ctx.state==='suspended')ctx.resume()};
  S.duck=function(on){duckV=on?.4:1;S.apply();if(ctx)musicLP.frequency.setTargetAtTime(on?800:9000,ctx.currentTime,.15)};
  S.setMusic=function(level,speedNorm,root){          // tempo stays calm and constant
    if(level!==null&&level!==undefined)M.level=level;
    if(root!==undefined)M.root=root;
  };
  /* ---------- sfx: all short, quiet, sine/triangle ---------- */
  const PENTA=[0,2,4,7,9];
  S.coin=function(chain,tier){if(!ok())return;       // soft pop, pitch rises a little with the combo
    const i=Math.min(chain,14),n=76+PENTA[i%5]+12*Math.floor(i/5)*.5+(tier===3?-3:0);
    tone({f:midi(n)*1.02,f2:midi(n),glide:.05,type:'sine',d:.16,v:.075,a:.006});tone({f:midi(n)*2,type:'triangle',d:.09,v:.02,a:.006});
    if(tier>=1)tone({f:midi(n+7),type:'sine',d:.22,v:.03,t:ctx.currentTime+.045})};
  S.whoosh=function(dir){if(!ok())return;            // quiet lane-change whoosh
    tone({f:dir>0?320:520,f2:dir>0?640:300,type:'triangle',d:.17,v:.028,a:.05,lp:1500,pan:dir*.4});tone({f:dir>0?210:340,f2:dir>0?420:200,type:'sine',d:.17,v:.02,a:.05,pan:dir*.4})};
  S.jump=function(){if(!ok())return;tone({f:300,f2:520,d:.2,v:.04,type:'triangle',a:.02,lp:1800})};
  S.land=function(){if(!ok())return;tone({f:100,f2:62,d:.14,v:.07,a:.01})};
  S.slide=function(){if(!ok())return;tone({f:460,f2:260,d:.3,v:.026,type:'triangle',a:.05,lp:1400})};
  S.hit=function(){if(!ok())return;                  // muted thud
    tone({f:118,f2:46,d:.34,v:.2,a:.008,glide:.24});tone({f:70,f2:42,d:.3,v:.1,type:'triangle',a:.01,lp:300})};
  S.shieldBreak=function(){if(!ok())return;tone({f:760,f2:300,d:.3,v:.05,a:.01});tone({f:380,f2:150,d:.34,v:.04,type:'triangle',a:.01,lp:1200})};
  S.power=function(kind){if(!ok())return;const t=ctx.currentTime;const base={shield:72,magnet:67,passport:76,boost:62}[kind]||70;
    [0,4,7].forEach((s,i)=>tone({t:t+i*.07,f:midi(base+s),type:i===1?'triangle':'sine',d:.3,v:.05}))};
  S.boost=function(){if(!ok())return;tone({f:160,f2:520,d:.55,v:.05,a:.12,type:'sine'});tone({f:320,f2:900,d:.5,v:.02,a:.12,type:'triangle',lp:2000})};
  S.beep=function(go){if(!ok())return;tone({f:go?660:440,d:go?.5:.2,v:go?.09:.07,type:'sine',a:.02});if(go){tone({f:990,d:.5,v:.04,type:'triangle',a:.02});this.boost()}};
  S.warn=function(){if(!ok())return;tone({f:620,f2:540,d:.16,v:.04,type:'sine',a:.02})};   // single soft blip
  S.land2=function(){if(!ok())return;tone({f:90,f2:52,d:.22,v:.1,a:.01})};
  S.click=function(){if(!ok())return;tone({f:620,f2:760,d:.07,type:'triangle',v:.05,a:.008})};
  S.back=function(){if(!ok())return;tone({f:500,f2:380,d:.08,type:'triangle',v:.045,a:.008})};
  S.cheer=function(n){if(!ok())return;const t=ctx.currentTime;   // a few gentle chimes instead of a crowd
    [0,7,12,16].forEach((s,i)=>tone({t:t+i*.09,f:midi(76+s),type:'sine',d:.5,v:.03}))};
  S.orbit=function(){if(!ok())return;const t=ctx.currentTime;[0,4,7,12].forEach((s,i)=>tone({t:t+i*.09,f:midi(64+s),type:i%2?'triangle':'sine',d:.8,v:.045}));
    tone({t,f:midi(40),f2:midi(52),d:.9,v:.03,a:.2})};
  S.laugh=function(){if(!ok())return;const t=ctx.currentTime;      // Baron Dip: a low, quiet, friendly wobble
    tone({t,f:98,f2:82,d:.5,v:.03,type:'triangle',a:.08,lp:500});tone({t:t+.28,f:92,f2:74,d:.6,v:.025,type:'triangle',a:.08,lp:500})};
  S.rumble=function(dur){if(!ok())return;const t=ctx.currentTime;dur=dur||4;
    tone({t,f:48,f2:84,d:dur,v:.07,a:1.2,type:'sine'});
    tone({t:t+dur*.35,f:220,f2:900,d:dur*.65,type:'triangle',v:.025,a:dur*.45,glide:dur*.65,lp:1800})};
  S.warpFlash=function(){if(!ok())return;tone({f:84,f2:40,d:1.2,v:.12,a:.02});tone({f:330,f2:980,d:1,v:.03,a:.1,type:'triangle',lp:2200});setTimeout(()=>S.cheer(5),1300)};
  S.tube=function(){if(!ok())return;tone({f:180,f2:540,d:.9,v:.05,a:.2});tone({f:360,f2:1080,d:.9,v:.02,a:.25,type:'triangle',lp:2200})};
  S.flash=function(){if(!ok())return;const t=ctx.currentTime;[0,5,9,14].forEach((s,i)=>tone({t:t+i*.05,f:midi(72+s),type:'sine',d:.7,v:.04}))};
  S.over=function(){if(!ok())return;const t=ctx.currentTime;[0,-3,-7,-12].forEach((s,i)=>tone({t:t+i*.17,f:midi(67+s),type:'triangle',d:.55,v:.06}))};
  S.tick=function(){if(!ok())return;tone({f:1200,d:.04,type:'sine',v:.018,a:.006})};
  return S;
})();
