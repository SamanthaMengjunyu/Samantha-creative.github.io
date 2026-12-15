import * as THREE from 'three';

// Eave footprints measured from the pavilion and east corridor meshes.
// Use the same shelter for falling particles and snow on exposed surfaces.
export const shelterGLSL = `
  float gardenExposure(vec3 p) {
    vec2 a=abs(p.xz-vec2(-.75,-1.80))-vec2(2.70,2.69);
    vec2 b=abs(p.xz-vec2(3.44,-1.80))-vec2(2.00,1.15);
    float pavilion=max(max(a.x,a.y),p.y-3.25);
    float gallery=max(max(b.x,b.y),p.y-2.71);
    return smoothstep(-.06,.11,min(pavilion,gallery));
  }
`;

const vertex=`
  attribute vec4 seed;
  uniform float clockTime, travel, level, shower, light;
  uniform vec2 anchor, offset, velocity;
  varying vec2 vUv;
  varying float opacity, radiance;
  ${shelterGLSL}
  void main(){
    vUv=position.xy;
    float phase=seed.w*6.283185;
    float speed=.78+.43*seed.w;
    float y=fract(seed.y-travel*speed/8.)*8.-.21;
    vec2 drift;
    #ifdef SNOW
      drift=offset*(.86+.14*speed) + vec2(.41*sin(clockTime*1.32+phase+y*.29),.27*cos(phase*3.+clockTime*1.08));
    #else
      drift=offset*speed;
    #endif
    // Anchor only the wrap seam to the eye. The flakes themselves stay
    // fixed in the garden when the visitor moves sideways or turns.
    vec2 xz=mod(seed.xz*22.+drift-anchor+11.,22.)-11.;
    vec3 p=vec3(xz.x+anchor.x,y,xz.y+anchor.y);
    vec4 eye=viewMatrix*vec4(p,1.);
    float depth=-eye.z;
    float fade=(1.-smoothstep(8.25,10.95,length(xz)))*smoothstep(.26,1.05,depth);
    fade*=gardenExposure(p)*smoothstep(-.19,-.11,y);
    // The bed and secondary mirror are never a second source of precipitation.
    if(cameraPosition.y<0. || projectionMatrix[2][3]==0. || fade<.001) {
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
    #ifdef SNOW
      float fluff=fract(seed.x*137.93);
      float radius=mix(.004,.016,fluff*fluff)*(.90+.33*level);
      float focus=1.-smoothstep(.5,2.4,depth);
      float size=max(radius,depth*.00162)*(1.+focus*.49);
      eye.xy+=position.xy*size;
      opacity=fade*(.49+.48*fluff)*(.85+.15*cos(phase+clockTime*2.1))*(1.-focus*.58);
      opacity*=smoothstep(.0,.13,level);
      radiance=(.34+light*1.01)*(.74+.45*seed.w);
    #else
      vec3 direction=mat3(viewMatrix)*vec3(velocity.x,-1.,velocity.y);
      float streak=(.032+.067*shower)*speed*(.82+.37*fract(seed.x*51.));
      vec2 slope=direction.xy*depth+eye.xy*direction.z;
      vec2 side=normalize(vec2(-slope.y,slope.x)+vec2(1.e-6));
      eye.xyz+=direction*streak*position.y;
      eye.xy+=side*position.x*max(.0018,.00122*depth);
      opacity=fade*(.14+.17*seed.w)*(.58+.42*level)*smoothstep(.0,.3,level);
      radiance=.18+.66*light;
    #endif
    gl_Position=projectionMatrix*eye;
  }
`;
const fragment=`
  varying vec2 vUv;
  varying float opacity, radiance;
  void main(){
    #ifdef SNOW
      vec2 q=vUv*vec2(1.,1.08);
      float r=dot(q,q);
      float alpha=1.-smoothstep(.04,1.,r);
      vec3 tint=vec3(.88,.93,1.);
    #else
      float alpha=(1.-smoothstep(.0,1.,abs(vUv.x)))*(1.-vUv.y*vUv.y);
      vec3 tint=vec3(.72,.84,1.);
    #endif
    gl_FragColor=vec4(tint*radiance,opacity*alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function field(scene,snow,small) {
  const count=small ? (snow?7900:7100) : (snow?15800:14600);
  const geo=new THREE.InstancedBufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  // Reserve storm capacity once. Ordinary rain keeps its original draw count.
  const capacity=snow?count:Math.ceil(count*1.32);
  const seeds=new Float32Array(capacity*4);
  let s=snow?2917:631;
  for(let i=0;i<seeds.length;i++)seeds[i]=(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
  geo.setAttribute('seed',new THREE.InstancedBufferAttribute(seeds,4));
  const uniforms={offset:{value:new THREE.Vector2()},velocity:{value:new THREE.Vector2()},anchor:{value:new THREE.Vector2()},clockTime:{value:0},travel:{value:0},
    level:{value:0},shower:{value:0},light:{value:0}};
  const mesh=new THREE.Mesh(geo,new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    defines:snow?{SNOW:1}:{},vertexShader:vertex,fragmentShader:fragment,
  }));
  mesh.name=snow?'庭院 · 飘雪':'庭院 · 雨丝';
  mesh.frustumCulled=false;
  mesh.renderOrder=1300;
  mesh.visible=false;
  scene.add(mesh);
  return (dt,clock,pos,level,shower,light,air,surge=0)=>{
    mesh.visible=level>.004;
    if(!mesh.visible)return;
    const density=snow ? level*level*.64+.36*level : .26*level+.74*shower+.32*surge;
    geo.instanceCount=Math.min(capacity,Math.ceil(count*density));
    uniforms.anchor.value.set(pos.x,-pos.north);
    uniforms.clockTime.value=clock;
    const fall=snow ? .50+.42*level : 4.1+4.65*shower+3.75*surge;
    uniforms.travel.value+=dt*fall;
    const drift=uniforms.velocity.value.copy(air).multiplyScalar((snow ? .46 : .57)/fall);
    uniforms.offset.value.addScaledVector(drift,dt*fall);
    uniforms.level.value=level;
    uniforms.shower.value=shower+.41*surge;
    uniforms.light.value=light;
  };
}

export function createWeather(scene,small,reduced,audio) {
  const rain=field(scene,false,small), snow=field(scene,true,small);
  let clock=0, next=0, strike=-30, thunder=Infinity, wasStorm=false, proximity=1;
  const state={snow:0,shower:0,squall:0,surge:0,water:0,flash:0,azimuth:0};
  const velocity=new THREE.Vector2(), motion=new THREE.Vector4(1,0,0,0);
  Object.assign(state,{motion,heading:0,speed:0,gust:0,turn:0,wind:0,phase:0});
  state.update=(elapsed,pos,weather,background,meanWind)=>{

    const dt=Math.min(elapsed,.12);
    clock+=dt;
    const storm=weather==='storm';
    if(storm && !wasStorm)next=clock+2.7;
    if(!storm){thunder=Infinity;strike=-30;}
    if(storm && clock>=next){
      strike=clock;
      proximity=.45+.55*Math.random();
      next=clock+8.7+Math.random()*6.4;
      thunder=clock+.46+2.65*(1-proximity);
      state.azimuth=Math.random()*Math.PI*2;
    }
    if(clock>=thunder){audio.thunder(proximity,state.azimuth);thunder=Infinity;}
    wasStorm=storm;
    // One soft sheet of light per strike, no rapid pulses or full-screen white.
    const age=clock-strike;
    state.flash=reduced||age>1.6 ? 0 : THREE.MathUtils.smoothstep(age,0,.12)*Math.exp(-3.65*Math.max(0,age-.12))*(.88+.30*proximity);
    // Integrate displacement, not time × current velocity. No teleport when
    // a gust turns or when a different weather preset is selected.
    const pulse=.58*Math.sin(clock*1.09)+.26*Math.sin(clock*2.51)+.16*Math.cos(clock*.57);
    const angle=state.heading+state.turn*(.77*Math.sin(clock*.52)+.23*Math.sin(clock*1.39));
    const speedNow=state.speed*(1+state.gust*pulse);
    state.surge=state.squall*(.79+.21*pulse);
    const x=Math.cos(angle),z=Math.sin(angle);
    velocity.set(x*speedNow,z*speedNow);
    state.speedNow=speedNow;
    motion.x=x; motion.y=z;
    if(!reduced){
      motion.z+=velocity.x*dt;motion.w+=velocity.y*dt;
      state.phase+=dt*(.49+.43*meanWind+.14*speedNow);
    }
    // Respect the wind margins of the plant bounds and mirror projection.
    state.wind=Math.min(1.24,meanWind*(.94+state.gust*pulse)+.026*speedNow);
    const light=background+.61*state.flash;
    const speed=reduced ? .35 : 1;
    rain(dt*speed,clock*speed,pos,state.water,state.shower,light,velocity,state.surge);
    snow(dt*speed,clock*speed,pos,state.snow,state.shower,light,velocity);
  };
  return state;
}
