import {detailFor,selectDetail} from './detail.mjs';
import { missesWater } from './mirror-region.mjs';
import { blocked, partsFor } from './occlusion.mjs';
import * as THREE from 'three';

// World coordinates in metres. Only the solid interior of the north wall
// between the edge of the circular opening and the end pier is an occluder.
// Project all eight box corners onto the wall. The projected box lies in
// their convex hull, including for the camera reflected below the pond.
function behindWall(eye, { min, max }) {
  const wall = -4.46;
  if (eye.z <= wall || max.z >= wall) return false;
  for (const z of [min.z, max.z]) {
    const t = (eye.z - wall) / (eye.z - z);
    if (eye.x + t*(min.x-eye.x) < -2.13 || eye.x + t*(max.x-eye.x) > 3.12 ||
        eye.y + t*(min.y-eye.y) < -.03 || eye.y + t*(max.y-eye.y) > 2.76) return false;
  }
  return true;
}

// Three's default sphere can enclose an entire courtyard for a handful of
// instances. Use a tighter world box per spatial group, including wind travel.
// Never change scene membership or hide geometry from the shadow pass.
export function createSight(scene,options={}) {
  const groups = [];
  const clip = new THREE.Matrix4(), frustum = new THREE.Frustum();
  const eye = new THREE.Vector3();
  let hasWall = false;
  let shore=null;
  const size=new THREE.Vector2();

  function hidden(box,mirror,fine) {
    return (shore && missesWater(shore,box)) ||
      (fine && hasWall && blocked(eye,box,mirror));
  }
  scene.onBeforeRender = (renderer, world, camera) => {
    const shadows = renderer.shadowMap.needsUpdate || renderer.shadowMap.autoUpdate;
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    eye.setFromMatrixPosition(camera.matrixWorld);
    const mirror=camera.userData.reflecting===true;
    shore=mirror ? camera.userData.region() : null;
    const fine=camera.isPerspectiveCamera;
    const height=mirror?renderer.getRenderTarget()?.height:renderer.getDrawingBufferSize(size).y;
    const pixels=fine && options.detail ? .5*height*Math.abs(camera.projectionMatrix.elements[5]) : 0;
    for (const {mesh,box,parts,lod} of groups) {
      if(lod){
        const distance=box.distanceToPoint(eye);
        selectDetail(mesh,lod,distance,pixels,mirror,shadows);
        if(parts) for(const part of parts)part.copy.geometry=mesh.geometry;
      }
      if(parts) for(const part of parts) part.copy.layers.mask=0;
      mesh.layers.mask = (shadows && mesh.castShadow) ||
        (frustum.intersectsBox(box) && !(hasWall && camera.isPerspectiveCamera && behindWall(eye,box))) ? 1 : 0;
      if (!mesh.layers.mask || (shadows && mesh.castShadow) || !(fine||shore))continue;
      if (hidden(box,mirror,fine)){
        mesh.layers.mask=0;
      } else if (parts && fine){
        let count=0;
        for(const part of parts) {
          const b=part.box;
          if(frustum.intersectsBox(b) && !(hasWall && behindWall(eye,b)) && !hidden(b,mirror,true)){
            part.copy.layers.mask=1;
            count++;
          }
        }
        if(count<parts.length)mesh.layers.mask=0;
        else for(const part of parts) part.copy.layers.mask=0;
      }
    }
  };
  scene.onAfterRender = () => {
    for (const {mesh,parts,lod} of groups) {
      if(lod){
        mesh.geometry=lod.full;
        if(parts) for(const part of parts)part.copy.geometry=lod.full;
      }
      mesh.layers.mask=1;
      if(parts) for(const part of parts) part.copy.layers.mask=0;
    }
  };

  return (root,key) => {
    root.updateMatrixWorld(true);
    const extra=[];
    root.traverseVisible(mesh => {
      if (mesh.name.startsWith('北院墙') && mesh.name.includes('实墙与净空门洞')) hasWall = true;
      if (!mesh.isMesh || !mesh.frustumCulled || mesh.layers.mask !== 1 || mesh.userData.group) return;
      const g = mesh.geometry;
      if ((g.index?.count ?? g.attributes.position.count) * (mesh.count || 1) < 12000) return;
      if (!g.boundingBox) g.computeBoundingBox();
      if (mesh.isInstancedMesh) mesh.computeBoundingBox();
      const box = (mesh.isInstancedMesh ? mesh.boundingBox : g.boundingBox).clone().applyMatrix4(mesh.matrixWorld);
      const name = mesh.material.name || '';
      const travel = g.hasAttribute('pondPlant') ? .26 : name.startsWith('Bank/') ? .085 :
        /孝顺竹/.test(name) ? .28 : key === 'pavilion' ? 1.55 :
        ['borders','plants','background'].includes(key) ? .14 : .003;
      const parts=partsFor(mesh,travel);
      if(parts) for(const p of parts)extra.push([mesh,p.copy]);
      groups.push({mesh,box:box.expandByScalar(travel),parts,lod:detailFor(mesh)});
    });
    for(const [mesh,copy] of extra) mesh.add(copy);
    // All transforms in an installed pack are fixed. Animation is performed
    // in the shaders. Keep Three's world matrices for ray hits and shadows.
    root.traverse(node => { node.matrixAutoUpdate = false; });
  };
}
