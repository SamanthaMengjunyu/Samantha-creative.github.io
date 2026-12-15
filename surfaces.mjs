import * as THREE from 'three';

const base = './assets/finish/';
const scans = [
  ['条石 · 灰岩', 'slab', 'stone', .54],
  ['青砖 · 独立烧成', 'brick', 'brick', .54],
  ['灰瓦 · 烧结陶', 'tile', 'roof', .48],
  ['亭廊 · 栗壳广漆', 'timber', 'wood', .35],
  ['太湖石 · 风化', 'rock', 'soil', .72],
  ['墙面 · 蚀雨', 'wall', 'plaster', .57],
  ['院地 · 竹脚', 'earth', 'soil', .65],
  ['湿泥 · 矿物', 'earth', 'soil', .55],
  ['竹脚收边石', 'rock', 'soil', .67],
  ['岸缘片石', 'rock', 'soil', .64],
  ['有导管的旧硬木', 'hardwood', 'wood', .85],
  ['分区錾削青石', 'stone', 'stone', .76],
  ['润色花梨', 'pear', 'wood', .23],
  ['黄花梨风格框架', 'pear', 'wood', .23],
];
function physical(source) {
  if (source.isMeshPhysicalMaterial) return source;
  const m = new THREE.MeshPhysicalMaterial();
  const defines = m.defines;
  THREE.MeshStandardMaterial.prototype.copy.call(m, source);
  m.defines = defines;
  return m;
}

function normal(m, map, strength = 1) {
  m.normalMap = map;
  // glTF has flipped V. The meshes use derivative tangents, including newly added UVs.
  m.normalScale.set(strength, -strength);
}

function coat(m, weight, roughness, ior = 1.46) {
  m.clearcoat = weight;
  m.clearcoatRoughness = roughness;
  m.ior = ior;
  if (m.normalMap) {
    m.clearcoatNormalMap = m.normalMap;
    m.clearcoatNormalScale.copy(m.normalScale);
  }
}

function sheen(m, amount, roughness) {
  m.sheen = amount;
  m.sheenColor.setRGB(1, 1, 1);
  m.sheenRoughness = roughness;
}

// Keep the material-specific programs composable with the wind vertex shader.
function patch(m, key, edit) {
  const original = m.onBeforeCompile;
  const id = m.customProgramCacheKey() + '/' + key;
  m.customProgramCacheKey = () => id;
  m.onBeforeCompile = function(shader, renderer) {
    original.call(this, shader, renderer);
    edit(shader);
  };
}

