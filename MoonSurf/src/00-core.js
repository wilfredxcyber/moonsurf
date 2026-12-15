'use strict';
/* MoonSurf: Ride the Moon — a fan-made game. Not an official MoonPay product. */
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const damp=(a,b,l,dt)=>a+(b-a)*(1-Math.exp(-l*dt));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const easeOut=t=>1-Math.pow(1-t,3);
const easeInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const rnd=(a,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const rndi=(a,b)=>Math.floor(a+Math.random()*(b-a+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const $=id=>document.getElementById(id);
const TAU=Math.PI*2;
const fmt=n=>Math.floor(n).toLocaleString('en-US');
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const IS_TOUCH=('ontouchstart' in window)||navigator.maxTouchPoints>0;
const IS_MOBILE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(IS_TOUCH&&Math.min(screen.width,screen.height)<900);
function fatal(msg){const m=$('loadMsg');if(m)m.textContent=msg;const b=$('loadBar');if(b)b.style.display='none';const l=$('loading');if(l){l.classList.remove('done')}}

/* ---------- storage (always guarded) ---------- */
const Store={
  get(k,d){try{const v=localStorage.getItem('moonsurf.'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem('moonsurf.'+k,JSON.stringify(v))}catch(e){}}
};
const DEFAULTS={v:2,sound:true,music:true,volume:.4,quality:'auto',shake:true,fog:true,swipe:.5,reduced:false,hard:false,fps:false,board:'chrome',trail:'violet'};
const _saved=Store.get('settings',{});
if(_saved.v!==2){_saved.volume=.4;_saved.v=2}   // v2: softer audio, master volume defaults to 40%
const Settings=Object.assign({},DEFAULTS,_saved);
try{if(Store.get('settings',null)===null&&window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)Settings.reduced=true}catch(e){}
const saveSettings=()=>Store.set('settings',Settings);
const RM=()=>Settings.reduced;

/* ---------- constants ---------- */
const LANES=[-2.2,0,2.2];
const SPAWN_Z=-168, DESPAWN_Z=16;
const BASE_SPEED=14, MAX_SPEED=42;
const TUBE_ZONE=3, TUBE_LEN=1300;   // space-tunnel stage: starts at x3,000 points, lasts 1,300 points (then the next planet zone)

/* ---------- zones & palettes ---------- */
// every zone: sky gradient (top/mid/low), fog, nebula colours, key-light colour, rail colour, hero planet kind
const ZONES=[
 {name:'Moon Launchpad',top:'#04010c',mid:'#14062f',low:'#35106e',fog:'#0f0524',n1:'#6a2cff',n2:'#e2c8ff',key:'#e8dcff',rail:'#a45bff',hero:'moon'},
 {name:'Orange Belt',   top:'#0b0208',mid:'#2b0c1b',low:'#8a3510',fog:'#1d0912',n1:'#ff7a1a',n2:'#ffd08a',key:'#ffd9b0',rail:'#ff9a3c',hero:'btc'},
 {name:'Blue Nebula',   top:'#020617',mid:'#0a1a4d',low:'#2a38b8',fog:'#070e30',n1:'#4f63ff',n2:'#a6c8ff',key:'#c4d6ff',rail:'#7f90ff',hero:'eth'},
 {name:'Teal Sunrise',  top:'#021110',mid:'#073a3f',low:'#23a58c',fog:'#062321',n1:'#14e6c2',n2:'#ffe0a8',key:'#d2fff3',rail:'#35f0d0',hero:'sol'},
 {name:'MoonPay Planet',top:'#06001a',mid:'#2a0a6e',low:'#8030ff',fog:'#170547',n1:'#9a4dff',n2:'#ffffff',key:'#f1e8ff',rail:'#c08cff',hero:'moonpay'},
 {name:'Ember Drift',   top:'#0c0105',mid:'#3a0a1c',low:'#b0204a',fog:'#20070f',n1:'#ff3d6e',n2:'#ffb07a',key:'#ffc9c9',rail:'#ff5d86',hero:'gas'},
 {name:'Ice Lagoon',    top:'#020a14',mid:'#0a3050',low:'#3fa8d8',fog:'#07202f',n1:'#35c8ff',n2:'#eaffff',key:'#dff6ff',rail:'#6adcff',hero:'ice'},
 {name:'Jade Gate',     top:'#020d06',mid:'#0a3a22',low:'#36b45e',fog:'#072215',n1:'#3dff8a',n2:'#f2ffb0',key:'#e0ffe0',rail:'#5bff9c',hero:'ringed'},
 {name:'Solar Crown',   top:'#0d0602',mid:'#402006',low:'#d89a1a',fog:'#251205',n1:'#ffc531',n2:'#fff3c4',key:'#fff0c8',rail:'#ffd250',hero:'sun'},
 {name:'Moon Vault',    top:'#05010f',mid:'#1c0a48',low:'#5a1fd0',fog:'#0f0430',n1:'#8b3dff',n2:'#ffd36a',key:'#f3e8ff',rail:'#b57bff',hero:'vault'}
];
const GALAXIES=['Milky Moon','Andromeda Prime','Triangulum Glow','Sombrero Dream','Whirlpool Vault','Cartwheel Crown','Pinwheel Haze','Cigar Nebula'];
const GAL_HUE=[0,.14,-.17,.31,-.31,.08,-.08,.22];
const PAL_KEYS=['top','mid','low','fog','n1','n2','key','rail'];
function zonePalette(zoneIdx,galaxy,runHue){
  const z=ZONES[((zoneIdx%ZONES.length)+ZONES.length)%ZONES.length];
  const sh=GAL_HUE[galaxy%GAL_HUE.length]+runHue;
  const p={name:z.name,hero:z.hero};
  for(const k of PAL_KEYS){const c=new THREE.Color(z[k]);if(sh)c.offsetHSL(sh,0,0);p[k]=c}
  return p;
}
function shiftCss(hex,dh,ds,dl){const c=new THREE.Color(hex);c.offsetHSL(dh||0,ds||0,dl||0);return '#'+c.getHexString()}

/* ---------- hangar catalogue ---------- */
const BOARDS=[
 {id:'chrome',name:'Chrome Moon',deck:'#dfe3ee',glow:'#9d5cff',req:0},
 {id:'aurora',name:'Aurora',deck:'#c8fff4',glow:'#2ee6c8',req:0},
 {id:'sunset',name:'Sunset',deck:'#ffd9c2',glow:'#ff7a45',req:1500},
 {id:'rose',name:'Rose Quartz',deck:'#ffd6ee',glow:'#ff5fb7',req:3000},
 {id:'gold',name:'Gold Standard',deck:'#ffe9a3',glow:'#ffc531',req:6000},
 {id:'obsidian',name:'Dip Proof',deck:'#3b3354',glow:'#e8e0ff',req:10000}
];
const TRAILS=[
 {id:'violet',name:'Violet',c:['#9d5cff','#e6d4ff'],req:0},
 {id:'cyan',name:'Ion',c:['#2ee6ff','#d6fbff'],req:0},
 {id:'pink',name:'Bubblegum',c:['#ff5fb7','#ffd1ec'],req:2000},
 {id:'gold',name:'Gold Rush',c:['#ffc531','#fff2c4'],req:4500},
 {id:'lime',name:'Lime Pulse',c:['#9dff4a','#eaffd0'],req:7000},
 {id:'rainbow',name:'Prism',c:null,req:12000}
];
