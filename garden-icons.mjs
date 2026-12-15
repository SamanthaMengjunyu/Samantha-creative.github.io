// Drawn on a 48-unit optical grid. The gate sits outside the symbol itself.
const fill = d => `<path fill="currentColor" stroke="none" d="${d}"/>`;
const line = d => `<path d="${d}"/>`;
const gold = shape => `<g class="gilt">${shape}</g>`;
const dot = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const gate = line('M6 43a27 27 0 1 1 36 0') +
  [1,-1].map(s => `<g transform="translate(24 0) scale(${s} 1)">`+
  line('M7 50c2-5 5-5 10-5 6 0 8-7 2-8-5-1-7 5-2 5')+'</g>').join('');
const roof = fill('M1 19Q12 23 24 9Q36 23 47 19Q39 31 24 14Q9 31 1 19M4 23Q24 29 44 23L40 28H8Z')+
  line('M12 25Q20 22 24 13Q28 22 36 25M10 28V41M38 28V41M15 28V41M33 28V41M6 42H42');
const sun = gold(dot(24,24,8.5)+Array.from({length:8},(_,i)=>
  `<g transform="rotate(${45*i} 24 24)">${fill('M24 2L26 9 24 13 22 9Z')}</g>`).join(''));
const cloud = fill('M1 26Q6 16 18 20C11 17 15 9 22 11C24 5 35 6 36 13C45 10 48 23 39 23C33 31 21 26 13 23Q6 21 1 26ZM22 22C32 27 38 15 29 14C23 13 21 20 28 19C25 17 28 15 30 17C33 20 28 23 22 22Z');
const halfSun = gold(fill('M11 30a13 13 0 0 1 26 0ZM3 26l6-1-1 3ZM45 26l-6-1 1 3ZM8 13l6 4-2 2ZM40 13l-6 4 2 2Z'));
const moon = gold(fill('M26 3A15 15 0 1 0 35 27A14 14 0 0 1 26 3Z'));
const flake = (x,y,size) => `<g transform="translate(${x} ${y}) scale(${size})" stroke-width="2.8">`+
  Array.from({length:6},(_,i)=>`<path transform="rotate(${60*i})" d="M0 0V-16M-5 -12L0 -8 5 -12"/>`).join('')+'</g>';
const shower = '<g transform="translate(1 -3) scale(.96)">'+cloud+'</g>';
// A moon gate with two small returning clouds. Leave the centre clear so
// the transport symbols stay legible even at the size of the garden toolbar.
const musicGate = gold(
  '<g stroke-width="1.85">'+line('M10 37a20 20 0 1 1 28 0')+
  line('M4 41C9 41 9 35 14 35C19 35 19 41 15 40C18 43 20 42 24 42C28 42 30 43 33 40C29 41 29 35 34 35C39 35 39 41 44 41')+'</g>'
);
const playback = musicGate+
  '<g class="play">'+fill('M18 13Q18 12 19.5 12.7L35 22.3Q36.2 23 35 23.7L19.5 33.1Q18 34 18 32.6Q19.5 23 18 13Z')+'</g>'+
  '<g class="pause">'+fill('M16 13L21 14V31L16 33Q17 23 16 13ZM27 14L32 13Q31 23 32 33L27 31Z')+'</g>';
const close = gold('<g stroke-width="1.7">'+line('M11 8A20 20 0 0 0 11 39M37 8A20 20 0 0 1 37 39')+'</g>'+
  fill('M24 39L28 43L24 47L20 43Z'))+
  fill('M13 12Q17 12 20 16Q30 28 37 34L31 33Q23 25 13 12Z')+
  fill('M33 11L36 14Q25 28 11 35Q25 23 33 11Z');
