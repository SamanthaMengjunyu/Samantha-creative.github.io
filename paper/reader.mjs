import { icon } from '../garden-icons.mjs';

const strokes = d => `<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
const figures = {
  look: strokes('M2 24Q24 -4 46 24Q24 52 2 24ZM32 24a8 8 0 1 1-16 0a8 8 0 1 1 16 0Z'),
  pick: strokes('M24 4 44 24 24 44 4 24ZM24 17 31 24 24 31 17 24Z'),
  back: strokes('M31 10 17 24 31 38'),
  next: strokes('M17 10 31 24 17 38'),
};
const key = label => '<kbd>'+label+'</kbd>';
function chapters(touch) {
  return [
    { title: '游园小笺', rows: [
      ['stand','移步',touch?'按住左下方的方向键行走。':key('WASD')+' 或方向键行走。'],
      ['look','环顾',touch?'在画面上滑动，转身看景。':'拖动视野，双击锁定鼠标，按 '+key('Esc')+' 退出。'],
      ['pick','探物',touch?'轻点金菱，展卷、提笔、听琴或点烛。':'点击金菱点烛、吹熄，或对准物件按 '+key('E')+'。'],
      ['seat','入座','点圈椅坐下，点脚印起身。点笔筒提笔，点手卷展卷。'],
    ]},
    { title: '赏景小笺', rows: [
      ['sun','天候','点右上角图标，上排选天气，下排选时段。'],
      ['auto','流光','开启昼夜循环，两分钟一轮。再次点按即可停留。'],
      ['mute','听音','点风铃听<a href="./assets/rain/credits.txt" style="color:inherit" target="_blank" rel="noopener">庭院声</a>，点古琴听曲、跟弹或自由弹奏。'],
      ['night','静赏',touch?'坐定片刻，界面自行淡出。轻触画面唤回。':key('H')+' 隐藏或恢复界面，'+key('V')+' 对比原版。'],
    ]},
  ];
}

export function openBook(panel, inner, touch) {
  const pages = chapters(touch);
  inner.innerHTML = `<div class="leaf" aria-live="polite" aria-atomic="true"></div>
    <nav aria-label="翻页">
      <button type="button" aria-label="上一页">${figures.back}</button>
      <span class="folio"></span>
      <button type="button" aria-label="下一页">${figures.next}</button>
    </nav>`;
  const leaf = inner.querySelector('.leaf');
  const [back,next] = inner.querySelectorAll('nav button');
  const folio = inner.querySelector('.folio');
  let current = -1;
  function turn(index) {
    if (!pages[index] || current === index) return;
    const page = pages[index];
    leaf.innerHTML = `<h2 id="panel-title">${page.title}</h2><dl>${page.rows.map(([figure,title,text]) =>
      `<div><dt>${figures[figure] || icon(figure)}${title}</dt><dd>${text}</dd></div>`
    ).join('')}</dl>`;
    back.setAttribute('aria-disabled', String(index === 0));
    next.setAttribute('aria-disabled', String(index === pages.length-1));
    folio.textContent = index ? '二 ／ 二' : '一 ／ 二';
    if (current >= 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      leaf.animate([{opacity:.2, transform:'translateX('+(index>current?9:-9)+'px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'});
    }
    current = index;
    inner.scrollTop = 0;
  }
  back.onclick = () => turn(current-1);
  next.onclick = () => turn(current+1);
  const onArrow = event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      turn(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  };
  panel.addEventListener('keydown',onArrow);
  panel.addEventListener('close',()=>panel.removeEventListener('keydown',onArrow),{once:true});
  turn(0);
}
