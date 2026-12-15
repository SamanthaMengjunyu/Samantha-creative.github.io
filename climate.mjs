// Scene lighting and the panorama receive the same weather/time blend.
// Coordinates use the web scene axes, with south along +Z.
const times = {
  dawn: { sky: 0xe1dbe4, floor: 0x999080, ambient: .92, sunlight: 2.04, exposure: 1.14,
    background: .77, water: 0x526665, reflection: .88, lamp: .12, fog: .013, color: 0xffcd92,
    sun: [.78, .34, .52], wind: .65, phase: [1,0,0] },
  day: { sky: 0xd1e2fa, floor: 0xb2a589, ambient: 1.02, sunlight: 3.74, exposure: 2 ** .29,
    background: 1, water: 0x3e544e, reflection: .92, lamp: 0, fog: .004, color: 0xfff0d6,
    sun: [-.576315, .615661, .537422], wind: .84, phase: [0,0,0] },
  dusk: { sky: 0xafa7cb, floor: 0x84747a, ambient: .88, sunlight: 1.56, exposure: 1.01,
    background: .48, water: 0x384256, reflection: .89, lamp: .76, fog: .012, color: 0xffae71,
    sun: [-.72, .29, .63], wind: .68, phase: [0,1,0] },
  night: { sky: 0x95b0df, floor: 0x606987, ambient: .72, sunlight: .48, exposure: 1,
    background: .175, water: 0x283b58, reflection: .88, lamp: 1, fog: .014, color: 0xa0c5ff,
    sun: [-.246, .418, .874], wind: .52, phase: [0,0,1] },
};

// Wind travels toward this angle in world XZ (+X east, +Z south).
// Heading, gust amplitude, directional meander, mean outdoor speed (m/s).
const winds = {
  sun: [-34,.13,.12,1.15], cloud: [23,.23,.25,1.9], mist: [-72,.10,.08,.36],
  rain: [54,.25,.19,2.2], downpour: [155,.31,.27,5.6], storm: [-138,.43,.36,14.8],
  snow: [-12,.19,.24,.77], blizzard: [125,.39,.34,3.7],
};
const conditions = {
  sun:   { cloud: 0, haze: 0, rain: 0, light: 1, direct: 1, diffuse: 1, fog: 0, wind: 1 },
  cloud: { cloud: .84, haze: .14, rain: 0, light: .80, direct: .22, diffuse: 1.28, fog: .009, wind: 1.16 },
  rain:  { cloud: 1, haze: .40, rain: .54, light: .59, direct: .06, diffuse: 1.18, fog: .024, wind: 1.48 },
  downpour: { cloud: 1, haze: .81, rain: 1, light: .48, direct: .028, diffuse: 1.09, fog: .041, wind: 1.98, shower: 1 },
  storm: { cloud: 1, haze: .89, rain: 1, light: .32, direct: .014, diffuse: .90, fog: .048, wind: 2.40, shower: 1 },
  snow: { cloud: .92, haze: .49, rain: 0, light: .92, direct: .17, diffuse: 1.29, fog: .033, wind: .51, snow: .27 },
  blizzard: { cloud: 1, haze: .81, rain: 0, light: .87, direct: .066, diffuse: 1.37, fog: .046, wind: 1.21, snow: 1 },
  mist:  { cloud: .43, haze: .63, rain: 0, light: .89, direct: .34, diffuse: 1.13, fog: .043, wind: .48 },
};

export const periods = Object.keys(times);

export function climateAt(time, weather) {
  const t = times[time], w = conditions[weather];
  const snow=w.snow || 0, shower=w.shower || 0;
  const [heading,gust,turn,speed]=winds[weather];
  return {
    ...t, snow, shower, squall:weather==='storm'?1:0, heading:heading*Math.PI/180, gust, turn, speed:speed*(.73+.33*t.wind),
    sky: snow ? (time==='night'?0x778da9:0xc9ddf0) : t.sky,
    floor: snow ? (time==='night'?0x8d9ab1:0xd7dadc) : t.floor, background: t.background * w.light, sunlight: t.sunlight * w.direct,
    ambient: t.ambient * w.diffuse, fog: t.fog + w.fog, wind: Math.min(1.24,t.wind * w.wind),
    lamp: t.lamp + (1 - t.lamp) * (.13 * w.rain + .07 * w.haze + .18 * shower + .09 * snow),
    reflection: t.reflection * (1 - .14 * w.rain - .21 * shower), air: [w.cloud, w.haze, w.rain],
  };
}
