import { createListening } from './listening.mjs?menu=2';
import { createStrings, songs } from './strings.mjs?desk=3';
import { instrument } from './instrument.mjs';
import { icon } from '../garden-icons.mjs';

const letters='ASDFGHJ';
const names='一二三四五六七';
const huiName=h=>['','一','二','三','四','五','六','七','八','九','十','十一','十二','十三'][h]+'徽';
const arrow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M15 5l-7 7 7 7"/></svg>';

export function createQin(audio,onPlaying,toggleCandle,reduced){
  const strings=createStrings(audio);
  const left='QWERTY',frets=[11,10,9,8,7,5];
  const right=['KeyU','KeyI','KeyO','KeyP','BracketLeft','BracketRight','Backslash'];
  const root=document.createElement('section');
  root.id='qin';
  root.hidden=true;
  root.tabIndex=-1;
  root.setAttribute('aria-label','琴亭 · 案上抚琴');
  root.innerHTML=`
    <header>
      <button class="q-light" title="切换琴案照明">
        <svg viewBox="0 0 36 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
          <path class="q-flame" d="M19 1c0 4 4 6 3 9-1 4-8 4-8 0 0-3 4-6 5-9Z"/>
          <path d="M18 12v4m-4 10V16h8v10m-8-8q4-1 5 2t3-1M5 26h26c-3 4-7 5-13 5S8 30 5 26Zm11 5v3l-6 3h16l-6-3v-3"/>
        </svg><span>点烛</span></button>
      <nav aria-label="弹奏方式"><button data-mode="listen">听曲</button><button data-mode="free" title="自由弹奏">抚琴</button><button data-mode="guide">跟弹</button></nav>
      <div><button class="q-help" aria-label="指法说明" aria-expanded="false">${icon('help')}</button>
      <button class="q-back" title="回到庭院，保留琴曲播放状态 Esc">${icon('stand')}回园</button>
      <button class="q-close" aria-label="退出抚琴" title="退出抚琴 Esc">${icon('close')}</button></div>
    </header>
    <aside hidden>
      <h2>指法小笺</h2>
      <dl>
        <dt>按弦</dt><dd>轻点琴徽选音，再点松开。也可按住 <b>Q W E R T Y</b> 选徽位，松手回到原位。</dd>
        <dt>拨弦</dt><dd>点弦发声，纵划扫弦，沿弦拖动滑音。键盘可用 <b>A S D F G H J</b>、数字 <b>1–7</b> 或 <b>U I O P [ ] ＼</b>。</dd>
        <dt>泛音</dt><dd>点「泛音」切换轻触，默认七徽。按住 <b>Shift</b> 临时按七徽。</dd>
        <dt>听曲</dt><dd>点播放方式切换顺序、随机或循环。播放中按 <b>Esc</b> 返回庭院，琴声会继续。空格止音或暂停。</dd>
      </dl>
    </aside>
    <svg class="q-trace" aria-hidden="true">${[...letters].map(()=>'<polyline class="q-wire"/>').join('')}</svg>
    <div class="q-marks">${Array.from({length:13},(_,i)=>`<button class="q-mark" aria-label="${i+1}徽" title="${i+1}徽"></button>`).join('')}</div>
    <div class="q-dock">
      <div class="q-meta">
        <button class="q-prev" aria-label="上一曲">${arrow}</button>
        <strong></strong>
        <button class="q-next" aria-label="下一曲">${arrow}</button>
        <a class="q-credit" href="./assets/qin/credits.txt" target="_blank" rel="noopener" title="音源与许可"></a>
        <span class="q-phrase"></span><button class="q-demo">示范</button><button class="q-reset">重练</button>
      </div>
      <div class="q-listen"><button class="q-play" aria-label="播放">${icon('playback')}</button><time>0:00</time>
        <input type="range" min="0" max="1" step=".01" value="0" aria-label="琴曲进度"><time>0:00</time>
        <div class="q-order-wrap">
          <button class="q-order" aria-expanded="false" aria-controls="qin-orders"></button>
          <div class="q-options" id="qin-orders" role="group" aria-label="播放方式" hidden></div>
        </div></div>
      <div class="q-info" role="status"></div>
      <div class="q-hands">
        <div class="q-left"><span>左手</span>
          <button class="q-clear">散音</button>
          ${frets.map((h,i)=>`<button data-hui="${h}" aria-label="${huiName(h)} ${left[i]}">${huiName(h)}<small>${left[i]}</small></button>`).join('')}
          <button class="q-harm">泛音</button>
        </div>
        <div class="q-right"><span>右手</span>
          ${[...letters].map((c,i)=>`<button class="q-string" aria-label="${names[i]}弦 ${c}" aria-keyshortcuts="${c} ${i+1}">${names[i]}<small>${c}</small></button>`).join('')}
          <button class="q-hush">止音</button>
        </div>
      </div>
    </div>`;
  document.getElementById('garden').append(root);
  const $=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)];
  const model=instrument(root,reduced);
  const rows=all('.q-string'),modes=all('[data-mode]'),marks=all('.q-mark'),fretsUI=all('[data-hui]');
  const info=$('.q-info'),listening=createListening(audio,root,onPlaying);
  const contacts=new Map(),held=new Map(),timers=[];
  let selected=0,harmonic=false,shift=false;
  let mode='free',track=0,step=0,misses=0,demonstrating=false,started=0,frame=0,cursor=0,revision=0;
  const song=()=>songs[track];
  function fingering(){
    return {hui:[...held.values()].at(-1)|| (shift?7:selected) || (harmonic?7:0),harmonic};
  }
  function refresh(){
    const {hui}=fingering();
    $('.q-harm').setAttribute('aria-pressed',String(harmonic));
    $('.q-clear').setAttribute('aria-pressed',String(!hui));
    fretsUI.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.hui===hui)));
    marks.forEach((b,i)=>b.setAttribute('aria-pressed',String(i+1===hui)));
    if(mode==='free'){
      info.textContent=hui?(harmonic?'泛音':'按音')+' · '+huiName(hui):'点徽选音　·　纵划扫弦　·　横移滑音';
      info.classList.toggle('q-hint',!hui);
    }
  }
  function pulse(i,miss=false){
    const w=model.wires[i];
    w.flash=performance.now();
    for(const item of [rows[i],w.line]){
      item.classList.add('struck');
      item.classList.toggle('miss',miss);
    }
    clearTimeout(timers[i]);
    timers[i]=setTimeout(()=>{for(const item of [rows[i],w.line])item.classList.remove('struck','miss');},mode==='free'?420:230);
  }
  function guide(){
    const notes=song().notes,n=notes[step];
    rows.forEach((r,i)=>{
      for(const item of [r,model.wires[i].line])item.classList.toggle('cue',i===n?.string);
    });
    fretsUI.forEach(b=>b.classList.toggle('cue',+b.dataset.hui===n?.hui));
    $('.q-phrase').textContent=step+' / '+notes.length;
    $('.q-reset').textContent=n?'重练':'再弹一次';
    if(!n){info.textContent=misses?'曲终　·　错音 '+misses+' 次':'一曲终　·　全曲无误';return;}
    const key=left[frets.indexOf(n.hui)];
    info.textContent=(n.hui?(n.harmonic?'泛音 ':'按音 ')+huiName(n.hui)+' '+key:'散音')+'　＋　'+names[n.string]+'弦 '+letters[n.string];
  }
  function stopDemo(){
    revision++;
    cancelAnimationFrame(frame);
    strings.stop();
    demonstrating=false;
    $('.q-demo').textContent='示范';
    if(mode==='guide'){step=0;guide();}
  }
  function tick(){
    if(!demonstrating)return;
    const t=audio.context.currentTime-started,{notes,duration}=song();
    if(t>=duration){stopDemo();return;}
    while(cursor<notes.length && notes[cursor].at<=t){
      if(t-notes[cursor].at<.28){
        step=cursor;
        guide();
        pulse(notes[cursor].string);
      }
      cursor++;
    }
    frame=requestAnimationFrame(tick);
  }
  async function demonstrate(){
    stopDemo();
    const token=revision;
    try{
      await strings.ready();
      if(token!==revision)return;
      step=misses=cursor=0;
      guide();
      started=audio.context.currentTime+.04;
      // Schedule the demonstration against the audio clock.
      song().notes.forEach((note,i)=>{
        strings.pluck(note.string,started+note.at,i%4===0?1:.86+.08*Math.cos(i*2.4),note);
      });
      demonstrating=true;
      $('.q-demo').textContent='停示范';
      tick();
    }catch{if(token===revision)info.textContent='琴音未能载入，请再试一次';}
  }
  function render(){
    root.dataset.mode=mode;
    const close=$('.q-close');
    close.title=mode==='listen'?'结束听曲并退出':'退出抚琴 Esc';
    close.setAttribute('aria-label',mode==='listen'?'结束听曲并退出':'退出抚琴');
    info.classList.remove('q-hint');
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    for(const item of [...rows,...all('.q-wire'),...fretsUI])item.classList.remove('cue','struck','miss');
    info.textContent='';
    if(mode==='guide')$('.q-meta strong').textContent=song().title;
    refresh();
    if(mode==='guide'){
      $('.q-demo').textContent=demonstrating?'停示范':'示范';
      guide();
    }
    if(mode==='listen'){
      highlight(-1);
      listening.render();listening.wake();
    }
  }
  function resetHands(){
    contacts.clear();held.clear();
    harmonic=shift=false;selected=0;
  }
  function choose(next,delta=0){
    if(mode===next&&!delta)return;
    if(mode===next&&next==='listen'){listening.change(delta);return;}
    if(!$('aside').hidden)$('.q-help').click();
    if(mode==='listen'){listening.leave();listening.pause({reset:true});}
    stopDemo();resetHands();
    track=next===mode?(track+delta+songs.length)%songs.length:0;
    mode=next;
    step=misses=0;
    render();
  }
  async function strike(i,contact){
    if(mode==='listen')choose('free');
    if(demonstrating)stopDemo();
    const token=revision,hand=fingering();
    try{await strings.ready();}catch{info.classList.remove('q-hint');info.textContent='琴音未能载入，请再试一次';return;}
    if(root.hidden||token!==revision)return;
    const next=song().notes?.[step];
    if(mode==='guide'&&!next)return;
    const correct=mode!=='guide'||(next.string===i&&(next.hui||0)===hand.hui&&!!next.harmonic===hand.harmonic);
    const voice=strings.pluck(i,audio.context.currentTime,correct?1:.63,hand);
    if(contact){contact.voice=voice;contact.hand=hand;}
    pulse(i,!correct);
    if(mode==='free'){if(!hand.hui)info.textContent='';return;}
    if(correct){step++;guide();}
    else{misses++;guide();info.textContent='再试　'+info.textContent;}
  }
  function open(){
    if(!root.hidden)return;
    root.hidden=false;
    render();
    root.focus({preventScroll:true});
    if(mode!=='listen' && navigator.userActivation?.isActive)strings.ready().catch(()=>{if(!root.hidden){info.classList.remove('q-hint');info.textContent='轻点琴弦以载入琴音';}});
  }
  function exit(){
    if(mode==='listen')listening.leave();else stopDemo();
    resetHands();
    $('aside').hidden=true;
    $('.q-help').setAttribute('aria-expanded','false');
    root.hidden=true;
  }
  function endMusic(){
    listening.leave();
    listening.pause({reset:true,fade:true});
    mode='free';
  }
  $('.q-back').onclick=exit;
  $('.q-close').onclick=()=>{
    if(mode==='listen')endMusic();
    exit();
  };
  $('.q-light').onclick=toggleCandle;
  $('.q-help').onclick=()=>{
    $('aside').hidden=!$('aside').hidden;
    $('.q-help').setAttribute('aria-expanded',String(!$('aside').hidden));
    listening.wake();
  };
  for(const b of modes)b.onclick=()=>choose(b.dataset.mode);
  $('.q-prev').onclick=()=>choose(mode,-1);
  $('.q-next').onclick=()=>choose(mode,1);
  $('.q-demo').onclick=()=>demonstrating?stopDemo():demonstrate();
  $('.q-reset').onclick=()=>{stopDemo();resetHands();step=misses=0;render();};
  $('.q-hush').onclick=stopDemo;
  $('.q-harm').onclick=()=>{harmonic=!harmonic;refresh();};
  $('.q-clear').onclick=()=>{resetHands();refresh();};
  function select(h){
    selected=selected===h?0:h;
    if(!selected)harmonic=false;
    refresh();
  }
  marks.forEach((b,i)=>b.onclick=()=>select(i+1));
  fretsUI.forEach(b=>b.onclick=()=>select(+b.dataset.hui));
  root.onpointerdown=e=>{
    if(e.button!==0||e.target!==root)return;
    const i=model.hit(e.clientX,e.clientY);
    if(i===-1){
      if(model.isCandle(e.clientX,e.clientY))toggleCandle();
      return;
    }
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    const contact={i,x:e.clientX,y:e.clientY};
    strike(i,contact);
    contacts.set(e.pointerId,contact);
  };
  let hover=-1;
  function highlight(i){
    if(hover===i)return;
    if(hover!==-1)model.wires[hover].line.classList.remove('hover');
    if(i!==-1)model.wires[i].line.classList.add('hover');
    root.style.cursor=i===-1?'':'pointer';
    hover=i;
  }
  root.onpointermove=e=>{
    const i=e.target===root?model.hit(e.clientX,e.clientY):-1;
    if(e.pointerType==='mouse'&&mode!=='listen')highlight(i);
    const contact=contacts.get(e.pointerId);
    if(!contact)return;
    const dx=e.clientX-contact.x,dy=e.clientY-contact.y;
    if(mode==='free'&&(contact.slide||Math.abs(dx)>Math.max(6,Math.abs(dy)*2))){
      contact.slide=true;
      if(!contact.hand?.harmonic)strings.slide(contact.voice,Math.max(contact.hand?.hui?-4:0,Math.min(12,dx*20/root.clientWidth)));
      return;
    }
    if(i<0||contact.i===i)return;
    const sign=Math.sign(i-contact.i);
    if(mode!=='guide')for(let j=contact.i+sign;j!==i;j+=sign)strike(j);
    contact.i=i;contact.x=e.clientX;contact.y=e.clientY;
    strike(i,contact);
  };
  root.onpointerleave=()=>highlight(-1);
  root.onlostpointercapture=root.onpointercancel=root.onpointerup=e=>contacts.delete(e.pointerId);
  rows.forEach((r,i)=>{
    r.onpointerdown=e=>{if(e.button===0){e.preventDefault();strike(i);}};
    r.onclick=e=>{if(!e.detail)strike(i);};
  });
  window.addEventListener('keydown',e=>{
    if(root.hidden||e.metaKey||e.ctrlKey||e.altKey)return;
    if(mode==='listen'){
      listening.wake();
      if(e.code==='Escape'&&listening.dismissMenu()){e.preventDefault();return;}
    }
    const m=e.code.match(/^(?:Digit|Numpad)([1-7])$/);
    const letter=e.code.startsWith('Key')?e.code.slice(3):' ';
    const key=m?Number(m[1])-1:Math.max(right.indexOf(e.code),letters.indexOf(letter));
    if(e.code==='Escape'){
      e.preventDefault();
      if(!$('aside').hidden)$('.q-help').click();else exit();
    }else if(key>=0){
      e.preventDefault();
      if(!e.repeat)strike(key);
    }else if(left.includes(letter)||e.key==='Shift'){
      if(e.repeat)return;
      if(mode==='listen')choose('free');
      if(e.key==='Shift')shift=true;else held.set(e.code,frets[left.indexOf(letter)]);
      refresh();
    }else if(e.code==='Space'){
      e.preventDefault();
      if(!e.repeat)mode==='listen'?listening.toggle():stopDemo();
    }
  });
  window.addEventListener('keyup',e=>{
    if(root.hidden)return;
    if(e.key==='Shift'){shift=e.shiftKey;refresh();}
    else if(held.delete(e.code))refresh();
  });
  window.addEventListener('blur',()=>{
    if(root.hidden)return;
    held.clear();contacts.clear();shift=false;refresh();
  });
  function stop(reset=true){
    stopDemo();listening.pause({reset});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(false);});
  return {open,stop,endMusic,toggleMusic:listening.toggle,changeMusic:listening.change,
    get musicTitle(){return listening.title},
    attach:model.attach,frame:model.frame,get active(){return !root.hidden||model.moving;}};
}
