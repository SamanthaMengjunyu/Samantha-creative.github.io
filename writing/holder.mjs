import * as T from 'three';

// In 04-desk-relief.glb the lathe parts are merged by material, including
// the pen plugs with the table frame and bamboo handles with its dowels.
const old = new T.Vector3(-.085,1.1312,-1.887);
const base = new T.Vector3(-.938,old.y,-1.423);
export const brushSpot = {x:base.x,north:-base.z,y:1.276,label:'提笔',placement:[0,-14]};
const smooth = (t,a,b)=>T.MathUtils.smoothstep(t,a,b);

// Keep each indexed triangle intact. The part boundaries are in model metres,
// independent of Meshopt reordering and the material's texture coordinates.
function partition(mesh) {
  const geometry=mesh.geometry, index=geometry.index, p=geometry.attributes.position;
  const table=[],holder=[],brush=[],v=new T.Vector3();
  const point=new T.Vector3();
  for(let i=0;i<index.count;i+=3){
    v.setScalar(0);
    let onBrush=true;
    for(let j=0;j<3;j++){
      point.fromBufferAttribute(p,index.getX(i+j)).applyMatrix4(mesh.matrixWorld).sub(old);
      v.add(point);
      // Test every vertex against the shaft axis. The wide triangles of the
      // pot floor also have centroids in the quadrant containing the plug.
      const h=point.y-.013;
      if(Math.hypot(point.x-.012-.084*h,point.z-.012-.105*h)>.007)onBrush=false;
    }
    v.multiplyScalar(1/3);
    const inside=v.y>.006 && Math.abs(v.x)<.052 && Math.abs(v.z)<.052;
    const bin=!inside ? table : onBrush ? brush : holder;
    bin.push(index.getX(i),index.getX(i+1),index.getX(i+2));
  }
  return {table,holder,brush};
}

function extract(mesh,indices,origin){
  const g=new T.BufferGeometry(),source=mesh.geometry;
  const map=new Map();
  g.setIndex(indices.map(i=>{
    if(!map.has(i))map.set(i,map.size);
    return map.get(i);
  }));
  for(const [name,a] of Object.entries(source.attributes)){
    const out=new T.Float32BufferAttribute(new Float32Array(map.size*a.itemSize),a.itemSize);
    for(const [src,dst] of map)for(let k=0;k<a.itemSize;k++)out.setComponent(dst,k,a.getComponent(src,k));
    g.setAttribute(name,out);
  }
  g.applyMatrix4(mesh.matrixWorld);
  g.translate(-origin.x,-origin.y,-origin.z);
  const part=new T.Mesh(g,mesh.material);
  part.name='提笔 · '+mesh.material.name;
  part.receiveShadow=true;
  part.castShadow=true;
  return part;
}

function penRest(){
  // A small celadon brush mountain supports the shaft just behind its ferrule.
  const profile=new T.Shape();
  profile.moveTo(-.029,0);
  profile.bezierCurveTo(-.022,.005,-.022,.021,-.016,.019);
  profile.bezierCurveTo(-.012,.017,-.007,.009,-.004,.013);
  profile.quadraticCurveTo(0,.009,.004,.013);
  profile.bezierCurveTo(.009,.011,.013,.025,.017,.024);
  profile.bezierCurveTo(.022,.024,.023,.005,.029,0);
  profile.closePath();
  const g=new T.ExtrudeGeometry(profile,{depth:.013,bevelSegments:3,bevelSize:.0013,bevelThickness:.0013});
  const rest=new T.Mesh(g,new T.MeshStandardMaterial({color:0x99b8a6,roughness:.26}));
  rest.position.set(-.493,1.1326,-1.751);
  return rest;
}

