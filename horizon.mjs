import { gateTextures, gateSky } from './gate-sky.mjs?weather=1';
import { rippleGLSL } from './ripples.mjs?weather=1';
import * as THREE from 'three';
import { climateAt } from './climate.mjs';

const root = './assets/finish/';
const azimuth = -2.6;
const directionOf = time => 'normalize(vec3(' + climateAt(time, 'sun').sun.join(',') + '))';

// Sample the same longitude at the distant shore and in the sky. At the wrap,
// a jump from 1 to 0 must not ask the GPU for the lowest-resolution mip.
export const horizonGLSL = `
  uniform sampler2D horizon;
  uniform mat3 horizonRotation;
  uniform float horizonStrength;
  uniform vec3 horizonPhase; // dawn, dusk, night (day is the remainder)
  uniform vec3 horizonAir;   // cloud, haze, rain
  uniform float horizonTime;
  uniform float horizonWind, windClock;
  uniform vec4 gardenFlow; // instantaneous wind XZ and accumulated travel
  uniform vec3 horizonWeather; // snow, cloud flash, strike direction
  uniform vec3 horizonSun, horizonTint;
  uniform sampler2D gardenField, willowLayersMap;
  ${rippleGLSL}

  #ifdef GATE_SKY
  ${gateSky}
  #endif
  float skyHash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float skyNoise(vec2 p) {
    vec2 a = floor(p), b = fract(p);
    b = b * b * (3. - 2. * b);
    return mix(mix(skyHash(a), skyHash(a + vec2(1,0)), b.x),
               mix(skyHash(a + vec2(0,1)), skyHash(a + 1.), b.x), b.y);
  }
  float skyCloud(vec2 p) {
    return skyNoise(p)*.55 + skyNoise(p*2.3 + 4.)*.29 + skyNoise(p*5.1)*.16;
  }
  float skyStars(vec3 dir) {
    vec2 p = dir.xz / (.42 + dir.y) * 86.;
    vec2 cell = floor(p);
    float seed = skyHash(cell);
    vec2 center = .25 + .5 * vec2(skyHash(cell+37.),skyHash(cell+63.));
    float size = .047 + .05 * seed;
    return smoothstep(.968,1.,seed) * (1.-smoothstep(.0,size,length(fract(p)-center)));
  }

  vec2 gardenUV(vec3 dir) {
    vec3 ray = horizonRotation * dir;
    return vec2(atan(ray.z, ray.x) * 0.159154943 + .5,
                asin(clamp(ray.y, -1., 1.)) * 0.318309886 + .5);
  }

  // Only the photographed green strands can pass this matte. Its green-blue
  // contrast also separates the tips from grey tile, plaster and tree trunks.
  float leafCover(vec3 c) {
    float green = max(c.g,.010);
    return smoothstep(.12,.44,(c.g-c.b)/green) *
           smoothstep(-.10,.046,(c.g-c.r)/green) * smoothstep(.002,.011,c.g);
  }

  vec3 willowLayers(vec3 dir, vec2 uv, vec2 dx, vec2 dy, vec3 base, inout vec4 field) {
    if (dir.y < -.36 || horizonWind == 0.) return base;
    vec2 slot = vec2(uv.x, (1.-uv.y)*1.6);
    vec2 controls = textureLod(willowLayersMap,slot,0.).rg;
    float tip = controls.r;
    if (tip < .002) return base;

    // Pendulum motion is tangent to the panorama, with a delayed response
    // toward the tips. Neighbouring strands share the slow part of the gust.
    float t = windClock;
    float phase = dot(dir.xz,vec2(21.6,-16.1));
    float lane = dot(dir.xz,vec2(58.,83.)) + dir.y*2.;
    float breeze = sin(t*1.53+phase-tip*.86) + .39*sin(t*2.92-phase*.65-tip);
    float swing = .74*breeze + .24*sin(t*2.13+lane) + .10*sin(t*3.5+lane*2.7);
    float weight = horizonWind*tip;
    float distance = weight * (.68*swing+.44*dot(gardenFlow.xy,vec2(dir.z,-dir.x))) * (1.78+.32*sin(phase*.37));
    vec2 shifted = uv + vec2(distance/1850.,-.052*distance*distance/925.);
    vec3 strand = textureGrad(horizon,shifted,dx,dy).rgb;
    float newCover = leafCover(strand), oldCover = leafCover(base);
    if (max(oldCover,newCover) < .001) return base;

    // Composite independently sampled foreground and stationary rear layers.
    // The signed lookup is discrete. Never interpolate across opposite edges.
    ivec2 ij = clamp(ivec2(slot*vec2(textureSize(willowLayersMap,0))),
                     ivec2(0),textureSize(willowLayersMap,0)-1);
    float lookup = floor(texelFetch(willowLayersMap,ij,0).g*255.+.5);
    vec3 behind = base;
    float uncovered = oldCover*(1.-newCover);
    if (uncovered > .001 && lookup > 0.) {
      vec2 backUv = uv + vec2((lookup-128.)/4096.,0.);
      behind = mix(base,textureGrad(horizon,backUv,dx,dy).rgb,oldCover);
    }
    float motion = smoothstep(.0,.48,abs(distance)*4.43);
    field = mix(field,textureGrad(gardenField,shifted,dx,dy),motion*newCover);
    return mix(base,mix(behind,strand,newCover),motion);
  }

  // Estimate direct and transmitted light on rounded crowns. The RG controls
  // encode horizontal/vertical slopes, B is branch cover, A is open water.
  vec3 illuminateBank(vec3 dir, vec2 uv, vec4 field, vec3 base, float sky, float lum) {
    float canopy = field.b;
    float surface = (1. - sky) * (1. - field.a);
    if (surface < .001) return base;
    vec3 L = horizonSun;
    vec3 facing = normalize(vec3(-dir.x, .0001, -dir.z));
    vec3 across = vec3(facing.z, 0., -facing.x);
    vec2 slope = (field.rg - vec2(127./255.)) * 2.;
    vec3 N = normalize(facing * (.93 - canopy*.41) + across*slope.x
                      + vec3(0.,slope.y + .28*canopy,0.));
    float side = dot(L,across);
    float backlit = max(0.,dot(dir,L));
    float lit = max(0.,dot(N,L));
    float scatter = canopy * pow(backlit,3.) * (.30+.70*max(0.,dot(N,-L)));
    float cloud = horizonAir.x;
    float night = horizonPhase.z;
    float low = horizonPhase.x + horizonPhase.y;
    float direct = (1.-.95*cloud) * (1.-.24*night);
    // Sample branch occupancy along the projected sunlight, at two distances
    // from the wall. The penumbra widens for the more distant canopy.
    float shade = 0.;
    if (dir.y < .48 && dir.y > -.11) {
      float bend = sin(windClock*1.53 + dot(dir.xz,vec2(13.,-9.)));
      vec2 offset = vec2(side,L.y*2.) / max(.38, dot(facing,L)+.45);
      offset.x += horizonWind*.088*bend;
      shade = textureLod(gardenField,uv + offset*.008,1.).b*.62
            + textureLod(gardenField,uv + offset*.019,2.).b*.38;
      // Even the shaded side receives less reflected skylight below branches.
      shade *= (1.-.68*canopy)*(.44+.56*smoothstep(-.43,.42,dot(facing,L)))
             * smoothstep(-.11,-.065,dir.y)*(1.-smoothstep(.35,.48,dir.y));
    }
    // Preserve small-scale detail while relaxing the original noon contrast.
    float soften = min(1.,low*.90 + night*.74 + cloud*.73);
    vec3 pigment = base * mix(1.,clamp(.78+.115/(.15+lum),.74,1.48),soften);
    float relief = .76*lit + scatter*.96;
    float skyFill = .75 + .14*max(0.,N.y);
    vec3 tint = mix(vec3(1.),horizonTint,.86);
    vec3 directional = pigment * (skyFill + tint*relief*(1.-.86*shade) - .36*shade);
    // Catch the low light at the sides of overlapping crowns.
    float edge = canopy * max(0., side*slope.x + L.y*slope.y);
    directional += tint * edge * (.044+.22*low+.08*night) * (1.-shade);
    directional += tint*(.046+.12*low+.055*night)*scatter*(.22+.78*sqrt(lum));
    directional += tint*.056*lit*(1.-shade)*smoothstep(.12,.58,lum);
    return mix(base, directional, surface * direct);
  }

  vec3 gardenRadiance(vec3 dir, vec2 uv, vec2 dx, vec2 dy) {
    dx.x -= round(dx.x);
    dy.x -= round(dy.x);
    vec4 field = textureGrad(gardenField,uv,dx,dy);
    vec2 sampleUv = uv;
    vec3 shimmer = vec3(0.);
    float openWater = field.a;
    float dawn = horizonPhase.x, dusk = horizonPhase.y, night = horizonPhase.z;
    float cloud = horizonAir.x, haze = horizonAir.y, rainAmount = horizonAir.z;
    float lowSun = dawn + dusk;
    float alt = dir.y;
    if (openWater > .001 && alt < -.02) {
      // Intersect the sightline with a virtual horizontal pond. Adjacent
      // texels near the horizon span progressively larger distances.
      float depth = max(.055,-alt);
      vec2 point = cameraPosition.xz + (cameraPosition.y+.163)*dir.xz/depth;
      float pixel = 3.14159*abs(cameraPosition.y+.163)*length(vec2(dx.y,dy.y))/(depth*depth);
      vec3 wave = pondWaves(point,horizonTime,horizonWind,rainAmount,pixel);
      float gust = .5 + .5*windNoise(point*.57 - gardenFlow.zw*.068);
      vec2 slope = wave.xy * (.62+.42*gust);
      vec3 normal = normalize(vec3(-slope.x,1.,-slope.y));
      vec3 reflected = reflect(dir,normal);
      vec2 delta = vec2(dot(slope,vec2(-dir.z,dir.x)),dot(slope,dir.xz));
      vec2 shifted = uv + delta*vec2(.008,.026)*openWater;
      float safe = textureGrad(gardenField,shifted,dx,dy).a;
      sampleUv = mix(uv,shifted,safe);
      float glimmer = max(0.,dot(reflected,horizonSun));
      float spec = (.15*pow(glimmer,64.) + 1.85*pow(glimmer,560.))*(1.-cloud);
      float crest = max(0.,reflected.y+alt);
      shimmer = openWater * (horizonTint*spec + vec3(.62,.81,1.)*
                (crest*(.082+.11*cloud) + .054*wave.z));
    }
    vec3 src = textureGrad(horizon,sampleUv,dx,dy).rgb;
    src = willowLayers(dir,uv,dx,dy,src,field);
    #ifdef GATE_SKY
    src = throughGate(dir,src);
    #endif
    // Identify sky through leaf gaps, excluding the white plaster below the ridges.
    float lum = dot(src, vec3(.213,.715,.072));
    float cool = src.b - min(src.r,src.g);
    float skyMask = smoothstep(.17,.26,alt) * smoothstep(.13,.43,src.b)
                  * smoothstep(-.025,.046,cool + .095*smoothstep(.54,.83,lum));
    float pond = 1. - smoothstep(-.22,-.058,alt);
    float skyInWater = pond * smoothstep(.012,.087,cool) * smoothstep(.06,.26,src.b);
    vec3 up = vec3(dir.x, abs(alt), dir.z);
    float east = max(0.,dot(up,${directionOf('dawn')}));
    float west = max(0.,dot(up,${directionOf('dusk')}));
    float lightSide = dawn * pow(east,5.) + dusk * pow(west,5.);
    float clear = 1. - cloud;
    float light = lightSide * clear;

    // Relight foliage and the wall differently from the sky. Compress hard sunny
    // highlights under cloud cover and preserve fine local contrast in the shade.
    vec3 land = mix(src,vec3(lum),min(.86,cloud*.34 + night*.66 + lowSun*.19));
    land *= mix(vec3(1.), vec3(.72,.91,1.10), cloud);
    land = mix(land, land/(.94 + 1.5*lum) + vec3(.009,.014,.018), cloud);
    land *= vec3(1.) + dawn*vec3(-.09,-.10,-.04) + dusk*vec3(-.20,-.48,-.24)
                       + night*vec3(-.72,-.46,.16);
    land += (land + .019) * vec3(1.18,.47,.075) * light * (.38 + 1.55*lum);
    land += vec3(.26,.106,.036) * pow(west,28.) * dusk * clear;
    land += vec3(.17,.115,.056) * pow(east,24.) * dawn * clear;
    land += vec3(.012,.029,.067) * night * (.55 + .45*up.y);

    vec3 result = illuminateBank(dir,uv,field,land,skyMask,lum);
    if (skyMask + skyInWater > .0001) {
      float height = smoothstep(.12,.89,up.y);
      float cloudDetail = smoothstep(.016,.45,src.r - src.b*.58);
      vec3 morning = mix(vec3(1.25,.88,.59),vec3(.29,.57,.91),height);
      vec3 sunset = mix(vec3(1.32,.43,.18),vec3(.095,.15,.43),height);
      vec3 midnight = mix(vec3(.12,.24,.51),vec3(.012,.037,.13),height);
      vec3 sky = src * max(0.,1. - lowSun - night)
               + morning*dawn + sunset*dusk + midnight*night;
      sky += vec3(.54,.33,.22) * cloudDetail * lowSun;
      sky += vec3(.075,.105,.17) * cloudDetail * night;
      sky += vec3(2.3,1.04,.35) * (pow(east,22.)*dawn + pow(west,22.)*dusk);
      if (night > .001 && clear > .0) {
        float moon = length(up - ${directionOf('night')});
        float disk = 1. - smoothstep(.015,.017,moon);
        sky += night * (vec3(.56,.73,1.) * (1.7*exp(-moon*10.) + .22*exp(-moon*2.))
                      + vec3(1.,.95,.82)*disk*16.
                      + vec3(1.8,2.1,2.6)*skyStars(up)*height);
      }
      if (cloud > .001) {
        vec2 plane = up.xz / (.18+up.y) * 2.35;
        float density = skyCloud(plane - gardenFlow.zw*.009);
        vec3 grey = mix(vec3(.78,.84,.89),vec3(.30,.39,.48),height) * (1.39 - density*.86);
        grey *= vec3(1.) - night*vec3(.87,.77,.59) - dusk*vec3(.19,.32,.29);
        sky = mix(sky,grey,cloud);
      }
      result = mix(result,sky,skyMask);
      result = mix(result,sky * (.24 + .46*lum),skyInWater * min(1.,lowSun+night+cloud));
    }

    // Restrict distant window light to the two covered galleries across the water.
    if (dusk + night > .001) {
      float gallery = max(step(.501,uv.x)*step(uv.x,.558),step(.655,uv.x)*step(uv.x,.713));
      float band = smoothstep(.501,.505,uv.y)*(1.-smoothstep(.523,.527,uv.y));
      float panes = smoothstep(.018,.19,lum) * smoothstep(-.02,.02,src.r-src.g+.012);
      float ripple = sin(alt*510. + 1.6*sin(dir.x*138.+horizonTime) - horizonTime*1.2);
      float reflection = smoothstep(.026,.08,-alt) * (1.-smoothstep(.08,.245,-alt));
      result += vec3(1.,.43,.105) * gallery * (.28*dusk + 1.85*night)
                * (band*panes + .083*reflection*openWater*(.56+.44*ripple));
    }

    if (horizonWeather.x>.001) {
      float snow=horizonWeather.x;
      float foliage=leafCover(src);
      float frosting=smoothstep(.035,.35,lum)*(.28+.65*foliage)*(1.-max(skyMask,openWater));
      vec3 snowLight=vec3(.65,.74,.86)*(1.-night*.73-dusk*.29);
      result=mix(result,vec3(dot(result,vec3(.21,.72,.07)))*vec3(.89,1.,1.11),snow*.47);
      result=mix(result,snowLight,snow*frosting*.78);
    }
    result += shimmer;
    // Direction-space mist passes continuously across the longitude seam.
    float mist = haze + dawn*.19*(1.-haze);
    if (mist > .001) {
      float drift = skyCloud(dir.xz*4.3 + vec2(0.,alt*10.) - gardenFlow.zw*.021);
      float bank = exp(-abs(alt - .015 + .06*(drift-.5)) * 4.7);
      float veil = clamp(mist * (.15 + bank*(.30+.56*drift)) * (1. - .66*pond),0.,.66);
      vec3 fog = vec3(.65,.77,.82) + dawn*vec3(.22,.035,-.12)
               - dusk*vec3(.06,.39,.47) - night*vec3(.57,.60,.51);
      result = mix(result, fog * (1.-.44*rainAmount), veil);
    }
    vec3 radiance=result*horizonStrength;
    if(horizonWeather.y>.001){
      vec3 strike=vec3(.87*cos(horizonWeather.z),.49,.87*sin(horizonWeather.z));
      float flash=pow(max(0.,dot(strike,up)),7.);
      radiance+=horizonWeather.y*vec3(.56,.72,1.)*(.55*result+(.29+flash*1.47)*skyMask+.054);
    }
    return radiance;
  }
  vec3 sampleGarden(vec3 direction) {
    vec3 dir = normalize(direction);
    vec2 uv = gardenUV(dir);
    return gardenRadiance(dir,uv,dFdx(uv),dFdy(uv));
  }
`;

