import { shelterGLSL } from './weather-fx.mjs';
import * as THREE from 'three';

// Probe positions are cell centres, in world metres. Axes in the file are
// x, z, y. The last three channels hold a diffuse bounce for each sun angle.
const width = 160, height = 80, count = width * width * height;
const canopySize = 1024;
async function readLight() {
  const response = await fetch('./assets/finish/garden-light.bin');
  if (!response.ok) throw Error('No garden light volume');
  const unpacked = response.body.pipeThrough(new DecompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(unpacked).arrayBuffer());
  if (bytes.length !== count*4 + canopySize**2) throw Error('Unexpected garden light volume');
  const rgba = new Uint8Array(count*4);
  for (let c=0;c<4;c++) {
    for (let i=0;i<count;i++) rgba[4*i+c] = Math.min(255,bytes[c*count+i]*4);
  }
  const volume = new THREE.Data3DTexture(rgba, width, width, height);
  volume.minFilter = volume.magFilter = THREE.LinearFilter;
  volume.needsUpdate = true;
  const mask = bytes.subarray(count*4);
  for (let i=0;i<mask.length;i++) mask[i] = Math.min(255,mask[i]*4);
  const canopy = new THREE.DataTexture(mask,canopySize,canopySize,THREE.RedFormat);
  canopy.minFilter = THREE.LinearMipmapLinearFilter;
  canopy.magFilter = THREE.LinearFilter;
  canopy.wrapS = canopy.wrapT = THREE.RepeatWrapping;
  canopy.generateMipmaps = canopy.needsUpdate = true;
  return {volume, canopy};
}

const uniformsGLSL = `
  uniform highp sampler3D gardenLight;
  uniform sampler2D gardenCanopy;
  uniform vec3 gardenBounce;
  uniform vec3 gardenSun;
  uniform vec3 gardenEnergy; // bounce strength, rain, crown contrast
  uniform float gardenWind, gardenSnow;
  ${shelterGLSL}
  #ifdef COURT_STONE
    float legContact(vec2 p, vec2 span, float radius) {
      vec2 d = abs(abs(p)-span)-radius;
      float gap = length(max(d,0.));
      return .49*exp(-gap*105.)+.26*exp(-gap*21.);
    }
  #endif
`;

// Reconstruct the world position from the current pass's view matrix. This
// also works for instanced leaves, cloth, the pond mirror and the bed pass.
const lightGLSL = `
  vec3 courtPoint = cameraPosition - vViewPosition * mat3(viewMatrix);
  vec3 courtNormal = nonPerturbedNormal * mat3(viewMatrix);
  vec3 probeUV = (courtPoint + courtNormal * .105).xzy * vec3(.0625,.0625,.125) + vec3(.5,.5,.1);
  vec4 probeLight = texture(gardenLight,probeUV);
  float outdoor = smoothstep(.44,.50,max(abs(probeUV.x-.5),abs(probeUV.y-.5)));
  float skyView = mix(probeLight.r, .86, outdoor);
  float reflectedSun = dot(probeLight.gba,gardenBounce)*(1.-outdoor);
  // Project the tree crowns along the *same* sun ray on all surfaces.
  float toCrown = max(0.,6.8-courtPoint.y)/max(.245,gardenSun.y);
  vec2 branch = courtPoint.xz + toCrown*gardenSun.xz;
  branch += .025*vec2(sin(gardenWind+branch.y*1.6),cos(gardenWind*.77+branch.x*2.));
  float foliageCover = texture2D(gardenCanopy,branch/13.0,.4).r;
  float dapple = 1.-.69*foliageCover*gardenEnergy.z;
`;
const indirectGLSL = `
  // Sky and ground fill vary under the eaves. Limit darkening of polished
  // surfaces: their reflected environment is already baked at the table.
  float openness = smoothstep(.0,.82,skyView);
  float skyGain = mix(.665,1.18,openness);
  vec3 skyTint = mix(vec3(.96,1.,1.07),vec3(1.),openness);
  reflectedLight.indirectDiffuse *= skyTint * skyGain;
  reflectedLight.indirectSpecular *= mix(.73,1.,openness);
  vec3 returnLight = vec3(1.,.86,.65)*reflectedSun*gardenEnergy.x;
  reflectedLight.indirectDiffuse += material.diffuseColor * RECIPROCAL_PI * returnLight;
  #ifdef COURT_STONE
    // These feet are only 3–6 cm wide, smaller than one probe. Resolve
    // their contact on the pavilion floor independently of the sun angle.
    if (abs(courtPoint.y-.333)<.018 && courtNormal.y>.6) {
      vec2 tableP = courtPoint.xz + vec2(.75,1.69);
      vec2 chairP = courtPoint.xz + vec2(.4,2.54);
      chairP = mat2(.978,-.208,.208,.978)*chairP;
      float feet = legContact(tableP,vec2(.758,.335),.027)
                 + legContact(chairP,vec2(.225,.19),.018);
      float underTable = exp(-dot(tableP*vec2(1.06,1.94),tableP*vec2(1.06,1.94)));
      float underChair = exp(-dot(chairP,chairP)*9.);
      float grounding = (1.-feet)*(1.-.31*underTable-.28*underChair);
      reflectedLight.indirectDiffuse *= grounding;
      reflectedLight.indirectSpecular *= grounding;
      reflectedLight.directDiffuse *= 1.-.68*feet;
    }
  #endif
`;

