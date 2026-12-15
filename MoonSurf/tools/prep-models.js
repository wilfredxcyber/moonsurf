/* Packs the two CC-BY glTF models into compact base64 blobs for the single-file game.
   usage: node tools/prep-models.js <humanDir> <boardDir> src/05-models.js  (needs the two Sketchfab glTF downloads; see README) */
const fs=require('fs'),path=require('path');
const [,, humanDir, boardDir, outFile]=process.argv;

function load(dir){
  const g=JSON.parse(fs.readFileSync(path.join(dir,'scene.gltf'),'utf8'));
  const bin=fs.readFileSync(path.join(dir,'scene.bin'));
  return {g,bin};
}
function readAcc(m,i){
  const a=m.g.accessors[i],bv=m.g.bufferViews[a.bufferView];
  const base=(bv.byteOffset||0)+(a.byteOffset||0);
  const nc={SCALAR:1,VEC2:2,VEC3:3}[a.type];
  const out=a.componentType===5125?new Uint32Array(a.count*nc):new Float32Array(a.count*nc);
  const stride=bv.byteStride||nc*4;
  for(let k=0;k<a.count;k++)for(let c=0;c<nc;c++){
    const o=base+k*stride+c*4;
    out[k*nc+c]=a.componentType===5125?m.bin.readUInt32LE(o):m.bin.readFloatLE(o);
  }
  return out;
}
const b64=u8=>Buffer.from(u8.buffer,u8.byteOffset,u8.byteLength).toString('base64');

/* vertex-clustering simplifier. verts: {P:Float32Array,N:Float32Array}, tris: [{idx:[a,b,c],grp}] */
function cluster(P,N,tris,cell){
  const key=new Map(),cid=new Int32Array(P.length/3);
  const sum=[],cnt=[];
  for(let i=0;i<P.length/3;i++){
    const k=Math.floor(P[i*3]/cell)+','+Math.floor(P[i*3+1]/cell)+','+Math.floor(P[i*3+2]/cell);
    let c=key.get(k);if(c===undefined){c=sum.length;key.set(k,c);sum.push([0,0,0,0,0,0]);cnt.push(0)}
    cid[i]=c;const s=sum[c];s[0]+=P[i*3];s[1]+=P[i*3+1];s[2]+=P[i*3+2];s[3]+=N[i*3];s[4]+=N[i*3+1];s[5]+=N[i*3+2];cnt[c]++;
  }
  const outP=[],outN=[];
  for(let c=0;c<sum.length;c++){
    const s=sum[c],n=cnt[c];outP.push(s[0]/n,s[1]/n,s[2]/n);
    let nx=s[3],ny=s[4],nz=s[5];const l=Math.hypot(nx,ny,nz)||1;outN.push(nx/l,ny/l,nz/l);
  }
  const seen=new Set(),outT=[];
  for(const t of tris){
    const a=cid[t.idx[0]],b=cid[t.idx[1]],c=cid[t.idx[2]];
    if(a===b||b===c||a===c)continue;
    const kk=[a,b,c].slice().sort((x,y)=>x-y).join('_')+'g'+t.grp;
    if(seen.has(kk))continue;seen.add(kk);outT.push({idx:[a,b,c],grp:t.grp});
  }
  return {P:outP,N:outN,T:outT};
}
/* drop unreferenced vertices */
function compact(r){
  const map=new Int32Array(r.P.length/3).fill(-1);let n=0;const P=[],N=[];
  for(const t of r.T)for(const i of t.idx)if(map[i]<0){map[i]=n++;P.push(r.P[i*3],r.P[i*3+1],r.P[i*3+2]);N.push(r.N[i*3],r.N[i*3+1],r.N[i*3+2])}
  return {P,N,T:r.T.map(t=>({idx:t.idx.map(i=>map[i]),grp:t.grp}))};
}
function pack(P,N,T,extra){
  const n=P.length/3;let mx=0;for(const v of P)mx=Math.max(mx,Math.abs(v));
  const sc=mx/32767;
  const pi=new Int16Array(n*3);for(let i=0;i<n*3;i++)pi[i]=Math.round(P[i]/sc);
  const ni=new Int8Array(n*3);for(let i=0;i<n*3;i++)ni[i]=Math.round(N[i]*127);
  const sorted=T.slice().sort((a,b)=>a.grp-b.grp);
  const ix=new Uint16Array(sorted.length*3);sorted.forEach((t,k)=>{ix[k*3]=t.idx[0];ix[k*3+1]=t.idx[1];ix[k*3+2]=t.idx[2]});
  const groups=[];sorted.forEach((t,k)=>{const g=groups[groups.length-1];if(g&&g.m===t.grp)g.c+=3;else groups.push({s:k*3,c:3,m:t.grp})});
  return Object.assign({n,sc,p:b64(new Uint8Array(pi.buffer)),nr:b64(new Uint8Array(ni.buffer)),ix:b64(new Uint8Array(ix.buffer)),groups},extra||{});
}