// The file is a gzip-compressed RGBA grid. Row zero is the north pole.
async function loadField(file, width, height, layers = false) {
  const url = root + file;
  const response = await fetch(url).catch(() => fetch(url + '?retry=1'));
  if (!response.ok) throw new Error('Shading controls: ' + response.status);
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (data.byteLength !== width*height*(layers ? 2 : 4)) throw new Error('Invalid garden field');
  const map = new THREE.DataTexture(new Uint8Array(data),width,height,layers ? THREE.RGFormat : THREE.RGBAFormat);
  map.flipY = !layers;
  map.wrapS = THREE.RepeatWrapping;
  map.generateMipmaps = !layers;
  map.minFilter = layers ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export async function loadHorizon(scene, renderer, mobile, quick = false, environment=null, previous=null) {
  const loader = new THREE.TextureLoader();
  const limit = renderer.capabilities.maxTextureSize;
  const choice = new URLSearchParams(location.search).get('horizon');
  const rotation = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(-azimuth));

  async function landscape() {
    if (choice === 'original') return null;
    for (const width of [8192, 4096]) {
      if (width > limit || (quick && width>4096) || (width === 8192 && (choice === '4k' || (mobile && choice !== '8k')))) continue;
      if(previous?.image?.width===width && previous.image.height===width/2)return previous;
      try {
        const url=root+'garden-sunny-'+(width/1024)+'k.jpg';
        let map;
        if(width===8192 && previous && typeof createImageBitmap==='function'){
          // Decode and orient the full panorama before the render thread needs it.
          const response=await fetch(url);
          if(!response.ok)throw Error('Panorama '+response.status);
          const blob=await response.blob();
          try{
            const pixels=await createImageBitmap(blob,{imageOrientation:'flipY',colorSpaceConversion:'none'});
            map=new THREE.Texture(pixels);
            map.flipY=false;
            map.needsUpdate=true;
          }catch{map=await loader.loadAsync(url)}
        }else map=await loader.loadAsync(url);
        if (map.image.width !== width || map.image.height !== width / 2) {
          map.dispose();
          throw new Error('Unexpected panorama dimensions');
        }
        map.colorSpace = THREE.SRGBColorSpace;
        map.wrapS = THREE.RepeatWrapping;
        return map;
      } catch (error) {
        console.warn('Panorama unavailable at width', width, error);
      }
    }
    return null;
  }

  // Keep lighting on the original map. Building a second 8K environment cube
  // would use extra GPU memory and filter the visible trees a second time.
  const [light, photo, field, layers, gate] = await Promise.all([
    environment || loader.loadAsync(root + 'garden-horizon.png').catch(error => {
      console.warn('Original environment unavailable', error);
      return null;
    }),
    landscape(),
    (quick ? Promise.resolve(null) : loadField('garden-field.bin',2048,1024)).catch(error => {
      console.warn('Using flat garden controls', error);
      const flat = new THREE.DataTexture(new Uint8Array([127,127,0,0]),1,1);
      flat.needsUpdate = true;
      return flat;
    }),
    quick || choice === 'original' ? null : loadField('willow-layers.bin',4096,1280,true).catch(error => {
      console.warn('Using still willows', error);
      return null;
    }),
    quick ? null : gateTextures(loader, root),
  ]);
  let fieldMap = field;
  if (quick) {
    fieldMap = new THREE.DataTexture(new Uint8Array([127,127,0,0]),1,1);
    fieldMap.needsUpdate = true;
  }
  if (light) {
    light.colorSpace = THREE.SRGBColorSpace;
    light.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = light;
    scene.environmentRotation.y = azimuth;
  }
  if (!light && !photo) return null;
  const uniforms = {
    horizon: { value: photo || light },
    horizonRotation: { value: rotation },
    horizonStrength: { value: scene.backgroundIntensity },
    horizonPhase: { value: new THREE.Vector3() },
    horizonAir: { value: new THREE.Vector3() },
    horizonTime: { value: 0 },
    windClock: { value: 0 },
    gardenFlow: { value:new THREE.Vector4(1,0,0,0) },
    horizonWeather: { value:new THREE.Vector3() },
    horizonWind: { value: 0 },
    horizonSun: { value: new THREE.Vector3() },
    horizonTint: { value: new THREE.Color() },
    gardenField: { value: fieldMap },
    willowLayersMap: { value: photo ? layers : null },
  };
  if (!photo) {
    // Keep the lighting texture mapped for PMREM and sample its pixels directly for the sky.
    uniforms.horizon.value = light.clone();
    uniforms.horizon.value.mapping = THREE.UVMapping;
    uniforms.horizon.value.wrapS = THREE.RepeatWrapping;
  }

  const sky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...gate },
    defines: gate ? { GATE_SKY: 1 } : {},
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        // Exclude the orthographic pond-bed capture.
        gl_Position = projectionMatrix[2][3] == 0. ? vec4(2.,2.,2.,1.) : clip.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      ${horizonGLSL}
      void main() {
        gl_FragColor = vec4(sampleGarden(direction), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.name = '苏州荷塘 · 四时环景';
  sky.frustumCulled = false;
  sky.renderOrder = 1000;
  scene.background = null;
  scene.add(sky);
  return uniforms;
}