export function createSurfaceFinish(renderer, anisotropy) {
  const loader = new THREE.TextureLoader();
  const textures = new Map();
  const variants = new Map();
  const dusk = { value: 0 };
  let probes;

  // Keep slots free for the meshes, horizon and reflection probes.
  const waiting = [];
  let inFlight = 0;
  async function requestMap(file) {
    if (inFlight >= 3) await new Promise(resolve => waiting.push(resolve));
    else inFlight++;
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          return await loader.loadAsync(base + file + (attempt ? '?retry=' + attempt : ''));
        } catch (error) {
          if (attempt === 3) {
            textures.delete(file);
            throw error;
          }
          await new Promise(resolve => setTimeout(resolve, 150 * 2 ** attempt));
        }
      }
    } finally {
      if (waiting.length) waiting.shift()();
      else inFlight--;
    }
  }

  // Load only maps referenced by this section. Different UV channels share the same pixels.
  async function texture(file, channel = 0, repeat = null) {
    if (!textures.has(file)) {
      const request = requestMap(file);
      textures.set(file, request.then(map => {
        map.flipY = false;
        map.anisotropy = anisotropy;
        if (/-c\.(jpg|png)$/.test(file)) map.colorSpace = THREE.SRGBColorSpace;
        if (!/cloud-|silk-ink/.test(file)) map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.needsUpdate = true;
        return map;
      }));
    }
    const src = await textures.get(file);
    if (!channel && !repeat) return src;
    const id = [file, channel, repeat].join('/');
    if (!variants.has(id)) {
      const map = src.clone();
      map.channel = channel;
      if (repeat) map.repeat.set(...repeat);
      variants.set(id, map);
    }
    return variants.get(id);
  }
  const pbr = (file, ...args) => texture('pbr/' + file, ...args);

  async function finish(m, section) {
    const name = m.name;
    if (name.startsWith('Bank/')) {
      const role = name.slice(5);
      // Both faces of each blade are modeled. Tint and the baked channels are linear.
      m.side = THREE.FrontSide;
      if (['crape', 'throat', 'hostleaf', 'myrtle', 'azalea', 'bark'].includes(role)) {
        // Azalea and crape myrtle share the tint pixels, but have distinct normal and ORM maps.
        const tint = role === 'myrtle' ? 'azalea' : role;
        const [paint, relief, packed] = await Promise.all([
          texture('bank/' + tint + '-tint.png'),
          texture('bank/' + role + '-n.png'),
          texture('bank/' + role + '-orm.png'),
        ]);
        m.map = paint;
        m.roughnessMap = m.aoMap = packed;
        m.roughness = 1;
        m.aoMapIntensity = .35;
        normal(m, relief, .84);
      }
      if (role !== 'twig' && role !== 'bark') {
        m.ior = 1.43;
        m.specularIntensity = .62;
        backlight(m, ['crape', 'throat', 'bud'].includes(role) ? .23 : .14);
      }
      return;
    }
    if (name.startsWith('SummerLotus/')) {
      // Closed petal walls have separate upper and lower charts.
      m.side = THREE.FrontSide;
      const part = name.slice('SummerLotus/'.length);
      if (part === 'calyx' || part.startsWith('petal_')) {
        const [paint, relief, packed] = await Promise.all(['c','n','r'].map(
          layer => texture('lotus/' + part + '-' + layer + '.png')
        ));
        m.map = paint;
        m.roughness = 1;
        m.roughnessMap = m.aoMap = packed;
        m.aoMapIntensity = .17;
        normal(m, relief, part === 'calyx' ? .8 : .40);
        coat(m, .012, .44, 1.42);
        m.specularIntensity = .5;
        backlight(m, part === 'calyx' ? .14 : .29);
      }
      return;
    }
    const baked = name.includes(' Web Bake');
    if (section === 'desk' && m.userData.relief) {
      // These meshes already contain the final Cycles bakes. Their GLB uses
      // R for coat weight, G for roughness and B for coat roughness (metallic=0).
      const stem = m.userData.relief;
      if (stem === 'paper') {
        m.ior = 1.44;
        m.specularIntensity = .48;
        sheen(m, .25, .75);
        return;
      }
      coat(m, 1, 1, stem === 'qin' ? 1.5 : 1.46);
      m.clearcoatMap = m.clearcoatRoughnessMap = m.roughnessMap;
      patch(m, 'coat-blue', shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>',
          THREE.ShaderChunk.lights_physical_fragment.replace('vClearcoatRoughnessMapUv ).y', 'vClearcoatRoughnessMapUv ).b'));
      });
      m.specularIntensity = {qin:.60, pot:.82, apron:.78, rim:.78, panel:.78}[stem] ?? 1;
      if (stem === 'panel') {
        m.aoMap = await pbr('panel-ao.png', m.map.channel);
        m.aoMapIntensity = .82;
      }
      return;
    }
    if (m.userData.curtain) {
      const scale = [17.1875, 87.8125];
      const [cloth, weave, rough, ao, clouds, ink] = await Promise.all([
        pbr('silk-c.png', 0, scale), texture('silk-normal.png', 0, scale),
        pbr('silk-r.png', 0, scale), pbr('silk-ao.png', 0, scale),
        pbr('cloud-' + name[0] + '.png'), texture('silk-ink-' + name[0] + '.png'),
      ]);
      finishSilk(m, cloth, weave, rough, ao, clouds, ink);
      return;
    }
    if (name.includes('缝边与杆套') || name.includes('绷框素绢')) {
      const scale = name.includes('绷框') ? [31.25, 31.25] : [17.1875, 87.8125];
      const [cloth, weave, rough] = await Promise.all([
        pbr('silk-c.png', 0, scale), texture('silk-normal.png', 0, scale), pbr('silk-r.png', 0, scale),
      ]);
      m.color.setRGB(1, .95, .84);
      m.map = cloth;
      normal(m, weave, .8);
      m.roughnessMap = rough;
      m.roughness = 1;
      sheen(m, .16, .58);
      return;
    }
    if (/^高模烘焙/.test(name)) {
      const wave = name.includes('卷浪');
      const stem = wave ? 'wave' : 'lotus';
      const tile = wave ? 'stone' : 'hardwood';
      const [color, rough, relief, occlusion] = await Promise.all([
        pbr(tile + '-c.jpg'), pbr(tile + '-r.jpg'), pbr(stem + '-n.png', 1), pbr(stem + '-ao.png', 1),
      ]);
      m.map = color;
      m.color.set(0xffffff);
      m.roughnessMap = rough;
      m.roughness = 1;
      normal(m, relief);
      m.aoMap = occlusion;
      m.aoMapIntensity = .64;
      m.specularIntensity = wave ? .60 : .70;
      patch(m, 'lamp-relief', shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec2 carving = texture2D(aoMap, vAoMapUv).rg;
          diffuseColor.rgb *= 1.0 + .64 * (carving.r - 1.0) + .26 * (carving.g - .5);
        `);
      });
      return;
    }
    if (/^莲叶 ·|petal_(inner|middle|outer)/.test(name)) {
      const leaf = name.startsWith('莲叶');
      const high = name.match(/高模\.00([5-9])$/);
      const stem = leaf ? (high ? 'leaf' + (Number(high[1]) - 5) : 'leaf')
        : 'petal-' + (name.includes('inner') ? 'in' : name.includes('middle') ? 'mid' : 'out');
      const [color, rough, relief] = await Promise.all([
        pbr(stem + '-c.jpg'), pbr(stem + '-r.png'), stem !== 'leaf' && pbr(stem + '-n.png'),
      ]);
      m.map = color;
      m.color.set(0xffffff);
      m.roughness = 1;
      m.roughnessMap = rough;
      if (relief) normal(m, relief);
      coat(m, .012, .44, leaf ? 1.44 : 1.42);
      m.specularIntensity = leaf ? .66 : .52;
      backlight(m, leaf ? .22 : .31);
      return;
    }
    if (name.startsWith('孝顺竹')) {
      const stem = name.includes('竹叶') ? 'blade' : name.includes('箨痕') ? 'joint' : 'stem';
      const [relief, packed] = await Promise.all([pbr(stem + '-n.png'), pbr(stem + '-r.png')]);
      normal(m, relief);
      m.roughnessMap = packed;
      m.roughness = 1;
      m.aoMap = packed;
      m.ior = 1.44;
      m.specularIntensity = .74;
      if (stem === 'blade') backlight(m, .27);
      return;
    }
    const scan = scans.find(([token]) => name.includes(token));
    if (scan) {
      const [, stem, file, strength] = scan;
      // Preserve unique UV atlases, including the dirt and wear along the paving.
      const channel = m.normalMap?.channel ?? (baked ? 0 : m.map?.channel ?? 0);
      const [relief, color, rough] = await Promise.all([
        texture(file + '-normal.jpg', channel),
        !baked && pbr(stem + '-c.jpg', channel), !baked && pbr(stem + '-r.jpg', channel),
      ]);
      normal(m, relief, strength);
      if (!baked) {
        m.map = color;
        m.color.set(0xffffff);
        m.roughness = 1;
        m.roughnessMap = rough;
      }
      if (stem === 'pear') coat(m, .105, .33);
      return;
    }
    if (/阔叶正反面|络石 · 对生叶|乔灌木叶肉/.test(name)) {
      backlight(m, .19);
    } else if (name.startsWith('活墨')) {
      m.ior = 1.333;
      m.roughness = .137;
      m.color.setRGB(.006, .007, .009);
    } else if (name.includes('铜合金')) {
      m.metalness = .88;
      m.roughness = .38;
      m.anisotropy = .26;
    } else if (name.includes('琴徽') || name.includes('灰青玉质')) {
      m.roughness = .31;
      coat(m, name.includes('琴徽') ? .21 : .17, .27);
    } else if (/^手卷 ·|^琴弦/.test(name)) {
      sheen(m, .35, .58);
    }
  }

  async function prepare(section, root) {
    const materials = new Map();
    const tasks = [];
    root.traverse(node => {
      if (!node.isMesh || node.userData.group?.startsWith('Proxy')) return;
      function convert(source) {
        const name = source.name;
        if (name.startsWith('Preview /')) return source;
        if (!node.geometry.hasAttribute('uv') && (scans.some(([s]) => name.includes(s)) || name.includes('缝边与杆套'))) {
          projectSurfaceUV(node, name);
        }
        if (materials.has(source)) return materials.get(source);
        const m = section === 'desk' || section === 'lamps' || section === 'pavilion'
          || /^Bank\/|^SummerLotus|^孝顺竹|^莲叶 ·|petal_/.test(name) ? physical(source) : source;
        materials.set(source, m);
        tasks.push(finish(m, section).catch(error => console.warn('Material fallback:', name, error)));
        return m;
      }
      node.material = Array.isArray(node.material) ? node.material.map(convert) : convert(node.material);
    });
    if (section === 'plants') {
      tasks.push(restoreFoliage(root).catch(error => console.warn('Foliage colors:', error)));
    }
    if (section === 'desk') {
      probes ??= pavilionProbes(renderer).catch(error => console.warn('Pavilion reflections:', error));
    }
    await Promise.all(tasks);
    if (section === 'desk') {
      const pair = await probes;
      if (pair) for (const material of materials.values()) reflectPavilion(material, pair, dusk);
    }
  }
  return { prepare, dusk };
}

async function restoreFoliage(root) {
  const [index, colors] = await Promise.all(['json', 'rgb'].map(async extension => {
    const url = base + 'pbr/foliage.' + extension + '?shore=5';
    const response = await fetch(url).catch(() => fetch(url + '&retry=1'));
    if (!response.ok) throw new Error(response.statusText);
    return extension === 'json' ? response.json() : new Uint8Array(await response.arrayBuffer());
  }));
  // The table is keyed by original GLB node name and follows Meshopt's decoded vertex order.
  const matched = [];
  root.traverse(mesh => {
    const span = index[mesh.userData.name];
    if (!mesh.isMesh || !span) return;
    const [start, count] = span;
    if (mesh.geometry.attributes.position.count !== count || 3 * (start + count) > colors.length) return;
    matched.push({ mesh, start, count });
  });
  if (matched.length !== Object.keys(index).length) throw new Error('Foliage mesh layout changed');
  for (const { mesh, start, count } of matched) {
    const rgb = new Float32Array(3 * count);
    for (let j = 0; j < rgb.length; j++) rgb[j] = (colors[start * 3 + j] / 255) ** 2;
    mesh.geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    mesh.material.vertexColors = true;
    mesh.material.color.set(0xffffff);
  }
}

function projectSurfaceUV(mesh, name) {
  const positions = mesh.geometry.getAttribute('position');
  const point = new THREE.Vector3();
  const uv = new Float32Array(positions.count * 2);
  const wall = /墙面|缝边/.test(name);
  const scale = /石|湿泥/.test(name) ? 1.39 : .625;
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
    uv[i * 2] = (wall ? point.x + point.z : point.x) * scale;
    uv[i * 2 + 1] = (wall ? -point.y : point.z) * scale;
  }
  mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Re-use the directional light after its shadow test for thin-surface transmission.
function backlight(m, amount) {
  patch(m, 'translucent-' + amount, shader => {
    const lights = THREE.ShaderChunk.lights_fragment_begin;
    const at = lights.indexOf('RE_Direct( directLight', lights.indexOf('getDirectionalLightInfo('));
    if (at < 0) return;
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>',
      lights.slice(0, at) + `
        reflectedLight.directDiffuse += directLight.color * material.diffuseColor * RECIPROCAL_PI
          * max(0.0, -dot(geometryNormal, directLight.direction)) * ${amount};
      ` + lights.slice(at));
  });
}

function finishSilk(m, cloth, weave, rough, ao, clouds, ink) {
  m.map = cloth;
  m.color.set(0xffffff);
  m.opacity = 1;
  m.ior = 1.54;
  m.specularIntensity = .64;
  sheen(m, .16, .58);
  normal(m, weave, 1.18);
  m.roughness = 1;
  m.roughnessMap = rough;
  patch(m, 'ink-cloud-weave', shader => {
    shader.uniforms.gardenInk = { value: ink };
    shader.uniforms.gardenCloud = { value: clouds };
    shader.uniforms.gardenWeave = { value: ao };
    shader.fragmentShader = `
      uniform sampler2D gardenInk, gardenCloud, gardenWeave;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 paperUv = vMapUv / vec2(17.1875, 87.8125);
      float thread = texture2D(gardenWeave, vMapUv).r;
      float cloud = texture2D(gardenCloud, paperUv).r * .59;
      float ink = texture2D(gardenInk, paperUv).r * mix(.75, 1., smoothstep(.79, 1., thread));
      vec3 fabric = mix(diffuseColor.rgb, vec3(.407,.319,.220), mix(.19,.015,smoothstep(.80,.98,thread)));
      fabric *= vec3(1.10,1.055,.975);
      fabric = mix(fabric, vec3(.347,.254,.156), cloud);
      diffuseColor.rgb = mix(fabric, vec3(.0284,.0242,.0185), ink);
      float grazing = 1. - abs(dot(normalize(vViewPosition), normalize(vNormal)));
      diffuseColor.a *= clamp(.59 + .28 * ink + .08 * cloud + .25 * grazing, .0, .97);
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor + .13 * cloud, .6445, ink);
    `);
  });
  backlight(m, .42);
}

async function pavilionProbes(renderer) {
  // Scene-linear half floats from the Blender tabletop, south-facing pond to the right.
  const images = await Promise.all(['day', 'dusk'].map(async time => {
    const response = await fetch(base + 'pbr/' + time + '.rgba16f');
    if (!response.ok) throw new Error(response.statusText);
    const rgba = new Uint16Array(await response.arrayBuffer());
    if (rgba.length !== 512 * 256 * 4) throw new Error('Invalid reflection probe');
    const map = new THREE.DataTexture(rgba, 512, 256, THREE.RGBAFormat, THREE.HalfFloatType);
    map.mapping = THREE.EquirectangularReflectionMapping;
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  }));
  const pmrem = new THREE.PMREMGenerator(renderer);
  try {
    return images.map(image => pmrem.fromEquirectangular(image).texture);
  } finally {
    images.forEach(image => image.dispose());
    pmrem.dispose();
  }
}

function reflectPavilion(m, [day, night], dusk) {
  m.envMap = day;
  m.envMapIntensity = 1;
  patch(m, 'pavilion-light', shader => {
    shader.uniforms.pavilionNight = { value: night };
    shader.uniforms.pavilionDusk = dusk;
    // Soft daylight returned by the pond reaches the front of objects under the deep eaves.
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', `
      #include <lights_fragment_maps>
      vec3 gardenNormal = inverseTransformDirection(geometryNormal, viewMatrix);
      float pondFill = max(0., dot(gardenNormal, normalize(vec3(.28, .64, .91))));
      irradiance += vec3(.34, .37, .40) * (.35 + pondFill) * (1. - pavilionDusk);
    `);
    const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment;
    shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `
      uniform sampler2D pavilionNight;
      uniform float pavilionDusk;
      vec4 pavilionRadiance(vec3 dir, float blur) {
        return mix(textureCubeUV(envMap, dir, blur), textureCubeUV(pavilionNight, dir, blur), pavilionDusk);
      }
    ` + chunk.replaceAll('textureCubeUV( envMap,', 'pavilionRadiance('));
  });
}
