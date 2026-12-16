const size=()=>({width:innerWidth,height:innerHeight,ratio:Math.min(devicePixelRatio||1,1.65)});
const tick=()=>new Promise(done=>requestAnimationFrame(done));

export function showPlan(ui,reduced,markEntry){
  const overlay=ui.welcome;
  const amount=overlay.querySelector('output');
  let canvas=overlay.querySelector('canvas'),worker,map,finished=false,closed=false;
  let value=0,last=-1,complete,assembled,revealed;
  const revealedFrame=new Promise(resolve=>revealed=resolve);
  const done=new Promise(resolve=>complete=resolve);
  const built=new Promise(resolve=>assembled=resolve);
  function frame(percent){
    if(closed)return;
    overlay.classList.add('started');
    report(percent);
  }
  function report(percent){
    if(closed)return;
    if(percent==='revealed'){revealed();return}
    if(typeof percent==='string'){overlay.classList.add(percent);return}
    if(percent<=last)return;
    last=percent;
    const title=percent<25?'铺地开池':percent<48?'叠石筑墙':percent<63?'立柱穿廊':
      percent<84?'铺瓦合脊':percent<96?'点染荷塘':'庭院将成';
    if(title!==ui.status.textContent)ui.status.textContent=title;
    amount.textContent=percent+'%';
    overlay.style.setProperty('--built',percent+'%');
    if(percent>=87)assembled();
    if(percent===100)complete();
  }
  function send(data){
    if(worker)worker.postMessage(data);
    else map?.change(data);
  }
  const resize=()=>send(size());
  async function local(){
    if(closed)return;
    if(worker){
      worker.terminate();worker=null;
      const fresh=canvas.cloneNode();
      canvas.replaceWith(fresh);canvas=fresh;
    }
    try{
      const {buildGarden}=await import('./garden-build.mjs');
      if(!closed)map=buildGarden(canvas,{...size(),reduced,markEntry,progress:value},frame);
    }catch{
      // A device with only one usable WebGL context keeps the text and rule.
      report('lettering-fallback');assembled();complete();revealed();
    }
  }
  overlay.classList.add('building');
  report(0);
  window.addEventListener('resize',resize);
  try{
    if(!canvas.transferControlToOffscreen)throw new Error('Main thread canvas');
    worker=new Worker(new URL('./garden-build.mjs',import.meta.url),{type:'module'});
    worker.onerror=e=>{e.preventDefault();local()};
    worker.onmessage=e=>frame(e.data);
    const offscreen=canvas.transferControlToOffscreen();
    worker.postMessage({canvas:offscreen,...size(),reduced,markEntry},[offscreen]);
  }catch{local()}
  function progress(next){
    if(closed||next<=value)return;
    value=next;send({progress:value});
    // Downloads can advance before the worker and its imports have arrived.
    if(!overlay.classList.contains('started'))report(Math.floor(value*100));
  }
  function dispose(){
    closed=true;
    window.removeEventListener('resize',resize);
    worker?.terminate();map?.dispose();
    canvas.replaceWith(canvas.cloneNode());
    overlay.classList.remove('building','started','revealing','lettering-fallback','signed');
  }
  return {progress,dispose,async prepare(){
    progress(.94);
    // Present the model before shader compilation monopolises the main thread.
    // Slow networks have already reached this point while loading the packs.
    if(!reduced)await Promise.race([built,new Promise(r=>setTimeout(r,1800))]);
    await tick();
  },async reveal(){
    if(finished)return;
    finished=true;
    // The garden has submitted its first complete frame behind the plan.
    progress(1);
    if(!reduced)await Promise.race([done,new Promise(r=>setTimeout(r,650))]);
    report(100);
    await tick();
    if(!reduced){
      send({reveal:true});
      await Promise.race([revealedFrame,new Promise(r=>setTimeout(r,4900))]);
    }
    overlay.hidden=true;
    dispose();
  }};
}
