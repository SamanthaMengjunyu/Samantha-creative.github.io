import * as T from './vendor/three/build/three.module.min.js';
import {gardenPlan} from './garden-plan.mjs';
import {ricePaper} from './garden-wash.mjs';

// Render independently while the main context uploads textures and compiles
// the garden's shaders. A single triangle batch and a single line batch.
export function buildGarden(canvas,initial,report){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,powerPreference:'low-power'});
  const paper=ricePaper(renderer,initial.reduced,report);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-10,10,7,-7,.1,80);
  const phase={value:0},clock={value:0};
  const plan=gardenPlan(initial.markEntry);
  for(const wire of [false,true]){
    const geometry=new T.BufferGeometry();
    const packed=new T.InterleavedBuffer(new Float32Array(wire?plan.lines:plan.faces),7);
    geometry.setAttribute('position',new T.InterleavedBufferAttribute(packed,3,0));
    geometry.setAttribute('birth',new T.InterleavedBufferAttribute(packed,1,3));
    geometry.setAttribute('ink',new T.InterleavedBufferAttribute(packed,3,4));
    const material=new T.ShaderMaterial({
      uniforms:{phase,clock},side:T.DoubleSide,transparent:wire,depthWrite:!wire,
      polygonOffset:!wire,polygonOffsetFactor:1,polygonOffsetUnits:1,
      vertexShader:`
        attribute float birth;
        attribute vec3 ink;
        uniform float phase,clock;
        varying vec3 tint;
        varying vec2 plane;
        varying float opacity;
        void main(){
          float t=smoothstep(0.,.115,phase-birth);
          vec3 p=vec3(position.x,position.z,-position.y);
          p.y-=(1.-t)*(birth<.22?.74:1.08);
          plane=position.xy;
          opacity=birth<0.?-1.:t;
          float light=sin(clock*1.25+position.x*.84-position.y*.46);
          tint=mix(ink,vec3(1.,.83,.5),sin(3.14159*t)*${wire?'1.0':'.36'});
          if(birth>0.&&position.z<0.)tint+=.027*light;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec3 tint;
        varying vec2 plane;
        varying float opacity;
        void main(){
          float alpha=opacity;
          if(alpha<0.)alpha=.20*(1.-smoothstep(6.,11.,length(plane)));
          if(alpha<.02)discard;
          gl_FragColor=vec4(tint,alpha);
        }`
    });
    const model=wire?new T.LineSegments(geometry,material):new T.Mesh(geometry,material);
    model.frustumCulled=false;
    scene.add(model);
  }
  const reduced=initial.reduced;
  let goal=0,current=0,previous=performance.now(),shown=-1,frame,stopped=false;
  let opening=false;
  function change({width,height,ratio,progress,reveal}){
    if(reveal)opening=true;
    if(width&&height){
      renderer.setSize(Math.round(width*ratio),Math.round(height*ratio),false);
      paper.resize(width,height,ratio);
      const half=Math.max(8.65,9.55*height/width);
      camera.top=half;camera.bottom=-half;
      camera.right=half*width/height;camera.left=-camera.right;
      camera.updateProjectionMatrix();
    }
    if(progress!==undefined)goal=Math.max(goal,progress);
  }
  function draw(now){
    if(stopped)return;
    const dt=Math.max(0,Math.min(.09,(now-previous)/1000));
    previous=now;
    current=reduced?goal:Math.min(current+dt*(goal===1?2:.58),T.MathUtils.damp(current,goal,9,dt));
    if(goal-current<.002)current=goal;
    phase.value=reduced?1:.04+.96*current;
    clock.value+=reduced?0:dt;
    const turn=.51+.06*Math.sin(clock.value*.33);
    camera.position.set(22*Math.sin(turn),13,22*Math.cos(turn));
    camera.lookAt(0,1.73,.5);
    const finished=paper.draw(scene,camera,dt,current,opening);
    const percent=Math.floor(current*100);
    if(shown!==percent){shown=percent;report(percent)}
    if(finished)report('revealed');
    else frame=requestAnimationFrame(draw);
  }
  change(initial);
  frame=requestAnimationFrame(draw);
  return {change,dispose(){
    stopped=true;cancelAnimationFrame(frame);
    for(const m of scene.children){m.geometry.dispose();m.material.dispose()}
    paper.dispose();renderer.dispose();renderer.forceContextLoss();
  }};
}

if(typeof document==='undefined'){
  let map;
  self.onmessage=({data})=>{
    if(data.canvas)map=buildGarden(data.canvas,data,p=>self.postMessage(p));
    else if(data.dispose){map?.dispose();self.close()}
    else map?.change(data);
  };
}
