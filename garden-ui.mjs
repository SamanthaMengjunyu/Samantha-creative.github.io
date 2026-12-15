// Both layouts drive the same controls. Refresh them after the scene commits a change.
const el = id => document.getElementById(id);
const hud = el('hud');
import {icon} from './garden-icons.mjs';
el('qin-stop').innerHTML=icon('playback');
el('qin-end').innerHTML=icon('close');
el('panel').querySelector('.panel-close button').innerHTML=icon('close');
const buttons = [...document.querySelectorAll('[data-weather]')];
const period = el('period');
const phases = [...period.options];
const toggler = document.createElement('button');
toggler.id = 'almanac';
toggler.className = 'garden-only';
toggler.setAttribute('aria-expanded','false');
toggler.setAttribute('aria-controls','climate-panel');
el('mute').before(toggler);
const shade = document.createElement('section');
shade.id = 'climate-panel';
shade.className = 'garden-only';
shade.hidden = true;
shade.setAttribute('aria-label','天气与时段');
shade.innerHTML = `
  <div class="climates" role="group" aria-label="天气"></div>
  <div class="breeze" aria-label="模拟风向和风速">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 10H16A4 4 0 1 0 12 6M2 14H18A3 3 0 1 1 15 17M3 6H7"/></svg>
    <span></span>
  </div>
  <div class="times" role="group" aria-label="时段"></div>
  <div class="climate-tools">
    <button class="cycle" role="switch" aria-checked="false" aria-label="昼夜循环">
      ${icon('auto')}<span aria-hidden="true"></span>
    </button>
    <span class="gloss" aria-hidden="true"></span>
    <button class="dismiss" aria-label="收起天气与时段">${icon('close')}</button>
  </div>`;
hud.append(shade);
const windReadout=shade.querySelector('.breeze span');
const sources=['西','西北','北','东北','东','东南','南','西南'];
let nextWindLabel=0;
export function showWind(direction,speed,now) {
  if(shade.hidden || now<nextWindLabel)return;
  nextWindLabel=now+360;
  // A wind name indicates its source, while the vector points downwind.
  const from=sources[(Math.round(Math.atan2(direction.y,direction.x)*4/Math.PI)+8)%8];
  windReadout.textContent=from+'风　'+speed.toFixed(1)+' m/s';
}
const cycle = shade.querySelector('.cycle');
const climates = buttons.map(source => {
  const b = document.createElement('button');
  b.innerHTML = icon(source.dataset.weather,true);
  const label=document.createElement('span');
  label.textContent=source.textContent;
  b.append(label);
  b.setAttribute('aria-label',source.textContent);
  b.onclick = () => source.click();
  shade.querySelector('.climates').append(b);
  return b;
});
function chooseTime(value) {
  if (period.value === value) return;
  period.value = value;
  period.dispatchEvent(new Event('change'));
}
const times = phases.filter(opt => opt.value !== 'auto').map(opt => {
  const b = document.createElement('button');
  b.innerHTML = icon(opt.value,true);
  b.setAttribute('aria-label',opt.text);
  b.value = opt.value;
  b.onclick = () => chooseTime(b.value);
  shade.querySelector('.times').append(b);
  return b;
});
let activeTime = 'day';

