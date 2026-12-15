import * as THREE from 'three';
import { eastBed, westBed, courtGrade, eastShore } from './navigation.mjs?court=1';

// All outlines are in plan metres (east, north). Keep the gate threshold
// independent of the four inlay pieces packed into the same GLB.
const northBed=[[1.9,3.75],[2.14,3.34],[3.14,3.36],[3.46,3.66],[3.49,4.2],[3.21,4.58],[2.1,4.58]];
const beds=[eastBed,westBed,northBed];
const rect=(l,b,r,t)=>[[l,b],[r,b],[r,t],[l,t]];
const mix=([x,y],[a,b],t)=>[x+(a-x)*t,y+(b-y)*t];
const cross=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
const area=p=>p.reduce((sum,[x,y],i)=>{
  const q=p[(i+1)%p.length];
  return sum+x*q[1]-y*q[0];
},0)/2;
const length=([x,y],[u,v])=>Math.hypot(x-u,y-v);

// Clip the bond at the outline, including partial headers along diagonal
// edges. Both the planting rims and masonry use the same control points.
function clip(poly,a,b,side=1) {
  const result=[];
  let p=poly.at(-1);
  for(const q of poly) {
    const d=side*cross(a,b,p), e=side*cross(a,b,q);
    if ((d<0)!==(e<0)) result.push(mix(p,q,d/(d-e)));
    if(e>=0) result.push(q);
    p=q;
  }
  return result;
}
function cut(poly,mask) {
  for(let i=0;i<mask.length && poly.length;i++) poly=clip(poly,mask[i],mask[(i+1)%mask.length]);
  return poly;
}
function outside(poly,bed) {
  if (!bed || area(cut(poly,bed))<1e-8) return [poly];
  const pieces=[];
  for(let i=0;i<bed.length && poly.length;i++) {
    const a=bed[i], b=bed[(i+1)%bed.length];
    pieces.push(clip(poly,a,b,-1));
    poly=clip(poly,a,b);
  }
  return pieces;
}
function inset(poly,d) {
  return poly.map((p,i)=>{
    const a=poly[(i+poly.length-1)%poly.length], b=poly[(i+1)%poly.length];
    const u=(p[0]-a[0])/length(a,p),v=(p[1]-a[1])/length(a,p);
    const x=(b[0]-p[0])/length(b,p),y=(b[1]-p[1])/length(b,p);
    const scale=d/Math.max(.25,1+x*u+y*v);
    return [p[0]-(v+y)*scale,p[1]+(u+x)*scale];
  });
}

