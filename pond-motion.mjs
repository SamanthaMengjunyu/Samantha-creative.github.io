import { bladeTargets, createSpray } from './pond-spray.mjs';
import * as THREE from 'three';

// One row per plant. The crown, stem and tiny reproductive parts have
// different local axes, but share the same world-space pivot and impulse.
const bend = `
  int rowId=int(pondPlant);
  vec4 hub=texelFetch(pondPose,ivec2(0,rowId),0);
  vec4 travel=texelFetch(pondPose,ivec2(1,rowId),0);
  vec4 lean=texelFetch(pondPose,ivec2(2,rowId),0);
  mat4 plantMatrix=modelMatrix;
  #ifdef USE_INSTANCING
    plantMatrix*=instanceMatrix;
  #endif
  vec3 rel=(plantMatrix*vec4(position,1.)).xyz-hub.xyz;
  mat3 axes=mat3(plantMatrix);
  vec3 scale2=max(vec3(.000001),vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2])));
  float stem=smoothstep(-.29,hub.y-.04,rel.y+hub.y);
  vec3 spin=vec3(-lean.y,0.,lean.x)*smoothstep(-.10,-.025,rel.y);
  vec3 arc=cross(spin,rel);
  vec3 shift=stem*travel.xyz+arc+.5*cross(spin,arc);
  vec3 worldN=axes*(objectNormal/scale2);
  worldN+=cross(spin,worldN);
  #ifdef POND_BLADE
    // A drop depresses one side of the blade. Flex vanishes at the petiole.
    vec2 dr=lotusCoord-lean.zw;
    float press=max(0.,1.-dot(dr,dr)*2.8);
    shift.y-=travel.w*press*press*smoothstep(.0,.3,length(lotusCoord));
    worldN.xz-=worldN.y*travel.w*press*dr*52.;
    vSplash=vec3(dr,hub.w);
  #endif
  objectNormal=normalize(transpose(axes)*worldN);
  vec3 pondOffset=(transpose(axes)*shift)/scale2;
`;

