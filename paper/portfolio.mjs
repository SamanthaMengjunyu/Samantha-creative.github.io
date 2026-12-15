import {icon} from '../garden-icons.mjs';

const glyph = path => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.4" aria-hidden="true"><path d="${path}"/></svg>`;
const arrow = glyph('M2 12h19M15 6l6 6-6 6');
const external = glyph('M5 19 18 6M7 6h11v11');
const expand = glyph('M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6');
const ornament = glyph('M12 1Q17 1 17 7Q23 7 23 12T17 17Q17 23 12 23T7 17Q1 17 1 12T7 7Q7 1 12 1ZM12 6Q12 12 18 12Q12 12 12 18Q12 12 6 12Q12 12 12 6Z');
const overline = text => `<div class="inscription">${ornament}${text}</div>`;
const link = (url, label, primary = false) => `<a${primary ? ' class="ink-button"' : ''} href="${url}" target="_blank" rel="noopener noreferrer">${label}${external}</a>`;

const journal = label => `<a class="journal-link" href="./notes.html"${document.getElementById('garden') ? ' target="_blank" rel="noopener"' : ''}>${label}${external}</a>`;

function cover({name, role, introduction, github}) {
  return `<div class="preface">
    <div class="cover-line">${overline('箱庭自序')}<div class="author-link">${link(github,'GitHub')}</div></div>
    <h2 id="panel-title">${name}<span class="seal" aria-hidden="true">园主</span></h2>
    <div class="byline">${role}<i lang="en">Prototyper</i></div>
    <p>${introduction}</p>
    <div class="actions-row"><button class="ink-button" data-turn="1">翻看作品 ${arrow}</button>${journal('造物手记')}</div>
  </div>`;
}

function projectPage({name, heading, credit, question, story, detail, url, gallery}) {
  return `<div class="project-story">
      ${overline(credit)}
      <h2 id="panel-title">${heading}</h2>
      <div class="product-name">${name}</div>
      ${question ? `<h3 class="design-question">${question}</h3>` : ''}
      <p>${story}</p><p>${detail}</p>
      <div class="actions-row">${link(url,'在 GitHub 查看项目',true)}</div>
    </div>
    <figure class="exhibit">
      <button class="print-frame" aria-label="放大项目截图"><img alt=""><span>${expand}</span></button>
      <figcaption>${gallery.map(([title],i)=>`<button data-picture="${i}">${title}</button>`).join('')}</figcaption>
      ${gallery.some(item => item[3]) ? '<p class="design-note" aria-live="polite"></p>' : ''}
    </figure>`;
}

function career({experience}) {
  return `<div class="career-lead">
      ${overline('个人履历')}
      <h2 id="panel-title">行履</h2>
    </div>
    <ol class="chronicle" aria-label="求学与工作经历">${experience.map(({date,place,role,summary},i)=>
      `<li><button type="button" class="stage" id="stage-${i}" aria-controls="stage-detail">
        <span class="date">${date}</span>
        <span class="stage-title">${place}<small>${role}</small></span>
        <span class="stage-summary">${summary}</span>
        ${glyph('M9 5l7 7-7 7')}
      </button></li>`
    ).join('')}</ol>`;
}

function metrics(results = []) {
  if (!results.length) return '';
  return `<div class="results">${results.map(([name,value])=>`<div>${name}<b>${value}</b></div>`).join('')}</div>`;
}

function bindTopics(detail, topics, state) {
  const choices = detail.querySelectorAll('.work-topics button');
  const story = detail.querySelector('.work-story');
  function show(index) {
    state.topicByStage[state.index] = index;
    const {question, story:text, results} = topics[index];
    choices.forEach((button,i)=>button.setAttribute('aria-pressed',i === index));
    story.innerHTML = `<h4>${question}</h4><p>${text}</p>${metrics(results)}`;
  }
  choices.forEach((button,i)=>button.onclick = () => show(i));
  show(state.topicByStage[state.index] ?? 0);
}

// Keep a single detail panel. On small screens it follows the selected row.
function bindCareer(leaf, experience, state, signal) {
  const compact = matchMedia('(max-width:760px), (max-height:570px)');
  const stages = [...leaf.querySelectorAll('.stage')];
  const title = leaf.querySelector('#panel-title');
  const detail = document.createElement('section');
  detail.id = 'stage-detail';
  detail.setAttribute('aria-live','polite');
  detail.setAttribute('aria-atomic','true');

  function select(index, userAction = false) {
    const button = stages[index];
    const {place, title:heading, paragraphs, results, topics} = experience[index];
    const collapse = compact.matches && userAction && state.index === index && !detail.hidden;
    state.index = index;
    stages.forEach((stage,i) => {
      stage.removeAttribute(compact.matches ? 'aria-pressed' : 'aria-expanded');
      stage.setAttribute(compact.matches ? 'aria-expanded' : 'aria-pressed', !collapse && i === index);
    });
    detail.hidden = collapse;
    if (!collapse) {
      detail.innerHTML = `<span class="stage-place">${place}</span><h3>${heading}</h3>
        ${paragraphs.map(text=>`<p>${text}</p>`).join('')}
        ${metrics(results)}
        ${topics ? `<div class="work-topics" role="group" aria-label="工作主题">
          ${topics.map(({label})=>`<button type="button" aria-controls="work-story">${label}</button>`).join('')}
        </div><div class="work-story" id="work-story"></div>` : ''}`;
      if (topics) bindTopics(detail, topics, state);
      (compact.matches ? button : title).after(detail);
      if (userAction && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
        detail.animate([{opacity:.25, transform:'translateY(5px)'},{opacity:1, transform:'none'}], {duration:230});
      }
    }
    if (userAction && compact.matches) {
      const row = button.parentElement;
      const bounds = row.getBoundingClientRect();
      const viewport = leaf.getBoundingClientRect();
      if (bounds.top < viewport.top || bounds.bottom > viewport.bottom) {
        leaf.scrollTop += bounds.top - viewport.top - 12;
      }
    }
  }

  stages.forEach((button,i) => {
    button.onclick = () => select(i,true);
    button.onkeydown = event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const next = i + (event.key === 'ArrowDown' ? 1 : -1);
      if (!stages[next]) return;
      stages[next].focus({preventScroll:true});
      if (next !== state.index || detail.hidden) select(next,true);
      stages[next].scrollIntoView({block:'nearest'});
    };
  });
  compact.addEventListener('change',()=>select(state.index),{signal});
  select(state.index);
}