/* ---------- HUMAN ----------  raw: x lateral, y depth (front = -y), z up.  game frame: (-x, z, y), front = -Z, up = +Y */
const H=load(path.resolve(humanDir));
let hp=readAcc(H,0),hn=readAcc(H,1),hi=readAcc(H,2);
const HP=new Float32Array(hp.length),HN=new Float32Array(hn.length);
for(let i=0;i<hp.length/3;i++){
  HP[i*3]=-hp[i*3];HP[i*3+1]=hp[i*3+2];HP[i*3+2]=hp[i*3+1];
  HN[i*3]=-hn[i*3];HN[i*3+1]=hn[i*3+2];HN[i*3+2]=hn[i*3+1];
}
const hT=[];for(let i=0;i<hi.length;i+=3)hT.push({idx:[hi[i],hi[i+1],hi[i+2]],grp:0});
const human=pack(Array.from(HP),Array.from(HN),hT);
console.log('human verts',human.n,'tris',hT.length);

/* ---------- BOARD ---------- raw: +y up (deck), +z nose, tail near z=-0.69.  game: nose toward -Z => (-x, y, -z) */
const B=load(path.resolve(boardDir));
// mesh index -> group: 0 back,1 design,2 side,3 hole,4 support, 5..10 fins
const bodyP=[],bodyN=[],bodyT=[],finP=[],finN=[],finT=[];
const meshInfo=B.g.meshes.map(m=>m.primitives[0]);
meshInfo.forEach((pr,mi)=>{
  const P=readAcc(B,pr.attributes.POSITION),N=readAcc(B,pr.attributes.NORMAL),I=readAcc(B,pr.indices);
  const isFin=mi>=5,tp=isFin?finP:bodyP,tn=isFin?finN:bodyN,tt=isFin?finT:bodyT;
  const base=tp.length/3;
  for(let i=0;i<P.length/3;i++){tp.push(-P[i*3],P[i*3+1],-P[i*3+2]);tn.push(-N[i*3],N[i*3+1],-N[i*3+2])}
  for(let i=0;i<I.length;i+=3)tt.push({idx:[base+I[i],base+I[i+1],base+I[i+2]],grp:isFin?5:mi});
});
const CB=parseFloat(process.env.CB||'0.05'),CF=parseFloat(process.env.CF||'0.014');
let body=compact(cluster(bodyP,bodyN,bodyT,CB));
let fins=compact(cluster(finP,finN,finT,CF));
console.log('board body verts',body.P.length/3,'tris',body.T.length,'| fins verts',fins.P.length/3,'tris',fins.T.length);
// merge
const off=body.P.length/3;
const P=body.P.concat(fins.P),N=body.N.concat(fins.N);
const T=body.T.concat(fins.T.map(t=>({idx:t.idx.map(i=>i+off),grp:t.grp})));
// bbox + centre in z
let mn=[9,9,9],mxx=[-9,-9,-9];for(let i=0;i<P.length;i+=3)for(let c=0;c<3;c++){mn[c]=Math.min(mn[c],P[i+c]);mxx[c]=Math.max(mxx[c],P[i+c])}
const zc=(mn[2]+mxx[2])/2;for(let i=0;i<P.length;i+=3)P[i+2]-=zc;
const board=pack(P,N,T,{bb:[mn[0],mn[1],mn[2]-zc,mxx[0],mxx[1],mxx[2]-zc]});
console.log('board bbox',board.bb.map(v=>+v.toFixed(3)).join(' '),'groups',JSON.stringify(board.groups));

const js='/* Packed 3D models (CC-BY-4.0). "Human" by aaron.kalvin, "Simple Surf Board" by Fernando (AlcGames) via Sketchfab.\n   Reoriented to the game frame (+Y up, forward = -Z) and quantised; board simplified by vertex clustering. */\nconst MODEL_DATA='+JSON.stringify({human,board})+';\n';
fs.writeFileSync(outFile,js);
console.log('wrote',outFile,(js.length/1024).toFixed(0)+' KB');