function layCourt(root,slab) {
  const positions=[],colors=[],uv=[],indices=[];
  let seed=315;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const gray=[.87,.91,.935], ash=[.63,.68,.706], rim=[.53,.58,.604], joint=[.24,.25,.236];

  // Duplicate vertices at bevels, keeping the tops flat and the joints dark.
  function lay(outline,tone,depth=0) {
    const poly=outline.filter((p,i)=>length(p,outline[(i+1)%outline.length])>.0002);
    if(area(poly)<.00011) return;
    const base=tone===joint, bevel=base?0:tone===gray ? .0034 : .0019;
    // Split long mortar beds where the approach starts to rise. Otherwise
    // the interpolated surface can emerge through the lower courses.
    if(base && poly.some(p=>p[1]<2.5) && poly.some(p=>p[1]>2.5)) {
      for(const side of [1,-1]) lay(clip(poly,[0,2.5],[1,2.5],side).map(([x,y])=>
        [x,Math.abs(y-2.5)<1e-6?2.5:y]),joint);
      return;
    }
    const edge=base?poly:inset(poly,.0019);
    const face=base?poly:inset(poly,.0019+bevel);
    const level=(base?-.007:(random()-.5)*.0014)+depth;
    const light=.85+random()*.24, warmth=(random()-.5)*.069, s=random()*8,t=random()*8;
    function vertex([x,n],dy,factor) {
      positions.push(x,courtGrade(n)+level+dy,-n);
      uv.push(x*.94+s,n*.94+t+dy);
      colors.push((tone[0]+warmth)*factor*light,tone[1]*light*factor,(tone[2]-warmth)*light*factor);
    }
    const start=positions.length/3;
    for(const p of face) vertex(p,0,1);
    for(const tri of THREE.ShapeUtils.triangulateShape(face.map(p=>new THREE.Vector2(...p)),[]))
      indices.push(...tri.map(i=>i+start));
    if(base) return;
    for(let i=0;i<poly.length;i++) {
      const j=(i+1)%poly.length,k=positions.length/3;
      vertex(face[i],0,.94); vertex(edge[i],-bevel,.78); vertex(edge[i],-.049,.39);
      vertex(face[j],0,.94); vertex(edge[j],-bevel,.78); vertex(edge[j],-.049,.39);
      indices.push(k,k+1,k+3,k+1,k+4,k+3,k+1,k+2,k+4,k+2,k+5,k+4);
    }
  }
  function bond(field,hole) {
    lay(field,joint);
    const u=field.map(([x,n])=>(n+x)/pitch), v=field.map(([x,n])=>(n-x)/pitch);
    const plan=([a,b])=>[(a-b)*pitch/2,(a+b)*pitch/2];
    for(let i=Math.floor(Math.min(...u))-3;i<=Math.max(...u);i++)
      for(let j=Math.floor(Math.min(...v))-3;j<=Math.max(...v);j++){
        const k=((i-j)%6+6)%6;
        if(k!==0 && k!==5) continue;
        const tile=rect(i,j,i+(k?1:3),j+(k?3:1)).map(plan);
        const piece=cut(field,tile);
        if(piece.length<3) continue;
        for(const part of outside(piece,hole)) lay(part,ash);
      }
  }
  const pitch=.094*Math.SQRT2;
  const row=(l,b,r,t,count,vertical=false,tone=rim)=>{
    lay(rect(l,b,r,t),joint);
    for(let i=0;i<count;i++) {
      const a=i/count,c=(i+1)/count;
      lay(vertical?rect(l,b+(t-b)*a,r,b+(t-b)*c):rect(l+(r-l)*a,b,l+(r-l)*c,t),tone);
    }
  };
  // The two flights land on continuous, level flagstone aprons.
  function flags(l,b,r,t,rows,columns) {
    lay(rect(l,b,r,t),joint);
    for(let j=0;j<rows;j++) {
      const y=b+j*(t-b)/rows, h=(t-b)/rows;
      const xs=[l];
      for(let i=1;i<columns;i++)xs.push(l+(r-l)*(i+(j%2 ? .16 : -.16))/columns);
      xs.push(r);
      for(let i=1;i<xs.length;i++)lay(rect(xs[i-1],y,xs[i],y+h),gray);
    }
  }
  flags(-4.33,1.05,-2.95,4.245,10,3);
  flags(3.12,-.22,5.91,.9,3,6);
  // Side courses sit against the wall foot and at the two changes of bond.
  bond([[-5.84,-6],[-4.3,-6],[-4.58,-5.1],[-4.93,-4.64],[-4.91,-3.93],
    [-4.29,-3.16],[-4.31,-2.38],[-5.22,-1.71],[-5.22,-.58],[-4.9,-.26],
    [-4.14,-.29],[-3.55,-.61],[-2.93,-.42],[-2.93,.94],[-5.33,.94],[-5.33,.04],[-5.84,.04]]);
  row(-5.98,-6,-5.84,.04,22,true);
  row(-5.33,.94,-2.95,1.05,9);
  bond(rect(-5.36,1.05,-4.43,4.35),westBed);
  row(-4.43,1.05,-4.33,4.35,11,true);
  bond(rect(-2.95,4,1.46,4.37));
  bond(rect(1.46,2.69,5.92,4.48),northBed);
  bond(rect(5.4,.9,5.92,2.69));
  const east=[...eastShore,[5.78,-5.95],[5.78,-.33],
    [3.01,-.33],[3.01,.9],[1.45,.9]];
  bond(east,eastBed);
  row(5.78,-5.95,5.91,-.33,20,true);
  row(3.01,-.33,5.91,-.22,10);
  row(3.01,-.22,3.12,.91,4,true);
  // Mitred courses follow the water's edge as well as the three beds.
  function edging(bed,inner,edges=bed.length) {
    for(let i=0;i<edges;i++){
      const j=(i+1)%bed.length, count=Math.max(1,Math.round(length(bed[i],bed[j])/.285));
      for(let k=0;k<count;k++) {
        const a=k/count,b=(k+1)/count;
        lay([mix(bed[i],bed[j],a),mix(bed[i],bed[j],b),mix(inner[i],inner[j],b),mix(inner[i],inner[j],a)],rim,.004);
      }
    }
  }
  for(const bed of beds) edging(bed,inset(bed,.089));
  const lip=inset(east,-.098);
  edging(lip,east,eastShore.length-1);
  const g=new THREE.BufferGeometry();
  for(const [key,data,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
    g.setAttribute(key,new THREE.Float32BufferAttribute(data,size));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mat=slab.clone();
  mat.vertexColors=true;
  mat.normalScale.multiplyScalar(.65);
  const paving=new THREE.Mesh(g,mat);
  paving.name='院地 · 裁砖与条石';
  root.add(paving);
}

// Some GLB primitives were joined by material, so filter whole disconnected
// islands by their height or location instead of removing the shared mesh.
function retain(mesh,keep) {
  const g=mesh.geometry,p=g.attributes.position;
  const out=[],idx=g.index.array;
  const v=new THREE.Vector3();
  for(let i=0;i<idx.length;i+=3) {
    v.fromBufferAttribute(p,idx[i]).applyMatrix4(mesh.matrixWorld);
    if(keep(v.x,-v.z,v.y)) out.push(idx[i],idx[i+1],idx[i+2]);
  }
  g.setIndex(out);
}
function fit(mesh,x,n,sx,sn,dx,dn) {
  mesh.applyMatrix4(new THREE.Matrix4().makeScale(sx,1,sn)
    .setPosition(x*(1-sx)+dx,0,-n*(1-sn)-dn));
}
// Clumps from the old planting plan span several beds in a single mesh.
// Cull complete leaves by their root so no sliced blades hover above tiles.
function clearPaving(mesh) {
  const g=mesh.geometry, p=g.attributes.position, idx=g.index.array;
  const parent=Int32Array.from({length:p.count},(_,i)=>i);
  const find=i=>{
    while(parent[i]!==i) {parent[i]=parent[parent[i]]; i=parent[i]}
    return i;
  };
  for(let i=0;i<idx.length;i+=3){
    const a=find(idx[i]);
    parent[find(idx[i+1])]=a;
    parent[find(idx[i+2])]=a;
  }
  const lowest=new Map(),v=new THREE.Vector3();
  for(let i=0;i<p.count;i++) {
    const id=find(i);
    if(!lowest.has(id)||p.getY(i)<p.getY(lowest.get(id)))lowest.set(id,i);
  }
  mesh.updateMatrixWorld(true);
  const remove=new Set();
  for(const [id,i] of lowest) {
    v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
    const x=v.x,n=-v.z;
    if((x>3.43 && x<5.63 && n> -2.62 && n<.24) ||
       (x< -4.03 && x> -5.27 && n>.32 && n<3.35) ||
       (x>1.79 && x<3.6 && n>3.09 && n<4.36)) remove.add(id);
  }
  if(!remove.size) return;
  const keep=[];
  for(let i=0;i<idx.length;i+=3) {
    if(!remove.has(find(idx[i]))) keep.push(idx[i],idx[i+1],idx[i+2]);
  }
  g.setIndex(keep);
}
export function dressCourt(key,root) {
  if(!['core','plants','rocks'].includes(key))return;
  let slab,soil;
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const name=mesh.name;
    if(key==='rocks') {
      if(name.includes('竹根配石')) {
        const side=name.includes('配石_02');
        fit(mesh,4.4,-1.55,side ? .49 : .67,.56,side ? -.277 : -.323,.113);
      }
      if(name.includes('墙根叠石'))fit(mesh,-4.82,2.39,.67,.83,-.083,.045);
    }
    if(key==='plants') {
      // The original flowering bank was wider than the new water-side
      // course. Move its stems, leaves and flowers together towards the lip.
      if(name.startsWith('东岸') && name.includes('新植')) {
        const g=mesh.geometry,p=g.attributes.position,v=new THREE.Vector3();
        for(let i=0;i<p.count;i++) {
          v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
          if(v.x<0)continue;
          const t=1-THREE.MathUtils.smoothstep(v.z,2.37,2.92);
          p.setXYZ(i,p.getX(i)-.168*t,p.getY(i)-.009*t,p.getZ(i)+.106*t);
        }
        p.needsUpdate=true;
        g.computeBoundingBox();
        g.computeBoundingSphere();
      }
      if(name.includes('东岸孝顺竹')) fit(mesh,4.6,-.9,.61,.46,-.262,.105);
      if(name.includes('东岸竹脚') && name.includes('收边石')) fit(mesh,4.5,-.9,.73,.76,-.316,-.05);
      if(name.includes('东北孝顺竹')) fit(mesh,2.7,3.88,.94,.76,0,-.045);
      if(name.includes('西北孝顺竹')) fit(mesh,-4.87,2.73,.42,.65,-.148,.079);
      if(name.includes('花窗下竹脚') && name.includes('收边石')) fit(mesh,-4.68,1.94,.69,.96,-.19,-.108);
      if(name.includes('花窗下竹脚') && name.includes('矮叶')) fit(mesh,-5.22,1.85,.79,.94,-.06,.027);
      if(/弧叶麦冬|竹脚.*矮叶|麦冬状短草/.test(name)) clearPaving(mesh);
    }
    if(key!=='core')return;
    if(/人字纹青砖|错缝条石|石板落脚区/.test(name))mesh.visible=false;
    if(name.includes('石板落脚区'))slab=mesh.material;
    if(name.includes('花街铺地'))retain(mesh,(x,n)=>n>4.2);
    if(name.includes('短廊')&&name.includes('石板顶面'))retain(mesh,(x,n,y)=>y>.2);
    if(name.includes('四周顺砖'))mesh.visible=false;
    if(name.includes('连续地表')) {
      soil=mesh.material;
      const p=mesh.geometry.attributes.position;
      const v=new THREE.Vector3();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
        if(v.y>.009 && -v.z<4.3) p.setY(i,p.getY(i)+.009-v.y);
      }
      p.needsUpdate=true;
      mesh.geometry.computeVertexNormals();
    }
  });
  if(key==='core' && slab && soil) {
    layCourt(root,slab);
    const turf=soil.clone();
    turf.color.multiply(new THREE.Color(.27,.395,.112));
    for(const bed of beds) {
      const points=inset(bed,.084);
      const g=new THREE.ShapeGeometry(new THREE.Shape(points.map(p=>new THREE.Vector2(...p))));
      g.rotateX(-Math.PI/2);
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++)p.setY(i,courtGrade(-p.getZ(i)));
      const m=new THREE.Mesh(g,turf);
      m.name='竹池 · 苔底';
      root.add(m);
    }
  }
  root.updateMatrixWorld(true);
}
