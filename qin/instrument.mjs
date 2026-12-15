import {Vector3,Raycaster} from 'three';

// Measurements of the straight, playable span of Hit_qin010, in world metres.
// The strings fan out toward the right bridge and rise slightly above the board.
const span=[[-.302,1.1863,.01173],[-.85588,1.18718,.01287],[-1.389,1.1886,.01425]];
const seat=new Vector3(-.86,1.61,-2.23);
const vec=new Vector3();
export function instrument(root,reduced){
  const wires=Array.from({length:7},(_,i)=>({
    points:span.map(([x,y,gap])=>new Vector3(x,y,-1.847+(3-i)*gap)),
    flash:-Infinity, line:root.querySelectorAll('.q-wire')[i]
  }));
  const extraRadius={value:0},pearls=[],displacement=new Float32Array(7);
  let candles=[],camera,blend=0,lastTime=0,width=0,height=0,ready=false;
  const ray=new Raycaster();
  function attach(objects){
    candles=objects.filter(o=>o.userData.interact==='candle');
    const qin=objects.filter(o=>o.userData.interact==='qin');
    const marks=qin.find(o=>o.material.name.includes('琴徽'));
    if(marks){
      // Each shell in this export is one disconnected group of vertices.
      const pos=marks.geometry.attributes.position;
      const pts=Array.from({length:pos.count},(_,i)=>new Vector3().fromBufferAttribute(pos,i).applyMatrix4(marks.matrixWorld));
      pts.sort((a,b)=>a.x-b.x);
      for(let i=0;i<13;i++){
        const group=pts.slice(i*pts.length/13,(i+1)*pts.length/13);
        pearls.push(group.reduce((v,p)=>v.add(p),new Vector3()).divideScalar(group.length));
      }
    }
    const mesh=qin.find(o=>o.material.name.includes('琴弦'));
    if(!mesh)return;
    const m=mesh.material,before=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'/vibrating-strings';
    m.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      shader.uniforms.qinMotion={value:displacement};
      shader.uniforms.qinRadius=extraRadius;
      shader.vertexShader='uniform float qinRadius, qinMotion[7];\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 pQin=(modelMatrix*vec4(position,1.)).xyz;
        float uQin=clamp((-.285-pQin.x)/1.115,0.,1.);
        float gapQin=mix(.0117,.01425,uQin);
        int iQin=int(clamp(floor(3.5-(pQin.z+1.847)/gapQin),0.,6.));
        float dQin=qinMotion[iQin]*sin(3.141593*uQin)*step(1.184,pQin.y);
        // Prevent subpixel strands from breaking into dashes on a small display.
        vec3 silkQin=normalize(mat3(modelMatrix)*normal)*qinRadius*step(1.184,pQin.y);
        transformed+=inverse(mat3(modelMatrix))*(silkQin+vec3(0.,.26*dQin,dQin));
      `);
    };
  }
  function project(p){
    vec.copy(p).project(camera);
    return {x:(1+vec.x)*width/2,y:(1-vec.y)*height/2};
  }
  function layout(){
    width=root.clientWidth;height=root.clientHeight;
    for(const wire of wires){
      wire.screen=wire.points.map(project);
      wire.line.setAttribute('points',wire.screen.map(p=>p.x+','+p.y).join(' '));
    }
    pearls.forEach((p,i)=>{
      const {x,y}=project(p),mark=root.querySelectorAll('.q-mark')[i];
      mark.style.left=x+'px';mark.style.top=y+'px';
      mark.hidden=x<9||x>width-9;
    });
    ready=true;
  }
  function frame(cam,now,lit){
    const open=!root.hidden;
    if(!open&&!blend)return;
    const dt=Math.min(80,now-lastTime);lastTime=now;
    blend=reduced?Number(open):Math.min(1,Math.max(0,blend+dt/(open?650:-480)));

    const k=blend*blend*(3-2*blend);
    extraRadius.value=k*Math.max(.0001,.45/innerHeight-.00027);
    cam.position.lerp(seat,k);
    const turn=Math.PI-cam.rotation.y;
    const compact=cam.aspect<1||innerHeight<520;
    cam.rotation.set(cam.rotation.x*(1-k)-(compact ? .616 : .568)*k,
      cam.rotation.y+k*Math.atan2(Math.sin(turn),Math.cos(turn)),0,'YXZ');
    cam.fov+=( (cam.aspect<1?62:59)-cam.fov)*k;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    if(blend<1)ready=false;
    else if(!ready||width!==innerWidth||height!==innerHeight){
      // Preserve the close-up projection for picking between render frames.
      camera=cam.clone();
      layout();
    }
    if(!reduced)wires.forEach((w,i)=>{
      const age=(now-w.flash)/1000;
      displacement[i]=age>=0&&age<.8 ? .0035*Math.sin(age*(51+3*i))*Math.exp(-6.4*age):0;
    });
    const b=root.querySelector('.q-light');
    if(b.getAttribute('aria-pressed')!==String(lit)){
      b.setAttribute('aria-pressed',String(lit));
      b.querySelector('span').textContent=lit?'熄烛':'点烛';
    }
  }
  function hit(x,y){
    if(!ready)return -1;
    let nearest=-1,best=Math.max(8,height*.013);
    wires.forEach(({screen:[a,b,c]},i)=>{
      if(x<a.x||x>c.x)return;
      const [l,r]=x<b.x?[a,b]:[b,c];
      const distance=Math.abs(y-l.y-(x-l.x)*(r.y-l.y)/(r.x-l.x));
      if(distance<best){best=distance;nearest=i;}
    });
    return nearest;
  }
  function isCandle(x,y){
    if(!ready)return false;
    ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera);
    return ray.intersectObjects(candles.filter(c=>c.visible),false).length>0;
  }
  return {attach,frame,hit,isCandle,wires,get moving(){return blend>0;}};
}