cycle.onclick = () => chooseTime(period.value === 'auto' ? activeTime : 'auto');
export function syncClimate(value = activeTime) {
 activeTime = value;
 const current=buttons.find(b=>b.getAttribute('aria-pressed')==='true');
 if(!current)return;
 toggler.innerHTML=icon(current.dataset.weather)+'<b aria-hidden="true"></b>'+icon(period.value)+'<i aria-hidden="true"></i>';
 toggler.setAttribute('aria-label','天气与时段，'+current.textContent+period.selectedOptions[0].text);
 climates.forEach((b,i)=>b.setAttribute('aria-pressed',String(buttons[i]===current)));
 for (const b of times) b.setAttribute('aria-pressed',String(b.value === activeTime));
 cycle.setAttribute('aria-checked',String(period.value === 'auto'));
}
// The panel reserves one line for the single item being explored, including on touch.
const gloss = shade.querySelector('.gloss');
let glossTimer;
function showGloss(button, transient=false) {
  clearTimeout(glossTimer);
  gloss.textContent = button?.getAttribute('aria-label') || '';
  if (transient) glossTimer = setTimeout(() => showGloss(null), 1150);
}
for (const b of shade.querySelectorAll('button:not(.dismiss)')) {
  b.addEventListener('pointerenter',e => showGloss(b,e.pointerType==='touch'));
  b.addEventListener('pointerleave',e => { if(e.pointerType!=='touch') showGloss(null); });
  b.addEventListener('focus',() => { if (b.matches(':focus-visible')) showGloss(b); });
  b.addEventListener('blur',() => showGloss(null));
  b.addEventListener('click',e => showGloss(b,e.pointerType==='touch' || matchMedia('(hover: none)').matches));
}
function toggleClimate(open) {
 showGloss(null);
 const restoreFocus = shade.contains(document.activeElement);
 shade.hidden=!open;
 toggler.setAttribute('aria-expanded',String(open));
 hud.classList.toggle('choose',open);
 if (open) {
   syncClimate();
   if (toggler.matches(':focus-visible')) climates.find(b => b.getAttribute('aria-pressed') === 'true')?.focus();
 } else {
   if (restoreFocus) toggler.focus({preventScroll:true});
   awake();
 }
}
toggler.onclick=()=>toggleClimate(shade.hidden);
shade.querySelector('.dismiss').onclick=()=>toggleClimate(false);
document.addEventListener('pointerdown',e=>{
 if(!shade.hidden&&!shade.contains(e.target)&&!toggler.contains(e.target)) {
   toggleClimate(false);
   if (e.target.tagName==='CANVAS') e.stopPropagation();
 }
},true);

function styleButton(id,name,label) {
 const b=el(id);
 const symbol=document.createElement('i');
 symbol.className='garden-only glyph';
 symbol.innerHTML=icon(name,name==='home');
 b.removeAttribute('title');
 b.prepend(symbol);
 b.setAttribute('aria-label',label);
}
styleButton('return-home','home','小拙亭 一隅观荷，返回首页');
styleButton('mute','mute','环境声');
styleButton('help','help','操作说明');
let seated;
export function setSeatIcon(value) {
  if (value === seated) return;
  seated = value;
  const label = value ? '起身走走' : '坐下赏景';
  el('seat').textContent = label;
  styleButton('seat',value ? 'stand' : 'seat',label);
  awake();
}
const location=el('position-label');
let lastPlace='';
let placeTimer;
const places=new MutationObserver(()=>{
 if(location.textContent===lastPlace)return;
 lastPlace=location.textContent;
 location.classList.remove('faded');
 clearTimeout(placeTimer);
 placeTimer=setTimeout(()=>location.classList.add('faded'),3200);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)location.animate([{opacity:0,letterSpacing:'.8em'},{opacity:1,letterSpacing:'.23em'}],{duration:900});
});
places.observe(location,{childList:true});
let timer;
function awake(){
 hud.classList.remove('still');
 clearTimeout(timer);
 timer=setTimeout(()=>{if(seated&&shade.hidden&&!el('panel').open)hud.classList.add('still')},5200);
}
['pointermove','pointerdown','keydown','focusin'].forEach(name=>window.addEventListener(name,awake,{passive:true}));
new MutationObserver(()=>{if(!hud.hidden){awake();syncClimate();location.classList.remove('faded');clearTimeout(placeTimer);placeTimer=setTimeout(()=>location.classList.add('faded'),3200)}}).observe(hud,{attributes:true,attributeFilter:['hidden']});
el('panel').addEventListener('close', awake);
shade.addEventListener('focusout', e=>{
 if (!shade.hidden && e.relatedTarget && !shade.contains(e.relatedTarget) && e.relatedTarget!==toggler) toggleClimate(false);
});

function clearView(on){hud.classList.toggle('clean',on);toggleClimate(false)}
window.addEventListener('pointerdown',e=>{
 if (hud.classList.contains('clean')) {
   clearView(false);
   e.stopPropagation();
 }
},true);
window.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||el('panel').open||el('qin')?.hidden===false||hud.hidden)return;
 if(e.code==='KeyV'){
   clearView(false);document.body.classList.toggle('classic');syncClimate();
 } else if(e.code==='KeyH'&&!document.body.classList.contains('classic'))clearView(!hud.classList.contains('clean'));
 else if(e.code==='Escape' && (!shade.hidden || hud.classList.contains('clean'))) {
   e.preventDefault();
   clearView(false);
 }
});

export function markFocus(tag,key) {
 for(const b of el('hotspots').children){
   const name=b.dataset.object;
   const on=tag===name;
   const label=b.textContent;
   b.classList.toggle('target',on);
   if(b.dataset.hint!==label)b.dataset.hint=label;
   if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
 }
 hud.classList.toggle('focusKey',Boolean(key));
}
syncClimate();