export function createGardenLight() {
  const shared = {
    gardenLight:{value:null}, gardenCanopy:{value:null},
    gardenBounce:{value:new THREE.Vector3()}, gardenSun:{value:new THREE.Vector3()},
    gardenEnergy:{value:new THREE.Vector3()}, gardenWind:{value:0}, gardenSnow:{value:0},
  };
  const ready = readLight().then(({volume,canopy})=>{
    shared.gardenLight.value=volume;
    shared.gardenCanopy.value=canopy;
  }).catch(error=>console.warn('Using regular garden lighting',error));
  const prepared = new WeakSet();
  function install(m) {
    if (!shared.gardenLight.value || !m.isMeshStandardMaterial || prepared.has(m)) return;
    prepared.add(m);
    if (/^SummerLotus|^莲叶|^莲花|petal_/.test(m.name)) m.defines={...m.defines, POND_FLOWERS:1};
    if (m.name.startsWith('条石 · 灰岩')) m.defines = {...m.defines, COURT_STONE:1};
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + '/courtyard-light';
    m.onBeforeCompile = function(shader,renderer) {
      before.call(this,shader,renderer);
      Object.assign(shader.uniforms,shared);
      // Thin silk and foliage have already expanded lights_fragment_begin.
      const direct = 'getDirectionalLightInfo( directionalLight, directLight );';
      shader.fragmentShader = uniformsGLSL + shader.fragmentShader
        .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n'+lightGLSL)
        .replace('#include <clearcoat_normal_fragment_begin>', `
          #ifdef COURT_STONE
            // Covered paving stays dry. Retain the stone grain under a
            // broken water film on upward-facing, exposed stones.
            float wet = gardenEnergy.y * smoothstep(.19,.56,skyView)
                      * smoothstep(.22,.87,courtNormal.y);
            float film = wet * (.82+.18*texture2D(gardenCanopy,courtPoint.xz*.18).r);
            diffuseColor.rgb *= 1.-.31*film;
            roughnessFactor = mix(roughnessFactor,.21,film);
          #endif
          if(gardenSnow>.001 && courtNormal.y>.14 && courtPoint.y>-.16) {
            float cover=gardenExposure(courtPoint);
            float shade=smoothstep(.08,.58,skyView);
            float broken=texture2D(gardenCanopy,courtPoint.xz*.21+.31).r;
            float grain=texture2D(gardenCanopy,courtPoint.xz*1.41).r;
            float slope=smoothstep(.21,.89,courtNormal.y+.09*grain);
            float weight=gardenSnow*(.48+.52*shade)*cover*slope;
            // Warm water and the curled waxy surface retain less powder.
            #ifdef POND_FLOWERS
              weight*=.16+.33*broken+.12*grain;
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.26,.65,.09)))*vec3(.81,.93,1.),.51*gardenSnow);
            #else
              weight*=.38+.62*smoothstep(-.15,.025,courtPoint.y);
            #endif
            float settled=smoothstep(.052,.82,weight*(1.08-.34*broken-.15*grain));
            vec3 powder=vec3(.73,.81,.89)*(.83+.17*grain);
            diffuseColor.rgb=mix(diffuseColor.rgb,powder,.85*settled);
            roughnessFactor=mix(roughnessFactor,.92,settled);
          }
          #include <clearcoat_normal_fragment_begin>`)
        // Three computes zero attenuation beyond each fixture's radius. Avoid
        // the PBR evaluation (including cloth and clear coat) for black lights.
        .replaceAll('RE_Direct( directLight,', 'if (directLight.visible) RE_Direct( directLight,')
        .replace(direct,direct+'\n directLight.color *= dapple;')
        .replace('#include <aomap_fragment>',indirectGLSL+'\n#include <aomap_fragment>');
    };
  }
  function update(sun,phase,rain) {
    const {x:dawn,y:dusk,z:night} = phase;
    shared.gardenSun.value.copy(sun.position).normalize();
    shared.gardenBounce.value.set(dawn,Math.max(0,1-dawn-dusk-night),dusk);
    shared.gardenEnergy.value.set(.43*sun.intensity,rain,Math.min(1,sun.intensity*.72)*(1-night));
  }
  return {ready,install,update,wind:shared.gardenWind,snow:shared.gardenSnow};
}
