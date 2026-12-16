import * as T from 'three';
import {MeshoptDecoder} from './vendor/meshoptimizer/meshopt_decoder.mjs';
import versions from './model-versions.mjs';

// Only indices are extra. Never change the original GLB geometry or its attributes.
const levels=new WeakMap();
export async function loadDetail(section){
  if(section!=='lamps'&&section!=='borders')return null;
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),12000);
  try{
    const response=await fetch('./assets/'+section+'-detail.bin?v=2',{signal:abort.signal,priority:'low'});
    if(!response.ok)throw Error('detail '+response.status);
    const bytes=await response.arrayBuffer();
    const size=new DataView(bytes).getUint32(0,true);
    const records=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
    await MeshoptDecoder.ready;
    for(const r of records){
      if(!Number.isInteger(r.count)||r.count<=0||r.count>=r.indices||r.count>2000000||r.count%3||!(r.error>=0))throw Error('bad detail record');
      const data=r.vertices>65535?new Uint32Array(r.count):new Uint16Array(r.count);
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(data.buffer),r.count,data.BYTES_PER_ELEMENT,new Uint8Array(bytes,4+size+r.offset,r.size));
      if(data.some(v=>v>=r.vertices))throw Error('detail index out of bounds');
      r.index=new T.BufferAttribute(data,1);
    }
    return records;
  }catch(e){console.warn('Keeping full geometry for '+section,e);return null}
  finally{clearTimeout(timer)}
}

export function linkDetail(records,parts,paths,section){
  if(!records)return;
  parts.forEach(({scene,parser},file)=>{
    const version=versions[paths[file].split('?')[0]]?.[0];
    const table=new Map(records.filter(r=>r.file===file && r.version===version).map(r=>[r.mesh,r]));
    if(!table.size)return;
    scene.traverse(o=>{
      if(!o.isMesh||levels.has(o.geometry))return;
      const r=table.get(parser.associations.get(o)?.meshes),g=o.geometry;
      if(!r || r.vertices!==g.attributes.position.count || r.indices!==g.index?.count)return;
      levels.set(g,{index:r.index,error:r.error,lamp:section==='lamps'});
    });
  });
}

const local=new T.Matrix4();
export function detailFor(mesh){
  const full=mesh.geometry,record=levels.get(full);
  if(!record)return;
  if(!record.lite){
    const lite=new T.BufferGeometry();
    for(const [key,a] of Object.entries(full.attributes))lite.setAttribute(key,a);
    lite.setIndex(record.index);
    if(!full.boundingSphere)full.computeBoundingSphere();
    lite.boundingSphere=full.boundingSphere.clone();
    lite.boundingBox=full.boundingBox?.clone()??null;
    record.lite=lite;
  }
  let scale=1;
  if(mesh.isInstancedMesh){
    scale=0;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,local);
      scale=Math.max(scale,local.getMaxScaleOnAxis());
    }
  }
  return {full,lite:record.lite,error:record.error*mesh.matrixWorld.getMaxScaleOnAxis()*scale,
    near:record.lamp?1.8:2.0,main:false,mirror:false};
}

export function selectDetail(mesh,lod,distance,pixels,mirror,shadows){
  if(!lod)return;
  if(shadows||!pixels){mesh.geometry=lod.full;return}
  const key=mirror?'mirror':'main';
  // The two views have separate hysteresis. A close view always keeps the source.
  const threshold=Math.max(lod.near,lod.error*pixels/(mirror?.52:.32));
  lod[key]=distance>threshold*(lod[key]?1:1.18);
  mesh.geometry=lod[key]?lod.lite:lod.full;
}
