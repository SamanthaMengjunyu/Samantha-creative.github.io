// Keep one media element across tracks and camera changes. The garden and the
// playable strings have separate audio paths and don't follow the music fade.
const orders = {
  sequence: ['顺序播放','M3 5h11M3 12h11M3 19h11M18 5v14m-3-3 3 3 3-3'],
  shuffle: ['随机播放','M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3'],
  repeat: ['列表循环','M17 3l3 3-3 3M20 6H8a5 5 0 0 0-5 5v2m4 8-3-3 3-3M4 18h12a5 5 0 0 0 5-5v-2'],
  single: ['单曲循环','M17 3l3 3-3 3M20 6H8a5 5 0 0 0-5 5v2m4 8-3-3 3-3M4 18h12a5 5 0 0 0 5-5v-2M11 11l1.5-1v4'],
};
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const storageKey='garden.qin.order';

export function createListening(audio,root,onPlaying){
  const tracks=[
    ['阳关三叠','yangguan',350,2013],['流水','liushui',493,2006],
    ['酒狂','jiukuang',155,2006],['醉渔唱晚','zuiyu',287,2013],['佩兰','peilan',491,2006]
  ].map(([title,id,duration,year])=>({title,url:'./assets/qin/'+id+'.mp3',duration,credit:'Charlie Huang · '+year}));
  if(audio.settings.source)tracks.push({title:audio.settings.title,url:audio.settings.source,duration:0,credit:'音源与许可'});

  const $=s=>root.querySelector(s), media=new Audio();
  media.preload='none';
  const button=$('.q-order'), options=$('.q-options'), play=$('.q-play'), slider=$('input');
  const times=root.querySelectorAll('time');
  const inView=()=>!root.hidden&&root.dataset.mode==='listen';
  let order='sequence',index=0,loaded=-1,position=0,playing=false,finished=false;
  let history=[],ahead=[],bag=[],revision=0,fadeTimer,gain,fadeFrame;
  let idleTimer,dragging=false,request,objectUrl;
  function refill(){
    bag=tracks.map((_,i)=>i).filter(i=>i!==index);
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
  }
  function nextIndex(delta,automatic){
    if(order==='single'&&automatic)return index;
    if(order!=='shuffle')return (index+delta+tracks.length)%tracks.length;
    if(delta<0&&history.length){
      ahead.push(index);
      return history.pop();
    }
    if(!bag.length&&!ahead.length)refill();
    history.push(index);
    if(history.length>100)history.shift();
    return ahead.pop()??bag.pop()??index;
  }
  function orderLabel(value){
    const [label,path]=orders[value];
    return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>${label}`;
  }
  function setOrder(value){
    order=value;history=[];ahead=[];refill();
    button.innerHTML=orderLabel(value);
    button.setAttribute('aria-label','播放方式，'+orders[value][0]);
    for(const b of options.children)b.setAttribute('aria-pressed',String(b.dataset.order===value));
  }
  function menu(show){
    options.hidden=!show;
    button.setAttribute('aria-expanded',String(show));
    wake();
  }
  button.onclick=()=>menu(options.hidden);
  for(const value of Object.keys(orders)){
    const b=document.createElement('button');
    b.innerHTML=orderLabel(value);b.dataset.order=value;
    b.onclick=()=>{
      setOrder(value);
      try{localStorage.setItem(storageKey,value);}catch{}
      menu(false);button.focus({preventScroll:true});
    };
    options.append(b);
  }
  try{
    const saved=localStorage.getItem(storageKey);
    if(Object.hasOwn(orders,saved))order=saved;
  }catch{}
  setOrder(order);

  // While hidden, the first tap only restores the controls. Don't transfer it
  // to a string, a candle or the button previously underneath the pointer.
  function wake(){
    clearTimeout(idleTimer);
    if(root.classList.contains('q-idle')){root.classList.remove('q-idle');progress();}
    if(!inView()||!playing||dragging||!options.hidden||!$('aside').hidden)return;
    idleTimer=setTimeout(()=>{
      if(inView()&&playing)root.classList.add('q-idle');
    },4000);
  }
  root.addEventListener('pointerdown',e=>{
    if(!inView())return;
    const asleep=root.classList.contains('q-idle');
    if(!options.hidden&&!e.target.closest('.q-order-wrap'))menu(false);
    wake();
    if(asleep){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  root.addEventListener('pointermove',()=>{if(inView())wake();},{passive:true});
  root.addEventListener('focusin',()=>{if(inView())wake();});
  slider.addEventListener('pointerdown',()=>{dragging=true;wake();});
  function release(){if(dragging){dragging=false;wake();}}
  for(const name of ['pointerup','pointercancel','blur'])window.addEventListener(name,release);

  function progress(){
    if(!inView()||root.classList.contains('q-idle'))return;
    const end=loaded===index&&Number.isFinite(media.duration)?media.duration:tracks[index].duration;
    const t=loaded===index?media.currentTime:position;
    times[0].textContent=stamp(Math.min(t,end));
    times[1].textContent=stamp(end);
    slider.max=end||1;slider.value=t;
    slider.style.setProperty('--progress',(100*Number(slider.value)/Number(slider.max)).toFixed(2)+'%');
  }
  function render(){
    if(inView()){
      $('.q-meta strong').textContent=tracks[index].title;
      $('.q-credit').textContent=tracks[index].credit;
      play.setAttribute('aria-label',playing?'暂停':'播放');
      play.classList.toggle('playing',playing);
      progress();
    }
    onPlaying(playing,playing||loaded!==-1,tracks[index].title);
  }
  function connect(){
    if(gain||tracks.some(t=>new URL(t.url,document.baseURI).origin!==location.origin))return;
    try{
      const ctx=audio.context;
      const bus=ctx.createGain();
      ctx.createMediaElementSource(media).connect(bus).connect(ctx.destination);
      gain=bus.gain;
    }catch{/* Older browsers can still ramp the element volume. */}
  }
  function ramp(to,seconds){
    clearTimeout(fadeTimer);cancelAnimationFrame(fadeFrame);
    if(gain){
      const now=audio.context.currentTime,from=gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(from,now);
      if(seconds)gain.linearRampToValueAtTime(to,now+seconds);
      else gain.setValueAtTime(to,now);
    }else if(seconds){
      const start=performance.now(),from=media.volume;
      const step=()=>{
        const k=Math.min(1,(performance.now()-start)/(seconds*1000));
        media.volume=from+(to-from)*k;
        if(k<1)fadeFrame=requestAnimationFrame(step);
      };
      step();
    }else media.volume=to;
  }
  function pause({reset=false,fade=false}={}){
    revision++;request?.abort();
    const gradual=fade&&playing&&!media.paused&&!media.ended;
    playing=false;
    ramp(0,gradual ? .78 : 0);
    if(reset){position=0;index=0;loaded=-1;finished=false;setOrder(order);}
    const settle=()=>{
      media.pause();
      if(reset)releaseSource();
    };
    if(gradual)fadeTimer=setTimeout(settle,800);
    else settle();
    render();wake();
  }
  function releaseSource(){
    if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
    if(media.hasAttribute('src')){media.removeAttribute('src');media.load();}
  }
  async function start(automatic=false){
    if(playing)return;
    if(finished){index=0;position=0;loaded=-1;finished=false;}
    if(inView())$('.q-info').textContent='';
    const token=++revision;
    audio.wake().catch(()=>{});
    connect();
    playing=true;
    render();
    if(!automatic)wake();
    try{
      if(loaded!==index){
        ramp(0,0);
        releaseSource();
        const {url}=tracks[index];
        // Static preview servers can ignore Range and seek back to zero.
        // Keep only the current built-in track as a seekable local blob.
        if(url.startsWith('./assets/qin/')){
          request=new AbortController();
          const response=await fetch(url,{signal:request.signal});
          if(!response.ok)throw Error('Recording '+response.status);
          const data=await response.blob();
          if(token!==revision)return;
          objectUrl=URL.createObjectURL(data);
        }
        media.src=objectUrl||url;
        loaded=index;
        if(position)media.currentTime=position;
      }
      if(media.paused)ramp(0,0);
      ramp(1,.25);
      await media.play();
    }catch{
      if(token!==revision)return;
      pause();
      if(inView())$('.q-info').textContent='琴音未能载入，请再试一次';
    }
  }
  function change(delta,automatic=false){
    const resume=playing;
    const next=nextIndex(delta,automatic);
    revision++;request?.abort();playing=false;finished=false;
    ramp(0,0);media.pause();
    index=next;position=0;
    if(loaded===index)media.currentTime=0;
    else{loaded=-1;releaseSource();}
    if(resume)start(automatic);
    else render();
  }
  function toggle(){
    if(playing)pause({fade:true});else start();
  }
  media.onended=()=>{
    if(!playing||!media.ended)return;
    if(order==='sequence'&&index===tracks.length-1){
      finished=true;pause();
    }else change(1,true);
  };
  media.ontimeupdate=media.onloadedmetadata=progress;
  slider.oninput=()=>{
    position=Number(slider.value);finished=false;
    if(loaded===index)media.currentTime=position;
    progress();
  };
  play.onclick=toggle;
  return {toggle,pause,change,wake,render,
    get title(){return tracks[index].title},
    dismissMenu(){
      if(options.hidden)return false;
      menu(false);button.focus({preventScroll:true});return true;
    },
    leave(){dragging=false;menu(false);clearTimeout(idleTimer);}
  };
}
