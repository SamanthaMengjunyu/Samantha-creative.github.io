import * as THREE from 'three';

// Restrict the set of reflected objects, never the texture or its refresh
// cadence. The sky covers the full target, including the texture borders.
// Use the whole planar footprint, not only the water visible in this frame.
export function mirrorRegion(water, nearWater, join, level) {
  const target=water.getRenderTarget(), cam=water.camera;
  cam.userData.reflecting=true;
  cam.userData.region=()=>{
    if(cam.position.y>=level-.05)return null;
    // Absolute bounds from pondWaves() and the detail term in water.mjs.
    // Allow for a weather transition starting while the reflection is cached.
    const u=water.material.uniforms;
    const wind=Math.min(1.25,u.wind.value+.18),rain=Math.min(1,u.rain.value+.21);
    const base=(.56+.48*wind),rings=.136*rain;
    const drift=.29*Math.hypot(1.22*(.047*base+rings),
      1.22*(.066*base+rings)+1.56*.019*(.32+wind))+.001;
    return shorePlanes(cam,nearWater,join,level,target,drift);
  };
}

// A point in the mirror can contribute only if the line from the reflected
// eye through it crosses a water patch. Project each shoreline edge through
// that eye into a half-space. Pad the sides for all five texture taps, wind,
// rain and view tilt. A clamped sample can hit an edge even from outside.
function shorePlanes(camera, near, join, level, target, drift) {
  const eye=camera.position, d=level-eye.y;
  const r=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
  const u=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
  const f=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,2).negate();
  const p=camera.projectionMatrix.elements;
  const edge=(axis,at,side)=>{
    const n=new THREE.Vector3(0,(eye[axis]-at)*side,0);
    if(axis==='y')n.set(0,-1,0);
    else n[axis]=d*side;
    const cx=n.dot(r)/p[0],cy=n.dot(u)/p[5];
    const slack=2*((drift+4/target.width)*Math.abs(cx)+
      (drift+4/target.height)*Math.abs(cy));
    n.addScaledVector(f,slack);
    const plane=v=>new THREE.Plane().setFromNormalAndCoplanarPoint(v,eye);
    const clampX=plane(f.clone().multiplyScalar(.965).addScaledVector(r,-Math.sign(cx)*p[0]));
    const clampY=plane(f.clone().multiplyScalar(.965).addScaledVector(u,-Math.sign(cy)*p[5]));
    return [plane(n),clampX,clampY];
  };
  return [[edge('z',near.min.z,1),edge('x',near.min.x,1),edge('x',near.max.x,-1)],
          [edge('z',join-.002,1)],
          // During a sudden turn a cached projective w may go negative.
          // Keep the other side of the horizon as well, including UV clamps.
          [edge('y',level,-1)]];
}
function support(plane,a,b) {
  const n=plane.normal;
  return n.x*(n.x>0?b.x:a.x)+n.y*(n.y>0?b.y:a.y)+n.z*(n.z>0?b.z:a.z)+plane.constant;
}
export function missesWater(planes,box) {
  const a=box.min,b=box.max;
  for(const zone of planes){
    let outside=false;
    for(const [p,x,y] of zone){
      if(support(p,a,b)<-.002 && support(x,b,a)>.002 && support(y,b,a)>.002){
        outside=true;break;
      }
    }
    if(!outside)return false;
  }
  return true;
}