function animate(material,texture,blade) {
  const base=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'/pond-'+blade;
  material.onBeforeCompile=function(shader,renderer){
    base.call(this,shader,renderer);
    shader.uniforms.pondPose={value:texture};
    shader.vertexShader='uniform highp sampler2D pondPose; attribute float pondPlant;\n'+
      shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+bend)
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=pondOffset;');
    if(blade){
      shader.vertexShader='#define POND_BLADE\nvarying vec3 vSplash;\n'+shader.vertexShader;
      shader.fragmentShader='varying vec3 vSplash;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        if(vSplash.z<.25){
          float d=length(vSplash.xy);
          float wet=(1.-smoothstep(.01,.25,vSplash.z))*(1.-smoothstep(.025,.12+pxLeaf,d));
          roughnessFactor=mix(roughnessFactor,.22,wet);
          diffuseColor.rgb+=vec3(.21,.25,.22)*wet;
        }
      `);
    }
  };
}

export function createPondMotion(reduced) {
  const plants=[];
  let pose,data,spray,clock=0,slot=0,nextDrop=0;
  function plant(x,y,z,kind){
    const id=plants.length;
    plants.push({x,y,z,kind,seed:id*2.39996,age:1,force:0,dx:0,dz:0});
    return id;
  }

  function attach(root){
    const meshes=[], ids=new Map(), arrays=new Map(), prepared=new Set();
    const group=n=>n.name.split('·')[1]+(n.name.match(/东|西|\d+$/)?.[0]??'');
    root.traverse(n=>{
      if(!n.isMesh || !n.name.startsWith('莲'))return;
      meshes.push(n);
      const batch=n.userData.planting;
      if(batch){
        const {sites,kind}=batch;
        if(!arrays.has(sites)){
          const h=kind==='float'?.009:kind==='flower'?.578:.438;
          arrays.set(sites,sites.map(([x,z,,rise=1])=>plant(x,-.163+h*rise,z,kind)));
        }
      } else if(/leaf_hub|flower_junction/.test(n.name)){
        const {x,y,z}=n.getWorldPosition(new THREE.Vector3());
        ids.set(group(n),plant(x,y,z,n.name.includes('浮叶')?'float':n.name.includes('叶')?'leaf':'flower'));
      }
    });
    if(reduced||!plants.length)return;
    data=new Float32Array(12*plants.length);
    pose=new THREE.DataTexture(data,3,plants.length,THREE.RGBAFormat,THREE.FloatType);
    for(const n of meshes){
      if(n.geometry.hasAttribute('pondPlant'))n.geometry=n.geometry.clone();
      const g=n.geometry;
      if(n.isInstancedMesh){
        const rows=arrays.get(n.userData.planting.sites);
        g.setAttribute('pondPlant',new THREE.InstancedBufferAttribute(new Float32Array(rows),1));
        n.boundingSphere.radius+=.26;
      }else{
        const row=ids.get(group(n));
        if(row==null)throw Error('Missing lotus pivot '+n.name);
        g.setAttribute('pondPlant',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(row),1));
        g.computeBoundingSphere();
        g.boundingSphere.radius+=.26;
      }
      if(g.hasAttribute('lotusCoord')){
        const rows=g.attributes.pondPlant;
        for(let j=0;j<(n.isInstancedMesh?n.count:1);j++){
          const p=plants[rows.getX(j)];
          p.targets=bladeTargets(n,j,p);
        }
      }
      if(!prepared.has(n.material)){
        animate(n.material,pose,g.hasAttribute('lotusCoord'));
        prepared.add(n.material);
      }
    }
    spray=createSpray(root);
    update(0,{water:0,speedNow:0,motion:{x:1,y:0}});
  }

  function update(elapsed,{water,speedNow,motion},rings,light=1){
    const dt=Math.min(.12,elapsed), gust=Math.min(1.2,speedNow/6.5);
    const rain=water*water;
    clock+=dt;
    if(rings){
      for(const h of rings)h.z+=dt;
      nextDrop-=dt*rain;
      if(rain>.001 && nextDrop<=0){
        // Open channel between the two lotus beds.
        const x=-.48+(Math.random()-.5)*1.48,z=1.37+Math.random()*3.53;
        const power=.47+.61*Math.random();
        if(!reduced)rings[slot++%rings.length].set(x,z,0,power);
        if(power>.73)spray?.emit(x,-.163,z,clock,power);
        nextDrop=.049+.17*Math.random();
      }
    }
    for(let i=0;i<plants.length;i++){
      const p=plants[i], {x,y,z,kind,seed}=p;
      const pad=kind==='float', bloom=kind==='flower';
      p.age+=dt;
      if(rain && p.age>.20 && Math.random()<dt*rain*(bloom?1.3:2.35)){
        p.age=0;
        p.force=.42+.65*Math.random();
        const a=Math.random()*Math.PI*2;
        p.dx=.59*Math.cos(a);
        p.dz=.59*Math.sin(a);
        if(p.targets){
          const {offset:r,u,v}=p.targets[Math.floor(Math.random()*p.targets.length)];
          p.dx=u;p.dz=v;
          if(p.force>.76){
            const j=i*12;
            spray.emit(x+r.x+data[j+4]+data[j+8]*r.y,
              y+r.y+data[j+5]-data[j+8]*r.x-data[j+9]*r.z,
              z+r.z+data[j+6]+data[j+9]*r.y,clock,p.force);
          }
        }
      }
      if(reduced)continue;
      const age=p.age;
      const kick=age<.85?p.force*Math.exp(-age*(pad?10:6.6))*Math.sin(age*(bloom?16:24)):0;
      const wave=clock*2.55-.93*(motion.x*x+motion.y*z);
      const roll=Math.sin(wave)+.48*Math.sin(1.74*wave+seed);
      const flutter=Math.sin(5.7*clock+seed)+.45*Math.sin(9.4*clock+seed*3);
      const along=gust*(.085+.047*roll+.016*flutter);
      const across=gust*(.034*Math.sin(wave*.74+seed)+.019*flutter);
      const reach=pad?.13:Math.max(.32,(y+.24)*1.25);
      const sx=along*motion.x-across*motion.y, sz=along*motion.y+across*motion.x;
      const tilt=pad?.15:bloom?.96:1.32, nod=pad?.033:bloom?.075:.185;
      const j=i*12;
      data[j]=x; data[j+1]=y; data[j+2]=z; data[j+3]=age;
      data[j+4]=reach*sx;
      data[j+5]=pad?.003*gust*roll-.005*kick:
        -reach*(sx*sx+sz*sz)*.8+.009*gust*flutter-(bloom?.021:.032)*kick;
      data[j+6]=reach*sz;
      data[j+7]=kick*(pad?.007:.018);
      data[j+8]=tilt*(sx+.074*gust*flutter)+kick*p.dx*nod;
      data[j+9]=tilt*(sz+.079*gust*roll)+kick*p.dz*nod;
      data[j+10]=p.dx; data[j+11]=p.dz;
    }
    spray?.update(clock,light);
    if(pose)pose.needsUpdate=true;
  }
  return {attach,update};
}
