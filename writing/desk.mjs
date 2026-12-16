import * as T from 'three';
import {icon} from '../garden-icons.mjs';
import {makeBrush} from './brush.mjs?paper=1';
import {installHolder} from './holder.mjs?paper=1';
import {fillInkstone} from './inkstone.mjs';
import {createObservation} from './observe.mjs?paper=1';
import {manuscripts,paintings} from './sheets.mjs?paper=1';
const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b);
export function createWriting({root,renderer,ui,qin,reducedMotion,objects,act}){
  const holder=installHolder(root,objects,reducedMotion);
  const well=fillInkstone(objects,reducedMotion);
  const stage=document.createElement('section');
  stage.setAttribute('aria-label','提笔写作');
  stage.id='writing';
  stage.hidden=true;
  const glyph=path=>`<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  const pen=glyph('<path d="M10 19 24 4a2.5 2.5 0 1 1 4 3L14 22m-2-5 4 3M10 19C4 19 7 25 2 28c6 0 12-1 12-6Z"/><path d="m9 24-4 3"/>');
  const read=glyph('<path d="M16 9C12 6 8 6 3 6v18c4 0 9 0 13 3 4-3 9-3 13-3V6c-5 0-9 0-13 3v18M8 11v7m4-6v9m9-9v9m4-10v7"/>');
  const save=glyph('<path d="M16 3v17m-7-7 7 7 7-7M5 19v7h22v-7"/>');
  const zoom=glyph('<path d="M4 12V5h7m10 0h7v7M4 20v7h7m10 0h7v-7"/>');
  const undo=glyph('<path d="m11 4-8 8 8 8M3 12h16a8 8 0 0 1 0 16h-6"/>');
  const skip=glyph('<path d="M21 6 11 16l10 10"/>');
  const drop=glyph('<defs><clipPath id="ink-level"><rect width="32" height="26" y="3"/></clipPath></defs><path id="ink-drop" d="M16 3C13 10 7 14 7 20a9 9 0 0 0 18 0C25 14 19 10 16 3Z"/><use href="#ink-drop" fill="currentColor" stroke="none" clip-path="url(#ink-level)"/>');
  stage.innerHTML=`
    <div id="leaf">
      <textarea aria-label="Markdown 文稿" placeholder="写下第一句……" spellcheck="false"></textarea>
      <article hidden></article><canvas width="1664" height="1064" hidden></canvas>
    </div>
    <div class="w-chrome">
      <header>
        <div><button id="prev-song" aria-label="上一曲" title="上一曲">${skip}</button>
          <button id="music" title="听琴" aria-label="播放琴曲">${icon('playback')}<span>听琴</span></button>
          <button id="next-song" aria-label="下一曲" title="下一曲">${skip}</button>
          <button id="ambient" aria-label="环境声" title="环境声">${icon('mute')}</button></div>
        <nav class="tools" aria-label="书写方式"><button data-go="type">成文</button><button data-go="ink">挥毫</button></nav>
        <div><button id="overview">${zoom}<span>全案</span></button><b></b>
          <button id="back" title="搁笔回园 · Esc" aria-label="搁笔回园">${icon('close')}</button></div>
      </header>
      <footer>
        <div>
          <span id="words" class="type"></span>
          <button class="ink" id="weight" title="切换笔径">${pen}<span>中笔</span></button>
          <button class="ink" id="dip" title="蘸墨 · 空格" aria-label="蘸墨" aria-keyshortcuts="Space">${drop}<span>蘸墨</span></button>
        </div>
        <button id="lift" aria-keyshortcuts="F2" title="F2">
          ${glyph('<path d="m6 21 10-9 10 9"/>')}<span>观荷</span>
        </button>
        <div>
          <button id="papers" aria-expanded="false" aria-controls="sheet-menu" title="换纸与翻阅旧稿">
            ${glyph('<path d="M5 22V4h16M10 9h17v19H10zM14 15h9m-9 5h6"/>')}<span>换纸</span>
          </button>
          <div id="sheet-menu" role="group" aria-label="换纸与翻阅旧稿" hidden>
            <div>
              <button id="sheet-prev" aria-label="上一张" title="上一张">${skip}</button>
              <span id="sheet-number" aria-live="polite"></span>
              <button id="sheet-next" aria-label="下一张" title="下一张">${skip}</button>
            </div>
            <button id="sheet-new">${glyph('<path d="M6 16h20M16 6v20"/>')}换新纸</button>
            <small></small>
          </div>
          <button class="type" id="format">${read}<span>阅稿</span></button>
          <button class="ink" id="undo" title="撤笔 · ⌘ Z / Ctrl Z" aria-label="撤笔">${undo}<span>撤笔</span></button>
          <b></b>
          <button class="type" id="save" title="导出 Markdown 文稿 (.md)" aria-label="导出 Markdown 文稿">${save}<span>导出</span></button>
          <button class="ink" id="png" title="导出透明墨迹 (.png)" aria-label="导出墨迹">${save}<span>导出</span></button>
        </div>
      </footer>
    </div>
    <button id="stone" aria-label="在砚台上蘸墨" hidden><i></i><span>蘸墨</span></button>
    <span id="tip" role="status"></span>`;
  document.body.append(stage);
  const $=s=>stage.querySelector(s), edit=$('textarea'),book=$('article'),pad=$('canvas'),leaf=$('#leaf');
  qin.addVolume($('#ambient'),'writing');
  let timer,idleTimer;
  function wake(){
    clearTimeout(idleTimer);
    stage.classList.remove('quiet');
    if(stage.hidden)return;
    idleTimer=setTimeout(()=>{
      if(!stage.querySelector('button:focus-visible,#sheet-menu:not([hidden]),.q-level-panel:not([hidden])'))stage.classList.add('quiet');
    },4200);
  }
  stage.addEventListener('pointermove',e=>{if(!e.buttons)wake()},{passive:true});
  stage.addEventListener('pointerdown',wake,{passive:true});
  stage.addEventListener('focusin',wake);
  stage.addEventListener('wheel',wake,{passive:true});
  function tip(s){
    clearTimeout(timer);$('#tip').textContent=s;
    timer=setTimeout(()=>$('#tip').textContent='',2100);
  }
  const brush=makeBrush(pad,tip,()=>inkPages.changed());
  const inkPages=paintings(pad,brush,tip),textPages=manuscripts(edit,tip);
  const observation=createObservation({stage,objects,holder,ui,act,resume:()=>move('near'),wake});
  let mode='type',open=false,view='near',blend=0,near=0,up=0,previous=0,ready=false;
  const modeKey='garden.writing.mode';
  try{if(localStorage.getItem(modeKey)==='ink')mode='ink'}catch{}
  const cursor=new T.Vector2();
  const stone=$('#stone'),level=$('#ink-level rect');
  let tracking=false,overStone=false,hoverTimer,lastDip=-Infinity;
  const track=e=>{
    tracking=e.pointerType!=='touch'&&ready&&mode==='ink'&&!e.target.closest('button,#sheet-menu');
    cursor.set(e.clientX*2/innerWidth-1,1-e.clientY*2/innerHeight);
  };
  stage.addEventListener('pointermove',track);
  stage.addEventListener('pointerdown',track);
  stage.addEventListener('pointerleave',()=>tracking=false);
  stage.addEventListener('pointercancel',()=>tracking=false);
  pad.addEventListener('pointerdown',()=>{
    well.interrupt();
    lastDip=-Infinity;
  });
  function dip(){
    clearTimeout(hoverTimer);
    if(!ready||mode!=='ink'||brush.busy)return;
    const now=performance.now();
    if(now-lastDip<420)return;
    lastDip=now;
    brush.dip();
    well.dip(now);
    wake();
  }
  stone.onpointerenter=e=>{
    if(e.pointerType==='touch'||e.buttons||brush.busy)return;
    overStone=true;
    hoverTimer=setTimeout(dip,170);
  };
  function leaveStone(){
    overStone=false;
    clearTimeout(hoverTimer);
  }
  stone.onpointerleave=stone.onpointercancel=leaveStone;
  stone.onclick=$('#dip').onclick=dip;
  let composing=false,reading=false,top=0,offset=0;
  const moving=[];
  const sheet=objects.find(o=>o.userData.interact==='paper'&&o.material.userData.relief==='paper');
  const pivot=sheet.position.clone(),vertical=new T.Vector3(0,1,0);
  root.traverse(o=>{
    const tag=o.userData.interact;
    if(!['qin','paper','inkstone'].includes(tag))return;
    o.frustumCulled=false; // Skip garden's baked static boxes for the desk props.
    moving.push({o,tag,pos:o.position.clone(),angle:o.rotation.y});
  });
  let panel,paper;
  const contact={value:0};
  root.traverse(o=>{
    const mat=o.material;
    if(mat?.userData.relief==='paper')paper=mat;
    if(mat?.userData.relief!=='panel')return;
    panel=mat;
    const prev=mat.onBeforeCompile,oldKey=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>oldKey+'/writing-holder';
    mat.onBeforeCompile=(shader,render)=>{
      prev.call(mat,shader,render);
      // panel-ao.png still contains the original cup in 04-desk-relief.glb.
      // Fade only that footprint out of the bake before Three applies AO.
      // The relocated cup gets its own contact shadow below.
      shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',
        T.ShaderChunk.aomap_fragment.replace('aoMapIntensity',
          '(aoMapIntensity * smoothstep(.064, .126, distance(onBoard.xz, vec2(-.085, -1.887))))'));
      shader.uniforms.writingAO=contact;
      shader.uniforms.brushAO=holder.resting;
      shader.fragmentShader='uniform float writingAO,brushAO;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 dq=abs(onBoard.xz-vec2(-.766,-1.578))-vec2(.57,.072);
        vec2 dp=abs(onBoard.xz-vec2(-.75,-1.809))-vec2(.211,.136);
        vec2 di=abs(mat2(.966,.259,-.259,.966)*(onBoard.xz-vec2(-1.071,-1.772)))-vec2(.078,.052);
        float shade=.67*exp(-length(max(dq,0.))*50.)+.47*exp(-length(max(dp,0.))*255.)+.59*exp(-length(max(di,0.))*92.);
        float cupDist=max(0.,length(onBoard.xz-vec2(-.938,-1.423))-.052);
        vec2 jade=abs(onBoard.xz-vec2(-.493,-1.745))-vec2(.029,.008);
        vec2 shaft=abs(onBoard.xz-vec2(-.493,-1.819))-vec2(.003,.127);
        float baseShade=.65*exp(-length(max(jade,0.))*178.);
        float penShade=.49*exp(-length(max(shaft,0.))*135.);
        outgoingLight*=(1.-.68*exp(-cupDist*90.))*(1.-min(.89,shade)*writingAO)
          *(1.-baseShade*writingAO)*(1.-penShade*brushAO);
        #include <opaque_fragment>
      `);
    };
  });
  const ao=panel?.aoMapIntensity;
  const base=paper?.emissive.clone();
  function arrange(b){
    if(panel)panel.aoMapIntensity=ao*(1-smooth(b,0,.3));
    if(paper)paper.emissive.copy(base).lerp(new T.Color(.24,.205,.147),smooth(b,.72,1));
    contact.value=smooth(b,.75,1);
    for(const {o,tag,pos,angle} of moving){
      o.matrixAutoUpdate=true;
      o.position.copy(pos);
      if(tag==='qin'){
        // Lift over the inkstone before exchanging places.
        o.position.y+=.057*smooth(b,0,.21)*(1-smooth(b,.80,1));
        o.position.z+=.269*smooth(b,.32,.82);
        o.position.x+=.091*smooth(b,.18,.58);
      }else{
        const s=smooth(b,.23,.78);
        if(tag==='paper'){
          const align=(Math.PI-angle)*s;
          o.position.sub(pivot).applyAxisAngle(vertical,align).add(pivot);
          o.position.x+=(center.x-pivot.x)*s;
          o.position.z+=(center.z-pivot.z)*s;
          o.rotation.y=angle+align;
        }else{
          o.position.x+=.206*s;
          o.position.z-=.237*s;
        }
      }
      o.updateMatrixWorld();
    }
    if(b===0||b===1)renderer.shadowMap.needsUpdate=true;
  }
  const center=new T.Vector3(-.75,1.136,-1.809);
  // Map a flat DOM page to the same world plane as the orchid stationery.
  const vp=new T.Matrix4(), clip=new T.Vector4();
  function project(cam){
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    function point(x,y,z){
      clip.set(x,y,z,1).applyMatrix4(vp);
      return [(clip.x+clip.w)*innerWidth/2,(clip.w-clip.y)*innerHeight/2,0,clip.w];
    }
    const a=point(-.542,center.y,-1.676),b=point(-.958,center.y,-1.676),c=point(-.542,center.y,-1.942);
    const col=(p,n)=>p.map((v,i)=>(v-a[i])/n/a[3]);
    leaf.style.transform='matrix3d('+[...col(b,832),...col(c,532),0,0,1,0,...a.map(v=>v/a[3])].join(',')+')';
    stone.hidden=mode!=='ink'||!ready;
    if(!stone.hidden){
      // Let the whole tilted stone take taps, including its left-hand ink pool.
      const corners=well.corners.map(v=>{
        const [x,y,,w]=point(v.x,v.y,v.z);
        return [x/w,y/w];
      });
      const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
      const x=Math.min(...xs),y=Math.min(...ys);
      stone.style.left=x+'px';stone.style.top=y+'px';
      stone.style.width=(Math.max(...xs)-x)+'px';stone.style.height=(Math.max(...ys)-y)+'px';
      stone.style.clipPath='polygon('+corners.map(([a,b])=>(a-x)+'px '+(b-y)+'px').join(',')+')';
    }
  }
  function count(){
    $('#words').textContent=mode==='type' ? Array.from(edit.value.replace(/\s/g,'')).length+' 字'+(textPages.saved?'':' · 未存储'):'';
  }
  edit.oninput=()=>{textPages.save();count();closeMenu()};
  edit.oncompositionstart=()=>composing=true;
  edit.oncompositionend=()=>composing=false;
  function preview(){
    book.replaceChildren();
    for(const line of edit.value.split('\n')){
      const h=line.match(/^(#{1,3})\s+/),quote=/^>\s?/.test(line);
      const p=document.createElement(h?'h'+h[1].length:quote?'blockquote':'p');
      line.replace(/^(#{1,3}\s+|>\s?)/,'').replace(/^[-*] /,'•  ').split(/(\*\*[^*]+\*\*)/g).forEach((t,i)=>{
        const a=document.createElement(i%2?'strong':'span');a.textContent=i%2?t.slice(2,-2):t;p.append(a);
      });
      book.append(p);
    }
  }
  function focus(){if(ready&&mode==='type'&&!reading){edit.focus({preventScroll:true});edit.scrollTop=top}}
  const menu=$('#sheet-menu'),papers=$('#papers');
  const pages=()=>mode==='ink'?inkPages:textPages;
  function closeMenu(){
    menu.hidden=true;
    papers.setAttribute('aria-expanded','false');
  }
  function menuState(){
    const p=pages();
    $('#sheet-number').textContent='第 '+(p.at+1)+' / '+p.length+' 张';
    $('#sheet-prev').disabled=p.at===0;
    $('#sheet-next').disabled=p.at+1===p.length;
    $('#sheet-new').disabled=p.empty;
    menu.querySelector('small').textContent=!p.saved?'未存到本机，请及时导出':p.empty?'当前是空白纸':'旧稿保留在此浏览器';
  }
  papers.onclick=()=>{
    if(!menu.hidden){closeMenu();return}
    if(!ready||brush.busy||composing)return;
    if(pages().busy){tip('正在取纸…');return}
    leaveStone();tracking=false;
    clearTimeout(timer);$('#tip').textContent='';
    menuState();
    menu.hidden=false;
    papers.setAttribute('aria-expanded','true');
  };
  stage.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#sheet-menu,#papers'))closeMenu();
  });
  async function turn(i){
    const p=pages();
    if(!ready||composing||brush.busy||p.busy||i<0||i>p.length)return;
    const fresh=i===p.length;
    if(fresh&&p.empty)return;
    closeMenu();
    try{
      await p.turn(i);
      if(p===textPages){reading=false;top=0}
      showLeaf();
      tip(!p.saved?'仅本次保留，请及时导出':(fresh?'新纸 · ':'')+'第 '+(i+1)+' 张');
    }catch{tip('换纸失败，原稿仍在')}
  }
  $('#sheet-prev').onclick=()=>turn(pages().at-1);
  $('#sheet-next').onclick=()=>turn(pages().at+1);
  $('#sheet-new').onclick=()=>turn(pages().length);
  function showLeaf(){
    closeMenu();
    wake();stage.dataset.mode=mode;stage.dataset.view=view;
    for(const b of stage.querySelectorAll('[data-go]'))b.setAttribute('aria-pressed',String(b.dataset.go===mode));
    $('#lift span').textContent=view==='up'?'续写':'观荷';
    $('#lift').title=view==='up'?'回到纸上 · F2':'观荷 · F2';
    const wide=view==='wide';
    $('#overview span').textContent=wide?'伏案':'全案';
    $('#overview').title=wide?'回到纸上':'看全案';
    $('#overview').setAttribute('aria-label',$('#overview').title);
    $('#overview').setAttribute('aria-pressed',String(wide));
    $('#format span').textContent=reading?'续写':'阅稿';
    $('#format').setAttribute('aria-pressed',String(reading));
    edit.hidden=mode!=='type'||reading;
    book.hidden=mode!=='type'||!reading;pad.hidden=mode!=='ink';
    count();focus();
  }
  edit.onscroll=()=>{if(ready&&!edit.hidden)top=edit.scrollTop};
  function move(v){
    if(composing||brush.busy)return;
    if(!edit.hidden&&ready)top=edit.scrollTop;
    leaveStone();tracking=false;
    edit.blur();ready=false;stage.classList.add('moving');view=v;showLeaf();
  }
  function begin(m=mode){
    if(composing||brush.busy||(!stage.hidden&&!open))return;
    if(!open){
      document.exitPointerLock?.();
      stage.hidden=false;ui.hud.hidden=true;
      stage.classList.add('changing-desk');
      previous=performance.now();
      reading=false;
      open=true;
    }
    if(!edit.hidden&&ready)top=edit.scrollTop;
    if(mode!==m){
      if(mode==='ink')inkPages.autosave();
      ready=false;tracking=false;leaveStone();
      try{localStorage.setItem(modeKey,m)}catch{}
    }
    view='near';
    mode=m;if(!ready)stage.classList.add('moving');showLeaf();
  }
  function back(){
    if(composing||brush.busy)return;
    inkPages.autosave();move('near');open=false;stage.classList.add('changing-desk');
  }
  const choose=e=>{const b=e.target.closest('[data-go]');if(b)begin(b.dataset.go)};
  stage.onclick=choose;
  $('#lift').onclick=()=>move(view==='up'?'near':'up');
  $('#overview').onclick=()=>move(view==='wide'?'near':'wide');
  $('#back').onclick=back;
  $('#music').onclick=()=>{qin.toggleMusic();focus()};
  $('#prev-song').onclick=()=>qin.changeMusic(-1);
  $('#next-song').onclick=()=>qin.changeMusic(1);
  $('#ambient').onclick=()=>{ui.mute.click();focus()};
  $('#weight').onclick=()=>$('#weight span').textContent=brush.resize();
  $('#undo').onclick=()=>{closeMenu();if(!inkPages.busy)brush.undo()};
  $('#format').onclick=()=>{
    if(composing)return;
    if(!reading){top=edit.scrollTop;preview();book.scrollTop=0}
    reading=!reading;showLeaf();
  };
  function download(blob,name){
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  $('#save').onclick=()=>{download(new Blob([edit.value],{type:'text/markdown;charset=utf-8'}),'亭中手稿.md');focus()};
  $('#png').onclick=()=>{if(!inkPages.busy)pad.toBlob(b=>download(b,'兰笺墨迹.png'))};
  window.addEventListener('keydown',e=>{
    if(stage.hidden||ui.panel.open)return;
    e.stopImmediatePropagation();
    if(view==='up')observation.key(e);
    if(!open||composing||e.isComposing||e.keyCode===229||e.repeat)return;
    if(!ready && view==='near' && e.key!=='Escape')return;
    if(!menu.hidden&&e.key==='Escape'){
      e.preventDefault();closeMenu();papers.focus({preventScroll:true});return;
    }
    if(e.key==='Escape'){e.preventDefault();if(view!=='near')move('near');else if(reading&&mode==='type')$('#format').click();else back()}
    if(e.key==='F2'){e.preventDefault();$('#lift').click()}
    if(ready&&mode==='ink'&&menu.hidden&&e.code==='Space'&&(tracking||!e.target.closest('button:focus-visible'))){
      e.preventDefault();dip();
    }
    if(ready&&mode==='ink'&&(e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();closeMenu();$('#undo').click()}
  },true);
  stage.addEventListener('pointerdown',e=>{
    if(e.target===stage&&view==='wide')move('near');
    if(e.target.closest('button')&&!e.target.closest('#sheet-menu,#papers')&&mode==='type')e.preventDefault();
  });
  let last=-1,firstInk=true;
  function frame(cam,now,hovered){
    const dt=Math.max(0,Math.min(350,now-previous));previous=now;
    if(stage.hidden){
      holder.pose(0,dt/1000,hovered,cam,null);
      return;
    }
    const slide=(x,on,d)=>reducedMotion?Number(on):T.MathUtils.clamp(x+(on?1:-1)*dt/d,0,1);
    near=slide(near,open&&view==='near'&&blend>=.81,610);
    up=slide(up,open&&view==='up',790);
    blend=slide(blend,open||near>.14||up>.12,1230);
    // The first quarter of the gesture lifts the brush vertically out of the pot.
    const layout=T.MathUtils.clamp((blend-.19)/.77,0,1);
    if(last!==layout){arrange(layout);last=layout}
    if(!blend&&!open){
      holder.pose(0,dt/1000,false,cam,null);
      stage.hidden=true;ui.hud.hidden=false;
      return;
    }
    const s=smooth(blend),k=smooth(near),g=smooth(up)*(1-k);
    observation.step(g,dt/1000);
    const target=mode==='ink'?.048:0;
    offset=reducedMotion?target:T.MathUtils.damp(offset,target,18,dt/1000);
    if(Math.abs(target-offset)<.0003)offset=target;
    const inclination=1.37-offset*3.4,dist=.54;
    // Preserve clear space between the projected corners and both edge toolbars.
    const border=innerHeight<521?56:Math.max(72,innerHeight*.113);
    const vertical=.137/Math.max(.36,1-2*border/innerHeight);
    const halfWidth=T.MathUtils.lerp(.24,.307,smooth(cam.aspect,.95,1.46));
    const pageWidth=T.MathUtils.lerp(halfWidth,.365,offset/.048);
    const fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(vertical,pageWidth/cam.aspect)/dist));
    const set=(a,b,c)=>a+(b-a)*k+(c-a)*g;
    cam.position.lerp(new T.Vector3(set(-.75,-.75-offset,-.74),set(1.66,center.y+dist*Math.sin(inclination),1.56),set(-2.47,center.z-dist*Math.cos(inclination),-2.50)),s);
    // Keep the brush tip in frame while clearing the rim, then follow the hand down.
    const follow=.19*smooth(blend,0,.28)*(1-smooth(blend,.36,.69));
    const pitch=-set(.625,inclination,.18)+g*observation.pitch;
    const yaw=cam.rotation.y+s*Math.atan2(Math.sin(Math.PI-cam.rotation.y),Math.cos(Math.PI-cam.rotation.y));
    cam.rotation.set(T.MathUtils.lerp(cam.rotation.x,pitch,s)+follow,yaw+g*observation.yaw,0,'YXZ');
    cam.fov=T.MathUtils.lerp(cam.fov,set(58,fov,53),s);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    const ok=open&&near===1&&offset===target;
    leaf.inert=!ok;
    if(ok!==ready){ready=ok;focus();if(ok){stage.classList.remove('changing-desk');wake()}}
    if(ready&&mode==='ink'&&firstInk){
      firstInk=false;dip();
      if(!inkPages.saved)tip('墨迹仅在本次保留，请导出');
    }
    const writing=ready&&mode==='ink',dipping=well.update(now);
    const aim=writing&&tracking?cursor:null;
    const touchInk=writing&&!brush.busy&&(overStone||dipping);
    holder.pose(blend,dt/1000,false,cam,aim,touchInk?well.contact:null,brush.busy);
    if(writing){
      const y=String(3+Math.round(26*(1-brush.ink)));
      if(level.getAttribute('y')!==y)level.setAttribute('y',y);
      stone.classList.toggle('dipping',dipping);
    }
    leaf.hidden=blend<.83||Math.abs(g*observation.yaw)>1.08;
    leaf.style.pointerEvents=ready?'auto':'none';
    leaf.style.opacity=smooth(blend,.83,1);
    if(!leaf.hidden)project(cam);else $('#stone').hidden=true;
    const control=document.querySelector('#qin-stop');
    const playing=control.classList.contains('playing'),loading=control.classList.contains('loading');
    $('#music').classList.toggle('loading',loading);
    observation.update(cam,playing);
    const title=loading?'载入中':view==='up'?qin.musicTitle:playing?'暂停':'听琴';
    if($('#music span').textContent!==title)$('#music span').textContent=title;
    const action=loading?'琴曲加载中，点击取消':playing?'暂停琴曲':'播放琴曲';
    if($('#music').title!==action){
      $('#music').setAttribute('aria-pressed',String(playing));
      $('#music').setAttribute('aria-label',action);
      $('#music').title=action;
    }
    $('#ambient').setAttribute('aria-pressed',ui.mute.getAttribute('aria-pressed'));
    stage.classList.toggle('moving',!ready);
  }
  return {frame,begin,hit:holder.hit,get active(){return !stage.hidden}};
}
