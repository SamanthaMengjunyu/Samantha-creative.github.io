import * as THREE from 'three';

// Choose a handful of actual positions on the folded surface once at load.
// Instanced blades share the samples but have different world transforms.
const targets=new WeakMap();
export function bladeTargets(mesh,index,hub){
  const g=mesh.geometry;
  if(!targets.has(g)){
    const disk=g.attributes.lotusCoord, pos=g.attributes.position;
    const points=[];
    for(let k=0;k<10;k++){
      const u=.58*Math.cos(k*.62832),v=.58*Math.sin(k*.62832);
      let best=Infinity,id=0;
      for(let j=0;j<disk.count;j++){
        const d=(disk.getX(j)-u)**2+(disk.getY(j)-v)**2;
        if(d<best){best=d;id=j;}
      }
      points.push({point:new THREE.Vector3().fromBufferAttribute(pos,id),u:disk.getX(id),v:disk.getY(id)});
    }
    targets.set(g,points);
  }
  const matrix=new THREE.Matrix4();
  if(mesh.isInstancedMesh)mesh.getMatrixAt(index,matrix);
  matrix.premultiply(mesh.matrixWorld);
  return targets.get(g).map(({point,u,v})=>({offset:point.clone().applyMatrix4(matrix).sub(hub),u,v}));
}

export function createSpray(root){
  const count=144, g=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(new Float32Array(count*3),3);
  const flights=new THREE.BufferAttribute(new Float32Array(count*4),4);
  g.setAttribute('position',positions);
  g.setAttribute('flight',flights);
  const uniforms={seconds:{value:1},light:{value:1}};
  const spray=new THREE.Points(g,new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float seconds;
      attribute vec4 flight;
      varying float opacity;
      void main(){
        float t=seconds-flight.w;
        vec3 p=position+flight.xyz*t;
        p.y-=4.9*t*t;
        vec4 eye=viewMatrix*vec4(p,1.);
        if(t<0. || t>.21 || p.y<position.y-.005 || cameraPosition.y<0. || projectionMatrix[2][3]==0.){
          gl_Position=vec4(2.,2.,2.,1.);
          gl_PointSize=1.;
          return;
        }
        opacity=(1.-smoothstep(.06,.205,t))*(1.-smoothstep(3.,8.,-eye.z));
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(6.2*projectionMatrix[1][1]/max(.5,-eye.z),1.4,6.);
      }
    `,
    fragmentShader:`
      varying float opacity;
      uniform float light;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float mask=1.-smoothstep(.05,1.,dot(d,d));
        gl_FragColor=vec4(vec3(.69,.82,.89)*(.12+light),.67*mask*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  spray.name='雨珠 · 池上';
  spray.frustumCulled=false;
  spray.renderOrder=1290;
  spray.visible=false;
  root.add(spray);
  let slot=0,last=-1;
  return {
    emit(x,y,z,t,power){
      for(let i=0;i<4;i++){
        const a=i*1.57+Math.random(),speed=.19+.34*Math.random();
        positions.setXYZ(slot,x,y+.004,z);
        flights.setXYZW(slot,Math.cos(a)*speed,(.56+.53*Math.random())*power,Math.sin(a)*speed,t+1);
        slot=(slot+1)%count;
      }
      last=t;
      positions.needsUpdate=flights.needsUpdate=true;
    },
    update(t,light){
      uniforms.seconds.value=t+1;
      uniforms.light.value=light;
      spray.visible=t-last<.22;
    }
  };
}
