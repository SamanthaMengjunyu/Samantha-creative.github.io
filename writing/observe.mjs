import * as T from 'three';

// The desk stays in its writing layout. Only the things within reach from
// the chair are interactive here, and the guqin is a listening control.
export function createObservation({stage,objects,holder,ui,act,resume,wake}){
  const layer=document.createElement('div');
  layer.className='hotspots desk-objects';
  layer.setAttribute('aria-label','案上物件');
  layer.hidden=true;
  stage.insertBefore(layer,stage.querySelector('.w-chrome'));
  const points={
    scroll:[-.43,1.166,-1.38,'展卷'],
    brush:[-.938,1.24,-1.423,'提笔'],
    qin:[-.749,1.187,-1.58,'播放琴曲'],
    inkstone:[-1.071,1.163,-1.772,'观砚'],
    candle:[-1.483,1.205,-1.45,'点烛']
  };
  const marks=new Map();
  const camera=new T.PerspectiveCamera(),ray=new T.Raycaster(),mouse=new T.Vector2();
  const props=objects.filter(o=>o.userData.interact in points||o.userData.interact==='paper');
  props.push(...holder.tools);
  const keys=new Set();
  let yaw=0,pitch=0,drag=null,target='',enabled=false;
  function invoke(tag){
    if(!enabled||ui.panel.open||!tag)return;
    resetInput();
    wake();
    if(tag==='brush'||tag==='paper')resume();
    else if(marks.has(tag))act(tag);
  }
  for(const [tag,[x,y,z,label]] of Object.entries(points)){
    const button=document.createElement('button');
    button.dataset.object=tag;
    button.dataset.hint=button.textContent=label;
    button.onclick=()=>invoke(tag);
    layer.append(button);
    marks.set(tag,{button,anchor:new T.Vector3(x,y,z)});
  }
  function resetInput(){
    keys.clear();drag=null;target='';
    stage.classList.remove('panning');
  }
  window.addEventListener('blur',resetInput);
  window.addEventListener('keyup',e=>keys.delete(e.code));
  const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
  function key(e){
    if(!enabled||e.ctrlKey||e.metaKey||e.altKey)return;
    if(arrows.includes(e.code)){
      e.preventDefault();keys.add(e.code);wake();
    }else if(e.code==='KeyE'&&!e.repeat){
      e.preventDefault();invoke(target);
    }
  }
  function turn(dx,dy){
    yaw=T.MathUtils.clamp(yaw+dx,-1.48,1.48);
    pitch=T.MathUtils.clamp(pitch+dy,-.68,.46);
  }
  stage.addEventListener('pointerdown',e=>{
    if(!enabled||drag||e.button!==0)return;
    const marker=layer.contains(e.target);
    if(!marker&&e.target!==stage)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,marker};
    if(!marker)stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    // A drag starting on a marker must not activate its button on release.
    if(!drag.moved&&drag.marker)stage.setPointerCapture(e.pointerId);
    drag.moved=true;
    stage.classList.add('panning');
    drag.x=e.clientX;drag.y=e.clientY;
    const scale=T.MathUtils.clamp(2.2/innerHeight,.002,.0045);
    turn(dx*scale,-dy*scale);
  });
  stage.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const tapped=!drag.marker&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5;
    drag=null;stage.classList.remove('panning');
    if(!enabled||!tapped)return;
    mouse.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);
    ray.setFromCamera(mouse,camera);
    const hit=ray.intersectObjects(props,false).find(h=>h.object.visible);
    if(hit)invoke(hit.object.userData.interact);
  });
  stage.addEventListener('pointercancel',resetInput);
  stage.addEventListener('lostpointercapture',e=>{if(e.target===stage&&drag?.id===e.pointerId)resetInput()});
  const v=new T.Vector3();
  function update(cam,playing){
    if(!enabled||ui.panel.open)return;
    // The garden restores its own projection after drawing the frame.
    camera.copy(cam,false);
    target='';
    let nearest=.29;
    for(const [tag,{anchor,button}] of marks){
      if(tag==='qin'||tag==='candle'){
        const label=tag==='qin'?(playing?'暂停琴曲':'播放琴曲'):document.getElementById('desk-light').textContent;
        if(button.dataset.hint!==label)button.dataset.hint=button.textContent=label;
      }
      v.copy(anchor).project(cam);
      const x=Math.round((v.x+1)*innerWidth/2),y=Math.round((1-v.y)*innerHeight/2);
      const bottom=Math.abs(x-innerWidth/2)<85?82:24;
      button.hidden=Math.abs(v.z)>1||x<23||x>innerWidth-23||y<74||y>innerHeight-bottom;
      if(button.hidden)continue;
      button.style.transform='translate('+x+'px,'+y+'px)';
      const d=button.matches(':hover,:focus-visible')?-1:Math.hypot(v.x*cam.aspect,v.y);
      if(d<nearest){nearest=d;target=tag}
    }
    for(const [tag,{button}] of marks)button.classList.toggle('target',tag===target&&!drag);
  }
  function step(amount,dt){
    // Keep the last orientation through the return arc, then centre the next look.
    if(amount===0)yaw=pitch=0;
    const on=amount===1;
    if(enabled!==on){
      enabled=on;layer.hidden=!on;
      resetInput();
    }
    if(!enabled||ui.panel.open)return;
    const speed=1.15*Math.min(.06,dt);
    turn((keys.has('ArrowLeft')-keys.has('ArrowRight'))*speed,
         (keys.has('ArrowUp')-keys.has('ArrowDown'))*speed);
  }
  return {key,step,update,get yaw(){return yaw},get pitch(){return pitch}};
}
