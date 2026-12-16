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
  const button=$('.q-order'), options=$('.q-options'), play=$('.q-play'), slider=$('.q-seek');
  const times=root.querySelectorAll('time');
  const inView=()=>!root.hidden&&root.dataset.mode==='listen';
  let order='sequence',index=0,loaded=-1,position=0,state='paused',finished=false;
  let history=[],ahead=[],bag=[],revision=0,fadeTimer,gain,fadeFrame;
  let idleTimer,dragging=false,request,objectUrl;
  // Store the last audible level. Muting is local to this visit.
  const levelKey='garden.qin.volume';
  const controls=[];
  let level=100,previousLevel=100,opened=null;
  try{
    const saved=Number(localStorage.getItem(levelKey));
    if(Number.isInteger(saved)&&saved>0&&saved<=100)level=previousLevel=saved;
  }catch{}
  const speaker=`<svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">
    <path d="M3 10h5l6-5v18l-6-5H3Z"/><path class="q-sound" d="M18 10q4 4 0 8"/><path class="q-loud" d="M21 6q8 8 0 16"/><path class="q-silent" d="m18 11 7 7m0-7-7 7"/>
  </svg>`;
  function syncLevel(){
    for(const {wrap,trigger,mute,range,value} of controls){
      wrap.dataset.level=level===0?'off':level<50?'low':'high';
      trigger.title='琴曲音量 '+level+'%';
      trigger.setAttribute('aria-label',trigger.title);
      mute.title=level?'静音':'恢复声音';
      mute.setAttribute('aria-label',mute.title);
      range.value=level;
      range.setAttribute('aria-valuetext',level+'%');
      range.style.setProperty('--progress',level+'%');
      value.textContent=level+'%';
    }
  }
  function setLevel(n){
    level=n;
    if(n>0){
      previousLevel=n;
      try{localStorage.setItem(levelKey,String(n))}catch{}
    }
    if(state==='playing')ramp(level/100,.035);
    syncLevel();
  }
  function closeLevel(){
    if(!opened)return;
    opened.panel.hidden=true;
    opened.trigger.setAttribute('aria-expanded','false');
    opened=null;
    wake();
  }
  function addVolume(before,id){
    const wrap=document.createElement('div');
    wrap.className='q-level';
    wrap.innerHTML=`<button type="button" class="q-volume" aria-expanded="false" aria-controls="level-${id}">${speaker}</button>
      <div class="q-level-panel" id="level-${id}" role="group" aria-label="琴曲音量" hidden>
        <button type="button" class="q-mute">${speaker}</button>
        <input type="range" min="0" max="100" step="1" aria-label="琴曲音量">
        <span class="q-percent"></span>
      </div>`;
    before.before(wrap);
    const trigger=wrap.querySelector('.q-volume'),panel=wrap.querySelector('.q-level-panel');
    const mute=wrap.querySelector('.q-mute'),range=wrap.querySelector('input');
    const item={wrap,trigger,panel,mute,range,value:wrap.querySelector('.q-percent')};
    controls.push(item);
    trigger.onclick=()=>{
      const show=opened!==item;
      closeLevel();
      if(!show)return;
      menu(false);
      opened=item;
      trigger.setAttribute('aria-expanded','true');
      panel.hidden=false;
      range.focus({preventScroll:true});
      wake();
    };
    mute.onclick=()=>setLevel(level?0:previousLevel);
    range.oninput=()=>setLevel(range.valueAsNumber);
    syncLevel();
  }
  addVolume($('.q-order-wrap'),'player');
  addVolume(document.querySelector('#qin-end'),'garden');
  for(const name of ['pointerdown','focusin']){
    document.addEventListener(name,e=>{
      if(opened&&!opened.wrap.contains(e.target))closeLevel();
    },true);
  }
  window.addEventListener('keydown',e=>{
    if(opened && e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      const trigger=opened.trigger;
      closeLevel();trigger.focus({preventScroll:true});
    }else if(e.target.closest?.('.q-level') && (e.key.startsWith('Arrow') || e.code==='Space' || e.key==='Enter')){
      // Let the native slider and buttons handle their keys without moving the avatar.
      e.stopImmediatePropagation();
    }
  },true);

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
    if(!inView()||state!=='playing'||opened||dragging||!options.hidden||!$('aside').hidden)return;
    idleTimer=setTimeout(()=>{
      if(inView()&&state==='playing')root.classList.add('q-idle');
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
    const loading=state==='loading',playing=state==='playing';
    play.title=loading?'正在加载琴曲，点击取消':playing?'暂停':'播放';
    play.setAttribute('aria-label',play.title);
    play.classList.toggle('loading',loading);
    play.classList.toggle('playing',playing);
    if(inView()){
      $('.q-meta strong').textContent=tracks[index].title;
      $('.q-credit').textContent=tracks[index].credit;
      $('.q-info').textContent=loading?'正在载入琴曲…':'';
      progress();
    }
    onPlaying(playing,loading||playing||loaded!==-1,tracks[index].title,loading);
  }
  function connect(){
    if(gain||tracks.some(t=>new URL(t.url,document.baseURI).origin!==location.origin))return;
    try{
      const ctx=audio.context;
      const bus=ctx.createGain();
      ctx.createMediaElementSource(media).connect(bus).connect(ctx.destination);
      gain=bus.gain;
      // A pause or track change before the first play can mute the element.
      // Once connected, let the Web Audio gain alone control the fade.
      media.volume=1;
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
    const gradual=fade&&state==='playing'&&!media.paused&&!media.ended;
    state='paused';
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
  async function start(){
    if(state!=='paused')return;
    if(finished){index=0;position=0;loaded=-1;finished=false;}
    const token=++revision;
    const awake=audio.wake().catch(()=>false);
    connect();
    state='loading';
    render();wake();
    try{
      if(loaded!==index){
        ramp(0,0);
        releaseSource();
        const {url}=tracks[index];
        // Static preview servers can ignore Range and seek back to zero.
        // Keep only the current built-in track as a seekable local blob.
        if(url.startsWith('./assets/qin/')){
          request=new AbortController();
          const response=await fetch(url,{signal:request.signal,priority:'high'});
          if(!response.ok)throw Error('Recording '+response.status);
          const data=await response.blob();
          if(token!==revision)return;
          objectUrl=URL.createObjectURL(data);
        }
        media.src=objectUrl||url;
        loaded=index;
        if(position)media.currentTime=position;
      }
      if(gain && !(await awake))throw Error('Audio context unavailable');
      if(token!==revision)return;
      if(media.paused)ramp(0,0);
      await media.play();
      if(token!==revision)return;
      state='playing';
      ramp(level/100,.25);
      render();wake();
    }catch{
      if(token!==revision)return;
      loaded=-1;
      pause();releaseSource();
      if(inView())$('.q-info').textContent='琴音未能载入，请再试一次';
    }
  }
  function change(delta,automatic=false){
    const resume=state!=='paused';
    const next=nextIndex(delta,automatic);
    revision++;request?.abort();state='paused';finished=false;
    ramp(0,0);media.pause();
    index=next;position=0;
    if(loaded===index)media.currentTime=0;
    else{loaded=-1;releaseSource();}
    if(resume)start();
    else render();
  }
  function toggle(){
    if(state!=='paused')pause({fade:true});else start();
  }
  media.onended=()=>{
    if(state!=='playing'||!media.ended)return;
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
  return {toggle,pause,change,wake,render,addVolume,
    get title(){return tracks[index].title},
    dismissMenu(){
      if(options.hidden)return false;
      menu(false);button.focus({preventScroll:true});return true;
    },
    leave(){closeLevel();dragging=false;menu(false);clearTimeout(idleTimer);}
  };
}
