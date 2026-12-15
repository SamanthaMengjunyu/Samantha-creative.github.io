import { MeshoptDecoder } from './vendor/meshoptimizer/meshopt_decoder.mjs';
import { lilyturf } from './gate-plants.mjs?court=1';
import * as THREE from 'three';
import { surfaceVariants, pathLitter } from './gate-finish.mjs';

// The side screens only need a subset of the original triangles. Each
// record has four little-endian uint32 values and a padded Meshopt stream.
// Keep the GLBs and their material, wind and texture attributes untouched.
const simplified = new Map();
let loading;
export function loadGateIndices() {
  loading ??= fetch('./assets/finish/gate/copies.bin').then(async response => {
    if (!response.ok) throw Error(response.status);
    const data=await response.arrayBuffer();
    await MeshoptDecoder.ready;
    for(let offset=0;offset<data.byteLength;) {
      const [vertices, original, count, size]=new Uint32Array(data,offset,4);
      offset+=16;
      if (!size || !count || count>original || original>1000000 || count%3) throw Error('Invalid gate mesh');
      const indices=new Uint16Array(count);
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),count,2,new Uint8Array(data,offset,size));
      if (indices.some(i=>i>=vertices)) throw Error('Invalid gate index');
      simplified.set(vertices+'/'+original,new THREE.BufferAttribute(indices,1));
      offset+=Math.ceil(size/4)*4;
    }
  }).catch(error=>{
    simplified.clear();
    console.warn('Using full detail for gate plants and rocks', error);
  });
  return loading;
}

function copyGeometry(g) {
  const index=simplified.get(g.attributes.position.count+'/'+g.index.count);
  if (!index) return g;
  const copy=new THREE.BufferGeometry();
  for(const [name,attribute] of Object.entries(g.attributes)) copy.setAttribute(name,attribute);
  copy.setIndex(index);
  return copy;
}

// Blender plan coordinates in metres. Place all copies before the garden
// batches identical meshes and assigns wind, shadow and visibility settings.
function place(x, north, height, angle, width, depth=width, rise=width) {
  return new THREE.Matrix4().makeRotationY(angle)
    .scale(new THREE.Vector3(width,rise,depth)).setPosition(x,height,-north);
}
const shift = (x,y,z) => new THREE.Matrix4().makeTranslation(x,y,z);

function scatter(root, source, transforms, geometry=copyGeometry(source.geometry)) {
  if (!transforms.length) return;
  const copies=new THREE.InstancedMesh(geometry,source.material,transforms.length);
  copies.name='月门 · '+source.name;
  transforms.forEach((transform,i)=>copies.setMatrixAt(i,transform));
  copies.computeBoundingSphere();
  copies.boundingSphere.radius+=.16;
  root.add(copies);
}

function groundCover(root, beds, grass, random) {
  // Use the short strip east of the path as the parent patch. Filter whole
  // blades and hummocks by their connected components, never cut triangles.
  for (const mesh of beds) {
    const g=mesh.geometry.clone(), index=g.index.array, p=g.attributes.position;
    const parent=Int32Array.from({length:p.count},(_,i)=>i);
    function find(i) {
      while (parent[i]!==i) { parent[i]=parent[parent[i]]; i=parent[i]; }
      return i;
    }
    for(let i=0;i<index.length;i+=3) {
      const a=find(index[i]);
      parent[find(index[i+1])]=a;
      parent[find(index[i+2])]=a;
    }
    const keep=[];
    for(let i=0;i<index.length;i+=3) {
      const v=find(index[i]), x=p.getX(v), north=-p.getZ(v);
      if(x>-3.18 && x<-1.48 && north<8.58) keep.push(index[i],index[i+1],index[i+2]);
    }
    g.setIndex(keep);
    g.translate(2.2,0,6.63);
    scatter(root,mesh,strips.map(t=>place(...t)),g);
    scatter(root,mesh,bankBeds.map(t=>place(...t)),g);
    scatter(root,mesh,courtBeds.map(t=>place(...t)),g);
  }
  if (!grass) return;
  const clumps=[];
  for(const [x,north,,a,w,d,v] of strips) {
    for(let j=0;j<8;j++) {
      const q=(random()-.5)*d*3.21;
      const px=x-q*Math.sin(a)+(random()-.5)*.43*w, pn=north+q*Math.cos(a);
      const dist=pn-4.66;
      const mid=-3.52+.22*dist*THREE.MathUtils.smoothstep(dist,0,2.6);
      if ((px+7.29)**2+(pn-6.36)**2<.64 || (px+.61)**2+(pn-5.95)**2<.25) continue;
      if (pn<4.73 || (pn<8.65 && Math.abs(px-mid)<1.03)) continue;
      clumps.push(place(px,pn,.056*v-.038,random()*6.28,.47+.55*random(),.53+.47*random(),.55*v+.21*random()));
    }
  }
  scatter(root,grass,clumps);
}