const glyphs = {
  sun,
  cloud: '<g transform="translate(0 -2)">'+cloud+'</g><g transform="translate(13 22) scale(.72)">'+cloud+'</g>',
  rain: '<g transform="translate(0 -3)">'+cloud+'</g>'+gold(fill('M16 26Q14 40 10 39Q5 38 16 26M28 27Q25 45 21 44Q15 43 28 27M40 26Q38 40 34 39Q29 38 40 26')),
  downpour: shower+gold(line('M12 27L6 38M20 28L12 43M28 28L21 41M36 27L28 43M43 26L38 36')),
  storm: shower+gold(fill('M24 25H34L26 33H33L16 47L21 36H15Z')+line('M12 27L7 37M41 26L36 36')),
  snow: shower+gold(flake(23,35,.61)+dot(8,29,2)+dot(39,31,2)),
  blizzard: gold(flake(24,24,1.24))+dot(8,10,2)+dot(40,38,2)+dot(42,11,1.6)+dot(6,37,1.6),
  mist: fill('M11 25L24 6Q27 1 31 7L36 15Q38 11 41 15L47 25L39 17L31 24L34 18L28 9L23 17L24 12ZM1 41Q11 25 16 31L27 42L13 33L9 38L10 35Z')+
    gold(fill('M2 12C30 12 -10 22 16 23C58 24 11 34 46 34C12 40 32 29 29 28C26 26 3 29 2 22Q1 18 9 16Q15 14 2 12Z')),
  dawn: halfSun+fill('M24 2L32 11H26V15H22V11H16Z')+
    line('M3 33H45M12 38H35M19 43H28'),
  day: '<g transform="translate(12 -1) scale(.5)">'+sun+'</g><g transform="translate(0 11) scale(1 .75)">'+roof+'</g>',
  dusk: fill('M24 15L32 6H26V2H22V6H16Z')+gold(fill('M10 29A14 14 0 0 1 37 26Q29 26 22 32Q16 29 10 29Z'))+
    line('M2 35Q10 28 24 35T46 34M23 35Q38 23 46 29M10 43Q20 41 29 37'),
  night: moon+fill('M34 5Q34 12 40 12Q34 12 34 19Q34 12 28 12Q34 12 34 5ZM42 16L44 20L47 21L44 22L42 26L41 22L37 21L41 20Z')+
    fill('M24 44Q17 39 24 32Q31 39 24 44M22 44Q13 44 10 36Q18 36 22 44M26 44Q35 44 38 36Q30 36 26 44'),
  auto: line('M8 12Q20 0 36 11M12 37Q28 48 40 36')+fill('M38 13L35 4L29 12ZM10 35L13 44L19 36Z')+
    gold(fill('M3 29A9 9 0 0 1 21 29ZM34 14A11 11 0 1 1 30 35A12 12 0 0 0 34 14Z'))+line('M12 14v2M3 18l2 2M21 18l-2 2'),
  seat: line('M10 29C11 22 4 24 4 17C4 1 44 1 44 17C44 24 37 22 38 29M9 28V44M39 28V44M10 37H38M5 29H43M11 9V22M37 9V22')+
    gold(fill('M18 6H30V27H18ZM21 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z')),
  stand: fill('M12 10C3 13 9 21 10 28C12 35 19 32 18 26C14 18 29 6 12 10ZM36 22C45 25 39 33 38 40C36 47 29 44 30 38C34 30 19 18 36 22Z')+
    dot(19,5,3)+dot(12,5,2.3)+dot(6,8,2)+dot(29,17,3)+dot(36,17,2.3)+dot(42,20,2),
  mute: line('M24 2V8M8 28Q12 24 12 17C12 5 36 5 36 17Q36 24 40 28ZM13 18Q18 14 24 18T35 18M24 28V34')+
    gold(dot(24,31,2.6)+fill('M24 33Q11 33 14 46Q25 42 24 33Z')),
  help: line('M11 17C11 1 37 1 37 16C37 25 24 23 24 32')+gold(dot(24,41,2.8)),
  home: roof+gold(dot(24,7,3))+line('M15 35H33M19 36V41M29 36V41'),
  playback, close,
};
export function icon(name,framed=false) {
  return `<svg data-icon="${name}" aria-hidden="true" focusable="false" viewBox="${framed?'-8 -8 64 64':'0 0 48 48'}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><g fill-rule="evenodd">${glyphs[name]}</g>${framed?'<g class="gate" stroke-width="1.8">'+gate+'</g>':''}</svg>`;
}
