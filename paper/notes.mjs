const nav = document.querySelector('nav');
const links = Array.from(nav.querySelectorAll('a'));
const entries = links.map(link => document.querySelector(link.hash));
const film = document.querySelector('video');
const pet = document.querySelector('#pet');
const toggle = document.querySelector('.playback button');
const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
// Keep the first GIF frame for visitors who prefer reduced motion.
const clip = pet.src;
let still;
function freezePet(){
  if(still || !pet.naturalWidth)return;
  const frame=document.createElement('canvas');
  frame.width=pet.naturalWidth;frame.height=pet.naturalHeight;
  frame.getContext('2d').drawImage(pet,0,0);
  still=frame.toDataURL();
  animatePet();
}
pet.addEventListener('load',freezePet,{once:true});
let active = -1;
let wantsMotion = !reducedMotion.matches;
let inView = false;

function markChapter() {
  const line = nav.offsetHeight + Math.min(160,innerHeight / 4);
  const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const current = atBottom ? links.length - 1 : Math.max(0,entries.findLastIndex(el => el.getBoundingClientRect().top <= line));
  if (current === active) return;
  links[active]?.removeAttribute('aria-current');
  links[current].setAttribute('aria-current','location');
  active = current;
}
addEventListener('scroll', markChapter, {passive:true});
addEventListener('resize',markChapter);
markChapter();

function animatePet() {
  const playing = inView && wantsMotion && !document.hidden;
  const target = playing ? clip : still;
  if (target && pet.src !== target) pet.src = target;
  pet.style.visibility=target?'visible':'hidden';
  toggle.textContent = playing ? '停止动图' : '播放动图';
}
freezePet();
animatePet();
toggle.hidden = false;
toggle.onclick = () => {
  wantsMotion = !wantsMotion;
  animatePet();
};
reducedMotion.onchange = e => { wantsMotion = !e.matches; animatePet(); };
document.addEventListener('visibilitychange',animatePet);
const observer = new IntersectionObserver(changes => {
  for(const change of changes) {
    if(change.target === film) {
      if (!change.isIntersecting) film.pause();
    } else {
      inView = change.isIntersecting;
      animatePet();
    }
  }
});
observer.observe(pet);
observer.observe(film);

const viewer = document.querySelector('dialog');
const image = viewer.querySelector('img');
for(const link of document.querySelectorAll('a.plate')) {
  link.addEventListener('click', event => {
    if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    film.pause();
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    viewer.showModal();
  });
}
viewer.onclick = event => {
  if(event.target === image || event.target === viewer) viewer.close();
};

// Place supporting plates beside the text on wide screens, within it on phones.
const compact = matchMedia('(max-width:760px)');
const supplements = [...document.querySelectorAll('.supplement')];
function arrangePlates(){
  for(const plate of supplements){
    const article = plate.closest('article');
    if(compact.matches) article.querySelectorAll('.essay > h3')[2].before(plate);
    else article.querySelector('.illustrations').append(plate);
  }
  markChapter();
}
compact.addEventListener('change',arrangePlates);
arrangePlates();