// The enlarged image uses a second native dialog so Escape returns to the same screenshot.
function bindGallery(root, gallery) {
  const frame = root.querySelector('.print-frame');
  const thumbnail = frame.querySelector('img');
  const choices = root.querySelectorAll('[data-picture]');
  const note = root.querySelector('.design-note');
  let selected = 0;
  function select(index) {
    selected = (index + gallery.length) % gallery.length;
    const [,file,caption,description] = gallery[selected];
    if (note) note.textContent = description || caption;
    thumbnail.src = new URL(file, import.meta.url);
    thumbnail.alt = caption;
    choices.forEach((choice,i) => choice.setAttribute('aria-pressed', i === selected));
  }
  choices.forEach((choice,i) => choice.onclick = () => select(i));
  select(0);
  frame.onclick = () => {
    const zoom = document.createElement('dialog');
    zoom.className = 'exhibit-zoom';
    zoom.setAttribute('aria-label', '项目截图');
    zoom.innerHTML = `<img alt=""><div><button aria-label="上一张">${arrow}</button>
      <span aria-live="polite"></span><button aria-label="下一张">${arrow}</button>
      <button aria-label="关闭大图">${icon('close')}</button></div>`;
    const image = zoom.querySelector('img');
    const [previous,next,close] = zoom.querySelectorAll('button');
    const show = step => {
      select(selected + step);
      image.src = thumbnail.src;
      image.alt = thumbnail.alt;
      zoom.querySelector('span').textContent = thumbnail.alt;
    };
    previous.onclick = () => show(-1);
    next.onclick = () => show(1);
    close.onclick = () => zoom.close();
    zoom.onclick = e => { if (e.target === zoom || e.target === image) zoom.close(); };
    zoom.onkeydown = e => navigate(e,show);
    zoom.onclose = () => zoom.remove();
    document.body.append(zoom);
    show(0);
    zoom.showModal();
  };
}

function navigate(event, move) {
  if (event.metaKey || event.altKey || event.ctrlKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  }
}

export function openPortfolio(panel, inner, profile, start = 0) {
  const dismiss=panel.querySelector('.panel-close button');
  if(dismiss&&!dismiss.querySelector('svg'))dismiss.innerHTML=icon('close');
  const chapters = ['卷首','Mystery','字幕 OCR','履历'];
  inner.innerHTML = `<article class="scroll-page" aria-labelledby="panel-title" tabindex="0"></article>
    <nav class="contents" aria-label="展卷目录">
      <button class="turn" aria-label="上一折">${arrow}</button>
      ${chapters.map((title,i)=>`<button data-turn="${i}"><span aria-hidden="true">${'壹贰叁肆'[i]}</span>${title}</button>`).join('')}
      ${journal('手记')}
      <button class="turn" aria-label="下一折">${arrow}</button>
    </nav>`;
  const leaf = inner.querySelector('article');
  const [back,forward] = inner.querySelectorAll('.turn');
  const entries = inner.querySelectorAll('nav [data-turn]');
  let current = -1;
  const careerState = {index:0,topicByStage:[]};
  let careerEvents;
  function turn(index) {
    if (!chapters[index] || current === index) return;
    careerEvents?.abort();
    const project = profile.projects[index-1];
    const inside = leaf.contains(document.activeElement);
    leaf.dataset.page = project ? 'project' : index === 0 ? 'cover' : 'career';
    leaf.innerHTML = project ? projectPage(project) : index === 0 ? cover(profile) : career(profile);
    if (project) bindGallery(leaf, project.gallery);
    else if (!index) leaf.querySelector('button').onclick = () => turn(1);
    else {
      careerEvents = new AbortController();
      bindCareer(leaf,profile.experience,careerState,careerEvents.signal);
    }
    entries.forEach((button,i)=>button.setAttribute('aria-current',index === i ? 'page' : 'false'));
    back.setAttribute('aria-disabled', index === 0);
    forward.setAttribute('aria-disabled', index === chapters.length-1);
    leaf.scrollTop = 0;
    if (inside) leaf.focus({preventScroll:true});
    if (current >= 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      leaf.animate([{opacity:.25,transform:`translateX(${index > current ? 18 : -18}px)`},
                    {opacity:1,transform:'none'}],{duration:310,easing:'ease-out'});
    }
    current = index;
  }
  entries.forEach((button,i)=>button.onclick = () => turn(i));
  back.onclick = () => turn(current-1);
  forward.onclick = () => turn(current+1);
  const onKey = e => navigate(e, step => turn(current+step));
  panel.addEventListener('keydown',onKey);
  panel.addEventListener('close',()=>{
    careerEvents?.abort();
    panel.removeEventListener('keydown',onKey);
  },{once:true});
  turn(entries[start] ? start : 0);
}
