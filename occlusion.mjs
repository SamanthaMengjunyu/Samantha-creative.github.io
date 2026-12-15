import * as THREE from 'three';

// Inscribed rectangles taken from the main opaque faces in 01-courtyard.
// Stay inside the flat area before the bevel, away from mortar and openings.
// A whole projected box must fit on ONE face. Never treat a doorway, the
// fretwork, a group of trees or the whole façade as an opaque silhouette.
const faces=[
  // plane, horizontal, vertical, coordinate, left, right, bottom, top
  ['z','x','y',-4.34, -2.12,3.14,-.05,2.80],
  ['z','x','y',-4.34, -5.48,-4.94,-.05,2.80],
  ['z','x','y',-4.34, -5.48,3.14,2.36,2.80],
  ['x','z','y',-5.28, -4.29,-2.85,-.03,2.78],
  ['y','x','z',-.103, -2.86,1.36,-3.91,.30],
  ['y','x','z',-.103, 1.57,5.31,-2.60,-1.00],
];
export function blocked(eye,box,mirror) {
  const a=box.min,b=box.max;
  for(let i=0;i<faces.length;i++){
    if(i>=4 && !mirror)break;
    const f=faces[i], axis=f[0], k=f[1], l=f[2], wall=f[3];
    const d=eye[axis]-wall;
    if(axis==='y' ? d>-.1 || a.y<=wall+.01 : d<.1 || b[axis]>=wall-.01)continue;
    const x=eye[k], y=eye[l];
    const ta=d/(eye[axis]-a[axis]),tb=d/(eye[axis]-b[axis]);
    if(x+ta*(a[k]-x)>f[4] && x+ta*(b[k]-x)<f[5] &&
       y+ta*(a[l]-y)>f[6] && y+ta*(b[l]-y)<f[7] &&
       x+tb*(a[k]-x)>f[4] && x+tb*(b[k]-x)<f[5] &&
       y+tb*(a[l]-y)>f[6] && y+tb*(b[l]-y)<f[7])return true;
  }
  return false;
}

// Keep the original instanced draw for fully visible groups and for the
// shadow pass. For partial groups use the same instance matrices in the
// same order. The geometry and the material are shared, not duplicated.
export function partsFor(mesh,travel) {
  if(!mesh.isInstancedMesh || mesh.count<2 || mesh.instanceColor ||
     mesh.material.transparent || !mesh.material.name.startsWith('Bank/') ||
     (mesh.geometry.index?.count??0)<12000) return null;
  const items=[],m=new THREE.Matrix4();
  for(let i=0;i<mesh.count;i++){
    const copy=new THREE.InstancedMesh(mesh.geometry,mesh.material,1);
    mesh.getMatrixAt(i,m);
    copy.setMatrixAt(0,m);
    copy.receiveShadow=mesh.receiveShadow;
    copy.castShadow=false;
    copy.boundingSphere=mesh.boundingSphere.clone();
    copy.layers.mask=0;
    copy.matrixAutoUpdate=false;
    const box=mesh.geometry.boundingBox.clone().applyMatrix4(m).applyMatrix4(mesh.matrixWorld).expandByScalar(travel);
    items.push({copy,box});
  }
  return items;
}