export function installHolder(root,objects,reduced){
  const cup=new T.Group(),pen=new T.Group();
  cup.name='案上 · 笔筒';pen.name='案上 · 提笔';
  const handle=new T.Vector3(.012,.013,.012);
  const foot=old.clone().add(handle);
  const start=base.clone().add(handle);
  const tip=new T.Vector3();
  const parts=[];
  let pot;
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(o.material.userData.relief==='pot')pot=o;
    else if(/^(竹笔管|笔毫|笔箍|琴案 · 黄花梨风格框架与小木件)/.test(o.material.name)&&!o.userData.interact)parts.push(o);
  });
  for(const mesh of parts){
    const {table,holder,brush}=partition(mesh);
    if(!brush.length&&!holder.length)continue;
    if(holder.length)cup.add(extract(mesh,holder,old));
    if(brush.length){
      const part=extract(mesh,brush,foot);
      if(mesh.material.name.startsWith('笔毫')){
        const p=part.geometry.attributes.position;
        for(let i=0;i<p.count;i++)if(p.getY(i)>tip.y)tip.fromBufferAttribute(p,i);
      }
      pen.add(part);
    }
    if(table.length)mesh.geometry.setIndex(table);
    else mesh.removeFromParent();
  }
  pot.removeFromParent();
  pot.position.sub(old);
  // The pine relief is centred about 29 degrees from +Z on the original cylinder.
  // Turn just the shell, leaving the loose brushes and their pickup path in place.
  const shell=new T.Group();
  shell.rotation.y=Math.atan2(-.74-base.x,-2.50-base.z)-T.MathUtils.degToRad(29);
  shell.add(pot);
  cup.add(shell);
  cup.position.copy(base);
  pen.position.copy(start);
  const rest=penRest();
  rest.visible=false;
  root.add(cup,pen,rest);
  // registerSight freezes installed transforms. Explicitly update the animated
  // parent, and avoid stale shadow maps for the individual travelling parts.
  pen.children.forEach(m=>{m.castShadow=false;m.frustumCulled=false});
  root.updateMatrixWorld(true);

  // A single, generous hit volume includes the gaps between fine brush tips.
  const hit=new T.Mesh(new T.CylinderGeometry(.058,.055,.28,16));
  hit.position.copy(base);hit.position.y+=.14;
  hit.userData.interact='brush';
  hit.updateMatrixWorld();
  objects.push(hit);

  const axis=tip.clone().normalize(),identity=new T.Quaternion();
  const restDirection=new T.Vector3(0,.073,1).normalize();
  const restTurn=new T.Quaternion().setFromUnitVectors(axis,restDirection);
  const tail=new T.Vector3(-.493,1.1356,-1.946);
  const lifted=start.clone().addScaledVector(axis,.153);
  const workDirection=new T.Vector3(.41,-.885,-.22).normalize();
  const workTurn=new T.Quaternion().setFromUnitVectors(axis,workDirection);
  const work=new T.Vector3(),aim=new T.Vector3(),delta=new T.Vector3(),ray=new T.Raycaster();
  const paper=new T.Plane(new T.Vector3(0,1,0),-1.136);
  const resting={value:0};
  let rise=0,held=0,last=NaN,atWell=false,travel=0;
  function pose(t,dt,hovered,cam,pointer,contact=null,drawing=false){
    if(t===0)rise=reduced?0:T.MathUtils.damp(rise,hovered?1:0,14,dt);
    if(t>=.25)rise=0;
    if(rise<.001)rise=0;
    if(rise>.999)rise=1;
    if(pointer){
      ray.setFromCamera(pointer,cam);
      ray.ray.intersectPlane(paper,aim);
      // Keep holding the brush across the wood between the page and the well.
      if(!drawing && (aim.x>-.524||aim.x< -1.20||aim.z> -1.65||aim.z< -1.965))pointer=null;
      if(aim.x<-.958&&!drawing)aim.y+=.042*smooth(-aim.x,.958,1.);
    }
    const active=!!(contact||pointer);
    if(active){
      if(atWell!==!!contact)travel=.13;
      if(reduced||drawing||!held)travel=0;
      const target=contact||aim;
      if(travel>0){
        work.lerp(target,Math.min(1,dt*1.65/travel));
        travel=Math.max(0,travel-dt);
      }else work.copy(target);
    }
    atWell=!!contact;
    held=reduced||drawing?Number(active):T.MathUtils.clamp(held+(active?1:-1)*dt/.16,0,1);
    if(!held&&!rise&&last===t&&pen.position.equals(t===0?start:tail))return;
    last=t;
    const lift=smooth(t,0,.25),sweep=smooth(t,.25,.94);
    resting.value=smooth(t,.85,.97)*(1-smooth(held,0,.25));
    const turn=smooth(t,.32,.90);
    pen.position.copy(start).lerp(lifted,lift).addScaledVector(axis,.028*rise*(1-lift));
    pen.position.lerp(tail,sweep);
    pen.position.y+=.076*Math.sin(Math.PI*sweep);
    pen.position.z-=.095*Math.sin(Math.PI*sweep);
    pen.quaternion.copy(identity).slerp(restTurn,turn);
    rest.visible=t>.68;
    if(rest.visible){rest.scale.setScalar(smooth(t,.68,.86));rest.updateMatrix()}
    if(held){
      const k=smooth(held,0,1);
      pen.quaternion.slerp(workTurn,k);
      // Keep the actual tip at the pointer while the shaft tilts over the page.
      delta.copy(tip).applyQuaternion(workTurn);
      pen.position.lerp(delta.subVectors(work,delta),k);
      pen.position.y+=.055*Math.sin(Math.PI*k);
    }
    pen.updateMatrix();
    pen.updateMatrixWorld(true);
  }
  const tools=[rest,...pen.children];
  for(const item of tools)item.userData.interact='brush';
  return {hit,pose,resting,tools};
}