// The two south beds share their meshes with the longer side beds. Pull
// only the pond-facing ends under the rockwork, including split UV vertices.
function dressEdges(meshes,finish) {
  for (const n of meshes) {
    const east=n.name.includes('池东篱影');
    const west=n.name.includes('西岸听竹');
    const shrub=n.name.includes('东廊海棠窗') && /茶褐细枝|玉簪花与花萼|乔灌木叶肉/.test(n.name);
    if (n.name.includes('叠石') && ((n.name.startsWith('一') && n.position.z>5.8) ||
        (n.name.startsWith('四') && n.position.z>0))) finish(n,'rock');
    const soil=(east || west) && n.name.includes('湿泥');
    if (!soil && !shrub) continue;
    const g=n.geometry, p=g.attributes.position;
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i), z=p.getZ(i);
      if (shrub) {
        // Keep the two northern shrubs, including their flowers, clear
        // of the low tiled wall even when the breeze bends their tips.
        if (x<5.58 && z<-4) p.setZ(i,z-.52);
      } else if (z>6 && (east ? x<2.6 : x>-2.9)) {
        const t=east ? (z-6.05)/1.68 : (z-6.035)/.87;
        p.setX(i,east ? 3.03+.98*t : -3.26-.72*t);
        if (p.getY(i)>-.1) p.setY(i,-.075-.117*t);
      }
    }
    p.needsUpdate=true;
    if (soil) {
      g.computeVertexNormals();
      finish(n,'earth');
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
}

function dressBorders(root, meshes, finish) {
  dressEdges(meshes,finish);
  const bank=meshes.filter(n=>n.name.includes('月门曲径'));
  const rocks=meshes.filter(n=>n.name.startsWith('三') && n.name.includes('叠石'));
  const bamboo=meshes.filter(n=>n.name.startsWith('三') && n.name.includes('孝顺竹'));
  const flower=place(-2.54,10.69,-.045,2.72,1.13,1.13,1.03).multiply(shift(1.42,.11,9.59));
  const blooms=new Map();
  for (const n of meshes) {
    if (n.userData.specimen==='西岸紫薇 · 原点.001') {
      n.applyMatrix4(flower);
      if(n.material.name==='Bank/crape') {
        const m=n.material;
        if(!blooms.has(m)) {
          const pink=m.clone();
          pink.onBeforeCompile=m.onBeforeCompile;
          pink.customProgramCacheKey=m.customProgramCacheKey;
          pink.color.multiply(new THREE.Color(2.16,1.14,1.21));
          blooms.set(m,pink);
        }
        n.material=blooms.get(m);
      }
    }
    if(n.userData.specimen==='玉簪1 · 原点') scatter(root,n,hostas.map(t=>place(...t)));
  }
  for (const n of bank) {
    // The tree crown and shrub row share one mesh. Taper only the low row.
    if (/茶褐|玉簪|乔灌/.test(n.name)) {
      const p=n.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i), y=p.getY(i), north=-p.getZ(i);
        const amount=THREE.MathUtils.smoothstep(north,9.1,10.65)*
          THREE.MathUtils.smoothstep(x,-5.25,-3.35)*(1-THREE.MathUtils.smoothstep(y,1.8,2.22));
        p.setY(i,y*(1-amount*(.48+.14*Math.sin(x*4.5))));
      }
      p.needsUpdate=true;
      n.geometry.computeBoundingSphere();
    }
    if(n.name.includes('灰瓦')) n.position.y+=.46;
    if(n.name.includes('蚀雨')) {
      n.scale.y=2.19/1.73;
      n.material=n.material.clone();
      n.material.color.multiplyScalar(1.42);
    }
    if(n.name.includes('短苔')) finish(n,'turf');
    if(n.name.includes('湿泥')) finish(n,'earth');
    if(n.name.includes('灰岩') && n.geometry.boundingBox.min.z < -9 &&
      n.geometry.boundingBox.max.z > -8.7) {
      const p=n.geometry.attributes.position;
      // Meet the last row at -22.5 mm, then rise gradually through the turn.
      for (let i=0;i<p.count;i++) {
        const t=THREE.MathUtils.smoothstep(-p.getZ(i),8.54,9.87);
        p.setY(i,p.getY(i)-.0545*(1-t));
      }
      p.needsUpdate=true;
      n.geometry.computeVertexNormals();
      n.geometry.computeBoundingSphere();
      finish(n,'paving');
    }
  }
  for(const n of bamboo) {
    if(Math.abs(n.position.x+1.64)<.2 && Math.abs(n.position.z+6.03)<.2) {
      n.position.add(new THREE.Vector3(.34,0,-.43));
    }
    if(Math.abs(n.position.x+.34)<.2 && Math.abs(n.position.z+7.89)<.2) {
      const local=shift(.34,0,7.89).multiply(n.matrixWorld);
      scatter(root,n,thickets.map(t=>place(...t).multiply(local)));
    }
  }
  for (const rock of rocks) finish(rock,'rock');
  const main=rocks.find(n=>n.name.endsWith('叠石_0'));
  if(main) main.position.add(new THREE.Vector3(-.31,0,-.17));
  for (const [id,sites] of [...screens,...bankStones]) {
    const stone=rocks.find(n=>n.name.endsWith('叠石_'+id));
    if (!stone) continue;
    const local=stone.matrixWorld.clone().setPosition(0,0,0);
    scatter(root,stone,sites.map(t=>place(...t).multiply(local)));
  }
  return bank.filter(n=>/短苔|苔草/.test(n.name));
}

