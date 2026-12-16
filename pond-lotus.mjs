import { detailLotus } from './lotus-detail.mjs?detail=2';
import * as THREE from 'three';
import { MeshoptDecoder } from './vendor/meshoptimizer/meshopt_decoder.mjs';

// Share vertices, normals and texture charts with 02-pond-edge. The
// reduced triangle lists are in this order, including the matching stems.
const parts=[
  ['浮叶','leaf_blade','008'], ['立叶','leaf_blade','007'], ['立叶','leaf_petiole','007'],
  ...['petal_middle','petal_inner','calyx','petal_outer','flower_peduncle','flower_receptacle']
    .map(part=>['半开',part,'001'])
];

export async function loadLotusIndices() {
  try {
    const res=await fetch('./assets/finish/lotus/middle.bin');
    if(!res.ok) throw Error(res.status);
    const data=await res.arrayBuffer();
    await MeshoptDecoder.ready;
    let offset=0;
    return parts.map(()=>{
      const [vertices,original,count,size]=new Uint32Array(data,offset,4);
      offset+=16;
      if(!count || count%3 || count>original || original>100000 || !size) throw Error('Invalid lotus mesh');
      const indices=new Uint16Array(count);
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),count,2,new Uint8Array(data,offset,size));
      offset+=Math.ceil(size/4)*4;
      if(indices.some(i=>i>=vertices)) throw Error('Invalid lotus index');
      return {vertices,original,index:new THREE.BufferAttribute(indices,1)};
    });
  } catch(error) {
    console.warn('Middle pond planting unavailable',error);
    return null;
  }
}

// Positions on the water plane (x, z), radius scale and rise scale. Leave
// an open, winding channel between the two groups as seen from the table.
const floating=[
  [.75,4.16,.86],[1.37,4.45,1.32],[1.59,4.85,1.14],[2.27,5.14,.83],
  [1.12,5.06,1.15],[1.02,5.51,1.39],[1.49,5.53,1.14],[1.89,5.66,1.45],
  [1.7,6.14,1.42],[.91,6.25,1.23],[.44,6.23,1.34],[.07,6.47,.88],
  [1.19,6.83,1.64],[1.64,6.92,1.23],[2.14,6.74,.99],[.58,7.14,1.25],
  [-2.33,4.07,.92],[-1.62,4.23,1.13],[-2.16,4.71,1.23],[-2.53,5.14,1.01],
  [-2.12,5.67,.84],[-1.63,6.32,.9],[-2.28,6.89,1.25],[-1.94,7.31,1.4],
  [-1.48,7.54,1.32],[-1.72,7.99,1.24],[-2.41,7.78,1.47],[-1.09,8.14,.94],
  [-1.25,8.58,1.35],[-1.63,8.74,1.46],[-.92,8.85,1.23],[-.56,8.98,1.19],
  [-2.11,8.2,1.06],[-2.58,8.61,1.47],[-1.83,9.12,1.14],[-.88,9.53,.86],
  [.41,3.38,1.06],[.75,3.79,1.13],[1.75,3.85,1.29],[-1.41,3.34,1.07],[-1.66,3.96,.85],
  [.4,5.75,1.32],[.29,7.41,1.12],[-.12,6.97,1.31],[.7,6.67,1.22],[1.56,2.89,1.02],[1.15,2.78,.81],
];
const raised=[
  [1.69,4.32,.83,.56],[1.34,5.16,1.06,.67],[2.01,5.38,.91,.53],
  [.82,5.84,.85,.32],[1.52,5.91,1.13,.91],[1.09,6.41,1.09,.8],
  [1.89,6.5,.94,.55],[.36,6.73,.91,.41],[1.61,7.31,1.04,.74],
  [-2.06,4.28,.82,.41],[-2.4,5.01,.73,.59],[-1.83,5.51,.69,.35],
  [-2.01,7.06,.96,.64],[-1.43,7.29,.91,.45],[-1.85,7.8,.96,.79],
  [-2.66,7.63,.88,.43],[-.94,8.31,.77,.42],[-1.48,8.6,.99,.68],[-2.18,8.92,1.11,.54],
  [.68,3.59,.9,.48],[1.38,3.85,1.02,.58],[-1.52,3.67,.92,.56],[-2.26,3.31,.79,.43],
  [.26,6.66,.83,.6],[.93,7.3,.93,.86],[1.78,3.49,.83,.41],
];
const blooms=[[1.22,5.97,1.93,1.16],[.58,6.96,1.32,.81],[-1.63,7.46,1.58,.97],[-1.11,8.96,1.26,.76]];

export function plantPond(root,lods,preview=false) {
  const originals=[];
  root.traverse(n=>{
    if(n.isMesh && n.name.startsWith('莲')) {
      originals.push(n);
    }
  });
  if(!preview) detailLotus(originals);
  else {
    root.updateMatrixWorld(true);
    lods=parts.map(([kind,part,id])=>originals.find(n=>n.name.includes(kind)&&n.name.includes(part)&&n.name.endsWith(id))?.geometry)
      .map(g=>g && ({vertices:g.attributes.position.count,original:g.index.count,index:g.index}));
  }
  if(!lods)return;
  const sources=parts.map(([kind,part,id])=>originals.find(n=>
    n.name.includes(kind) && n.name.includes(part) && n.name.endsWith(id)));
  if(sources.some((n,i)=>!n || n.geometry.attributes.position.count!==lods[i].vertices ||
      n.geometry.index.count!==lods[i].original)) {
    console.warn('Middle pond planting needs updated geometry');
    return;
  }
  const water=-.163;
  sources.forEach((n,i)=>{
    const leaf=i<3;
    const sites=i===0?floating:leaf?raised:blooms;
    const center=i===0?[1.042,3.443]:leaf?[1.189,2.969]:[1.698,3.209];
    const local=new THREE.Matrix4().makeTranslation(-center[0],-water,-center[1]).multiply(n.matrixWorld);
    const g=new THREE.BufferGeometry();
    for(const [key,a] of Object.entries(n.geometry.attributes))g.setAttribute(key,a);
    g.setIndex(lods[i].index);
    const copies=new THREE.InstancedMesh(g,n.material,sites.length);
    copies.userData.planting = {sites, kind:i===0?'float':leaf?'leaf':'flower'};
    copies.name='莲 · 池心 · '+parts[i][1];
    sites.forEach(([x,z,size,rise=1],j)=>{
      // Scale the leaf's cup about the petiole, independently of stalk
      // height. A shorter stem should not produce a flatter leaf.
      const pivot = i===1 ? .438 : i===0 ? .009 : 0;
      const lift = i===1 ? (.74 + .19*Math.sin(j*3.7))*size :
        i===0 ? .95 + .36*Math.sin(j*2.17) : rise;
      const spread = leaf ? size*(1.1+.09*Math.sin(j*1.97)) : size;
      const m=new THREE.Matrix4().makeRotationY(j*2.4+z*.8)
        .scale(new THREE.Vector3(spread,lift,size)).setPosition(x,water+pivot*(rise-lift),z);
      copies.setMatrixAt(j,m.multiply(local));
      if(i<2) copies.setColorAt(j,new THREE.Color(1.37+.25*Math.sin(j*3),1.33+.21*Math.sin(j*7),1.14+.17*Math.sin(j*1.7)));
    });
    copies.computeBoundingSphere();
    copies.boundingSphere.radius+=.035;
    root.add(copies);
  });
}
