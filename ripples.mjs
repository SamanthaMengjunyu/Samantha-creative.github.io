// Shared, metre-scale wave field. Filter crests smaller than a pixel in the distance.
export const rippleGLSL = `
  float waveRandom(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float windNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(waveRandom(i), waveRandom(i+vec2(1,0)), f.x),
               mix(waveRandom(i+vec2(0,1)), waveRandom(i+1.), f.x), f.y);
  }
  float drops(vec2 point, float seconds) {
    vec2 cell = floor(point);
    vec2 local = fract(point);
    float seed = waveRandom(cell);
    vec2 center = vec2(.19 + seed * .59, .17 + waveRandom(cell + 4.7) * .62);
    float phase = fract(seconds * .72 + seed * 15.3);
    float distanceToRing = abs(length(local - center) - .49 * phase);
    return (1.0 - smoothstep(.006, .021, distanceToRing)) * (1.0 - phase) * smoothstep(.0, .09, phase);
  }
  vec3 pondWaves(vec2 point, float seconds, float breeze, float rainfall, float pixel) {
    vec2 crest=point-gardenFlow.zw*.048;
    float swell = windNoise(crest * vec2(1.75,5.10));
    float channel = dot(point, vec2(3.5,11.)) - seconds*.92 + 3.4*swell;
    float crossWave = dot(point, vec2(-11.5,4.6)) + seconds*1.47 + swell*2.2;
    float detail = dot(crest,vec2(21.8,16.)) - seconds*2.76;
    vec2 slope = .054*vec2(.30,.95)*cos(channel) + .025*vec2(-.93,.37)*cos(crossWave)
               + .009*vec2(.81,.59)*cos(detail)*(1.-smoothstep(.04,.14,pixel));
    float rings = 0.;
    if (rainfall > .001 && pixel < .11) {
      rings = drops(point*4.4,seconds) + .6*drops(point*3.3+2.4,seconds);
      if(rainfall>.60) {
        rings += smoothstep(.60,.97,rainfall)*drops(point*6.9-2.7,seconds*1.6);
      }
      rings = min(1.6,rings)*rainfall*(1.-smoothstep(.01,.11,pixel));
    }
    slope *= (.56 + .48*breeze) * (1.-smoothstep(.10,.32,pixel));
    slope += vec2(rings,-rings)*.085;
    return vec3(slope, rings);
  }
`;