export function dressGate(key,root) {
  if (!['core','borders','background'].includes(key)) return;
  const finish=surfaceVariants();
  const meshes=[];
  root.traverse(n=>{if(n.isMesh)meshes.push(n)});
  let seed=907;
  const random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  if(key==='core') {
    const path=meshes.filter(n=>n.name.includes('门外石径'));
    for(const n of path) finish(n,'paving');
    for(const n of meshes) {
      if(n.name.includes('月洞门外院地') || n.name.includes('围墙外缓坡')) finish(n,'earth');
      if(n.name.includes('月洞门') && n.name.includes('灰缝内衬')) {
        // Back the full 378 mm brick soffit with recessed mortar.
        n.scale.z=.184/.130;
      }
    }
    pathLitter(root,path,random);
  }
  if(key==='borders') {
    const beds=dressBorders(root,meshes,finish);
    groundCover(root,beds,null,random);
    lilyturf(root,random);
  }
  if(key==='background') {
    for(const n of meshes) {
      if(n.name.includes('月洞门外')) n.userData.gateShadow=true;
      if(n.name.includes('石径侧竹')) n.position.add(new THREE.Vector3(-.34,0,-.80));
      if(n.name.includes('月洞门外') && n.name.includes('主石')) {
        // Break up regular ridges on the large foreground stone. Warp by
        // position so split UV and normal seams stay exactly coincident.
        const p=n.geometry.attributes.position;
        for(let i=0;i<p.count;i++) {
          const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
          const fold=Math.sin(7*x+6*z+3*y);
          p.setXYZ(i,x+.033*Math.sin(7*y-4*z)+.012*Math.sin(23*z+6*x),
            y+.061*fold+.012*Math.cos(26*x-14*z),z+.024*Math.sin(11*y-8*x)+.013*Math.sin(24*y+6*z));
        }
        p.needsUpdate=true;
        n.geometry.computeVertexNormals();
        n.geometry.computeBoundingSphere();
        n.rotation.y=-.65;
        n.position.add(new THREE.Vector3(-.095,-.132,0));
        finish(n,'rock');
      }
    }
    groundCover(root,[],meshes.find(n=>n.name.includes('门外石径边')),random);
  }
  root.updateMatrixWorld(true);
}

const hostas=[
  [-4.27,5.35,.025,-.8,1], [-4.56,5.23,.015,2.26,.73], [-4.19,6.52,.02,.36,.74],
];

const thickets = [
 [-7.27,5.93,-.04,.4,.62],
  [1.36,6.12,-.03,2.78,.99],
  [-6.84,6.8,-.06,2.35,.94],
  [-6.61,5.06,-.06,1.45,.67],
  [-7.46,8.39,-.07,.4,.8],
  [.18,6.43,-.04,1.56,1.04],
  [1.31,7.15,-.04,2.43,.74],
  [.46,5.18,-.04,.5,.63],
  [4.88,8.56,-.05,1.18,1.1],
  [5.15,7.62,-.06,2.66,.66]
];

