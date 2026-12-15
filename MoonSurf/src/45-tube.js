/* ===== Space tunnel stage: an endless cylinder of glowing purple rings ================================
   - 36 ring segments are RECYCLED: each ring's z is (index*spacing + world scroll) wrapped around the loop,
     so the tunnel never ends and has no seams. A ring is born far away (faded in by distance) and
     dies just behind the camera (faded out), so nothing ever pops.
   - Each ring is an open arc with a random roll, so there are gaps in the walls and stars show through.
   - Wall light dashes and a glowing floor (carrying the three lanes) rush past for speed.
   Driven by Tube.target (0/1) from the game; Tube.amt is the smoothed 0..1 amount. */
const Tube=(()=>{
  const R=5.5,CY=1.9,N=36,SP=7,L=N*SP,ZNEAR=9,DN=150;
  const T={amt:0,target:0};
  const grp=new THREE.Group();grp.visible=false;scene.add(grp);
  const purple=new THREE.Color(0x9a5cff),lilac=new THREE.Color(0xe6d4ff),cyan=new THREE.Color(0x8fe0ff),col=new THREE.Color();
  const arc=Math.PI*1.62;
  const mkInst=(geo,op,n)=>{const m=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),n);m.frustumCulled=false;m.renderOrder=-6;grp.add(m);return m};
  const rings=mkInst(new THREE.TorusGeometry(R,.17,6,72,arc),1,N);
  const halos=mkInst(new THREE.TorusGeometry(R,.62,6,72,arc),.2,N);
  const roll=[];for(let i=0;i<N;i++)roll.push(rnd(TAU));
  const dashes=mkInst(new THREE.BoxGeometry(.14,.14,1),.95,DN);
  const dd=[];for(let i=0;i<DN;i++){let a;do{a=rnd(TAU)}while(Math.sin(a)<-.35);dd.push({a,z0:rnd(L),len:rnd(2.5,9),r:R*rnd(.965,1),k:Math.random()<.35?1:0,ph:rnd(TAU)})}
  // floor: the three lanes continue along it. Opaque-ish dark glass with soft grid lines, fades out toward the far end
  const floor=new THREE.Mesh((()=>{const g=new THREE.PlaneGeometry(10.2,260,1,1);g.rotateX(-Math.PI/2);return g})(),new THREE.ShaderMaterial({transparent:true,depthWrite:true,fog:false,
    uniforms:{uScroll:{value:0},uA:{value:0}},
    vertexShader:'varying vec3 vW;void main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}',
    fragmentShader:`uniform float uScroll,uA;varying vec3 vW;
void main(){float d=-vW.z;
  float lx=1.-smoothstep(0.,.04,abs(fract(vW.x/2.2+.5)-.5));
  float lz=1.-smoothstep(0.,.035,abs(fract((vW.z-uScroll)/9.)-.5));
  float near=1.-smoothstep(30.,200.,d);
  vec3 c=vec3(.03,.012,.085)+vec3(.42,.22,.95)*(lx*.5+lz*.4)*near;
  float a=.93*(1.-smoothstep(110.,235.,d))*uA;gl_FragColor=vec4(c,a);}`}));
  floor.position.set(0,-.12,-105);floor.renderOrder=-7;floor.frustumCulled=false;grp.add(floor);
  // soft light at the far end of the tunnel
  const endGlow=glowSprite(0x9a5cff,80,.55);endGlow.position.set(0,CY,-228);endGlow.renderOrder=-9;grp.add(endGlow);
  const endGlow2=glowSprite(0xffffff,22,.35);endGlow2.position.set(0,CY,-228);endGlow2.renderOrder=-8;grp.add(endGlow2);
  const wrapZ=(k,scroll)=>ZNEAR-L+(((k+scroll)%L)+L)%L;
  T.update=function(dt,t,scroll){
    T.amt=damp(T.amt,T.target,T.target>T.amt?2.2:3.4,dt);if(Math.abs(T.amt-T.target)<.003)T.amt=T.target;
    const a=T.amt;grp.visible=a>.003;if(!grp.visible)return;
    for(let i=0;i<N;i++){
      const z=wrapZ(i*SP,scroll);
      _e.set(0,0,roll[i]+t*(i%2?.12:-.12));_q.setFromEuler(_e);_v3.set(0,CY,z);_s3.set(1,1,1);_m4.compose(_v3,_q,_s3);
      rings.setMatrixAt(i,_m4);halos.setMatrixAt(i,_m4);
      const f=smooth(ZNEAR-L,ZNEAR-L+75,z)*(1-smooth(1,8.5,z))*a;       // fade in far away, fade out behind the camera
      const w=Math.pow(.5+.5*Math.sin(z*.07-t*3),3);                       // a slow pulse travels down the tunnel
      col.copy(purple).lerp(lilac,w*.55).multiplyScalar(f*(.95+.7*w));
      rings.setColorAt(i,col);halos.setColorAt(i,col);
    }
    rings.instanceMatrix.needsUpdate=halos.instanceMatrix.needsUpdate=true;rings.instanceColor.needsUpdate=halos.instanceColor.needsUpdate=true;
    const n=Math.floor(DN*Q.tube);
    for(let i=0;i<DN;i++){
      if(i>=n){_m4.makeScale(0,0,0);dashes.setMatrixAt(i,_m4);continue}
      const d=dd[i],z=wrapZ(d.z0,scroll);
      _q.identity();_v3.set(Math.cos(d.a)*d.r,CY+Math.sin(d.a)*d.r,z);_s3.set(1,1,d.len);_m4.compose(_v3,_q,_s3);dashes.setMatrixAt(i,_m4);
      const f=smooth(ZNEAR-L,ZNEAR-L+75,z)*(1-smooth(1,8.5,z))*a*(.55+.45*Math.sin(t*2.2+d.ph));
      col.copy(d.k?cyan:lilac).multiplyScalar(f);dashes.setColorAt(i,col);
    }
    dashes.instanceMatrix.needsUpdate=true;dashes.instanceColor.needsUpdate=true;
    floor.material.uniforms.uA.value=a;floor.material.uniforms.uScroll.value=scroll;
    endGlow.material.opacity=.55*a;endGlow2.material.opacity=.35*a*(.85+.15*Math.sin(t*3));
  };
  T.reset=function(){T.amt=T.target=0;grp.visible=false};
  return T;
})();
