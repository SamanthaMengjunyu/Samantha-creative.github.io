import { createSilk } from './silk.mjs';

const plantMotion = {
  bank: `
    float weight = .035 * smoothstep(.06, 2.36, p.y) + .009 * smoothstep(.06, .68, p.y);
  `,
  bamboo: `
    float bend = clamp((p.y - .08) / 4.0, 0.0, 1.0);
    float weight = .148 * bend * bend;
  `,
  foliage: `
    float bend = smoothstep(-.01, .95, p.y);
    float weight = .046 * bend;
  `,
  groundCover: `
    float bend = smoothstep(.013, .28, p.y);
    float weight = .019 * bend;
  `,
};

export function createBreeze(reducedMotion) {
  const silk=createSilk();
  const time = { value: 0 };
  const strength = { value: 0 };
  const direction={value:new Float32Array([1,0])};
  const prepared = new WeakSet();

  function install(mesh, material, pack) {
    if (reducedMotion || prepared.has(material)) return;
    const type = windType(mesh.name, material.name, pack);
    if (!type) return;
    prepared.add(material);
    if (type === 'cloth') return silk.install(mesh,material);
    const original = material.onBeforeCompile;
    const cacheKey = material.customProgramCacheKey();
    material.customProgramCacheKey = () => cacheKey + '/breeze-' + type;
    material.onBeforeCompile = function(shader, renderer) {
      original.call(this, shader, renderer);
      shader.uniforms.breezeTime = time;
      shader.uniforms.breezeStrength = strength;
      shader.uniforms.breezeDirection = direction;
      shader.vertexShader =
        'uniform float breezeTime;\nuniform float breezeStrength;\nuniform vec2 breezeDirection;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n' + movePlant(plantMotion[type]),
        );
    };
  }

  return {
    install,
    update(seconds, amount, motion, elapsed, air) {
      silk.update(elapsed,air);
      direction.value[0]=motion.x;direction.value[1]=motion.y;
      time.value = seconds;
      strength.value = amount;
    },
  };
}

function windType(meshName, materialName, pack) {
  if (pack === 'pavilion' && materialName.includes('平纹绢')) return 'cloth';
  if (pack !== 'plants' && pack !== 'background' && pack !== 'borders') return null;
  if (materialName.startsWith('Bank/')) return 'bank';
  if (materialName.startsWith('孝顺竹')) return 'bamboo';
  if (meshName.startsWith('莲')) return null;
  if (/阔叶正反面|东南岸灌木.*枝皮|茶褐细枝|玉簪花与花萼|乔灌木叶肉/.test(materialName)) return 'foliage';
  if (/^新植 ·|竹脚地被|岸边麦冬|湿岸鸢尾|石缝虎耳草|荷与垂蔓 · 茎|花药 · 琥珀黄/.test(materialName)) return 'groundCover';
  return null;
}

function movePlant(weight) {
  return `
    mat4 gardenMatrix = modelMatrix;
    #ifdef USE_INSTANCING
      gardenMatrix *= instanceMatrix;
    #endif
    vec3 p = (gardenMatrix * vec4(transformed, 1.0)).xyz;
    ${weight}
    float wave = dot(p.xz, vec2(.26,-.19)) - .61*dot(p.xz,breezeDirection);
    float gust = sin(breezeTime * 1.53 + wave) + .39 * sin(breezeTime * 2.92 - wave * .65);
    vec2 sway=breezeDirection*(.52+.57*gust)
             + vec2(-breezeDirection.y,breezeDirection.x)*.18*sin(breezeTime*2.13+wave);
    vec3 push=breezeStrength*weight*vec3(sway.x,.11*sin(breezeTime*2.06+wave),sway.y);
    // Convert the common world-space breeze back into this mesh or instance's local axes.
    vec3 axis = vec3(dot(gardenMatrix[0].xyz, gardenMatrix[0].xyz),
                     dot(gardenMatrix[1].xyz, gardenMatrix[1].xyz),
                     dot(gardenMatrix[2].xyz, gardenMatrix[2].xyz));
    transformed += (transpose(mat3(gardenMatrix)) * push) / max(axis, vec3(.0001));
  `;
}