// Low, overlapping stones at the waterline. Keep the western sightline
// to the gallery clear above the sedges.
const bankStones = [
  [3,[
    [3.33,-6.83,.015,1.03,1.7,1.12,1.04],
    [-3.63,-6.56,-.035,2.34,1.66,1.02,.84],
    [-8.9,-1.22,.125,1.21,1.68,1.33,1.03],
    [-8.68,-2.64,.18,-.88,1.75,1.43,1.41],
    [-7.44,-1.45,.077,2.6,1.06,.82,.75]]],
  [4,[
    [3.08,-6.53,-.056,-.72,1.09,.83,.48],
    [3.72,-7.34,-.044,.74,1.42,1.21,.61],
    [-3.24,-6.25,-.047,.41,.84,.71,.49],
    [-8.79,-.39,.11,.41,1.18,1.54,1.02],
    [-8.99,-1.93,.068,2.1,1.44,.93,.68],
    [-7.78,-1.07,.12,-.65,.91,.8,.61],
    [-6.62,-.38,.046,1.84,.69,.86,.39]]]
];

const bankBeds = [
  [-7.45,-.49,-.017,1.64,.84,.61,.82],
  [-7.6,-1.06,-.012,1.41,1.02,.62,1.04],
  [-8.44,-1.89,.021,.08,1.31,.77,1.38],
  [3.49,-6.57,-.085,.57,.71,.23,.91],
  [-3.98,-6.41,-.072,1.65,.8,.27,1.06]
];

const screens = [
 [3,[
  [-6.18,5.67,.28,.7,1.57,1.47,1.5],
  [-7.29,6.36,.37,2.63,2.3,1.7,1.95],
  [-5.81,7.64,.21,2.26,1.55,1.64,1.25],
  [-.61,5.95,.32,2,1.83,1.65,1.47],
  [.46,6.78,.49,-.35,2.6,1.9,2.27],
  [-1.65,8.49,.32,1.08,1.47,1.5,1.8],
  [-3.43,9.51,.23,-.53,1.06,1.16,1.27]]],
  [4,[
  [-5.85,5.11,.115,1.34,.9,1.1,.83],
  [-6.77,7.05,.34,-.49,1.78,2.16,1.72],
  [-6.33,6.28,.16,2.22,1.21,1.2,.87],
  [-5.24,6.95,.11,2.5,1.13,1.35,.79],
  [.96,5.94,.4,2.11,1.39,1.96,2.28],
  [-.18,5.56,.23,.11,1.42,1.3,1.23],
  [-.63,7.16,.22,.7,1.43,1.19,1.18],
  [-1.31,5.78,.07,.65,.69,.73,.57],
  [-1.82,11.02,.09,.51,1.11,1.28,.97],
  [-2.77,10.45,.13,1.33,.98,1.19,.81]]]
];

const strips = [
  [-4.51,6.49,-.005,-.04,1,.94,1.25],
  [-5.09,6.49,-.017,.17,1.8,.96,2.04],
  [-5.84,6.74,-.015,-.13,1.84,1.03,2.6],
  [-6.71,6.9,-.025,.07,2.62,1.02,1.94],
  [-7.65,7.23,-.03,-.24,2.08,1.3,1.89],
  [-1.85,6.8,-.007,.02,1.12,.88,1.17],
  [-1.44,6.6,-.012,.1,1.55,.92,1.59],
  [-.95,5.6,-.02,1.4,1.73,.48,1.72],
  [-.74,6.43,-.01,.19,2.04,.95,1.91],
  [.16,6.8,-.025,-.13,2.61,1.08,3.15],
  [1.14,6.9,-.02,.04,2.35,1.06,2.88],
  [-4.81,9.26,-.015,1.47,1.09,.59,1.41],
  [-4.15,9.98,-.03,1.41,1.03,.54,1.39],
  [-3.63,10.65,-.022,1.69,1.41,.46,1.35]];

// Short hummocks sit inside the three bamboo courts.
const courtBeds=[
  [4.21,-.84,.007,1.95,.49,.176,.62],
  [4.23,-1.18,.01,1.99,.71,.236,.83],
  [4.21,-1.476,.003,1.99,.56,.153,.64],
  [-4.92,1.98,.008,.46,.57,.206,.72],
  [-4.87,2.67,.012,.35,.66,.21,.94],
  [2.58,3.75,.023,2.04,.61,.215,.66],
  [2.78,4.036,.023,1.93,.86,.233,1.02],
  // Narrow planting pockets between the stone lips of the pond and the walk.
  [2.03,-1.085,-.038,1.02,.36,.327,.67],
  [2.97,-1.968,-.042,1.01,.36,.334,.79],
  [3.71,-2.93,-.052,.64,.34,.26,.69],
  [3.965,-3.8,-.031,.34,.33,.23,.53],
  [4.29,-4.59,-.039,.3,.32,.218,.63],
  [-4.58,-.42,-.002,1.79,.48,.199,.93],
  [-3.575,-.548,-.034,1.48,.38,.23,.76],
  [-4.99,-1.27,-.014,.41,.45,.259,.91],
  [-4.48,-4.32,-.015,.3,.63,.24,.9]
];
