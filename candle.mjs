import * as THREE from 'three';

// Object-space positions are in metres relative to the foot, exported from Blender.
const tip = new THREE.Vector3(.0026, .1675, .001);
const flameVertex = `
  varying vec3 section;
  varying vec3 eye;
  void main(){
    vec3 centre = modelMatrix[3].xyz;
    vec3 offset = (vec4(position.xy,0.,0.) * viewMatrix).xyz;
    section = offset * 1000.;
    eye = (cameraPosition - centre) * 1000.;
    gl_Position = projectionMatrix * viewMatrix * vec4(centre + offset,1.);
  }`;
const flameFragment = `
  varying vec3 section;
  varying vec3 eye;
  uniform float energy, lean, heightFactor, phase;
  void main(){
    vec3 ray = normalize(section - eye);
    // Integrate a tapered, hollow luminous mantle along the view ray in millimetres.
    float d = length(section);
    vec3 radiance = vec3(0.);
    if (d < 22.) {
      for(int i=0;i<36;i++){
        vec3 p = section + (float(i)-17.5)*ray;
        float h = (p.y + 10.)/(23.*heightFactor);
        if (h<=0. || h>=1.) continue;
        p.x -= lean*h*h + .48*sin(phase+h*6.)*h;
        p.z -= h*h*lean*.38;
        float radius = .06+4.9*pow(max(0.,sin(3.14159*pow(h,.64))),.69)*(1.-.68*h);
        float x = length(p.xz)/radius;
        float wall = exp(-12.*(x-.76)*(x-.76));
        float core = (1.-smoothstep(.12,1.,x))*smoothstep(.08,.36,h);
        float edge = smoothstep(0.,.1,h)*(1.-smoothstep(.78,1.,h));
        vec3 hue = mix(vec3(.11,.28,.69),vec3(3.,.76,.055),smoothstep(.055,.23,h));
        radiance += edge*(.56*wall*hue+core*vec3(3.45,1.65,.29));
      }
    }
    float glow = exp(-d*.115)*(1.-smoothstep(31.,45.,d));
    radiance += vec3(.38,.105,.019)*glow;
    if(max(radiance.r,radiance.b)<.0009) discard;
    gl_FragColor=vec4(radiance*energy,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function scatter(m, energy, dusk) {
  const kind = m.userData.candle;
  if (kind === 'brass') {
    // This tiny insert has no UV tangents. A brushed anisotropic lobe is unstable here.
    m.anisotropy = 0;
    m.metalness = .69;
    m.roughness = .48;
    return;
  }
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + '/candle/' + kind;
  if (kind === 'jade') {
    m.ior = 1.57;
    m.clearcoat = .13;
    m.clearcoatRoughness = .24;
  } else if (kind === 'wax') {
    m.ior = 1.44;
    m.specularIntensity = .62;
  }
  m.onBeforeCompile = function(shader, renderer) {
    before.call(this, shader, renderer);
    shader.uniforms.wickHeat = energy;
    shader.uniforms.candleDusk = dusk;
    shader.vertexShader = 'varying vec3 jadeP;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n jadeP = position * 1000.;');
    const response = {
      jade: `
        float rim = smoothstep(108.,119.,jadeP.y)*smoothstep(29.,40.,length(jadeP.xz));
        float waist = smoothstep(46.,60.,jadeP.y)*(1.-smoothstep(74.,90.,jadeP.y));
        float grazing = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        float cloud = clamp((diffuseColor.r-.22)*1.6,0.,1.);
        float thin = .12+.55*rim+.23*waist+.13*grazing;
        float thickness = .85+.18*cloud;
        float baseAO = .68+.32*smoothstep(0.,7.,jadeP.y);
        float cupAO = 1.-.26*(1.-smoothstep(9.,20.,length(jadeP.xz)))*step(104.,jadeP.y);
        diffuseColor.rgb *= baseAO*cupAO*(.88+.14*cloud);
        // Diffuse wrap through the cut rim, without glass-like screen refraction.
        totalEmissiveRadiance += diffuseColor.rgb*thickness*thin*
          (mix(vec3(.25,.29,.255),vec3(.048,.075,.091),candleDusk)
          + wickHeat*vec3(.72,.31,.075)*smoothstep(29.,119.,jadeP.y));
        roughnessFactor = clamp(.365-.096*cloud-.02*rim,.245,.39);
      `,
      wax: `
        float edge = smoothstep(153.,167.,jadeP.y);
        float side = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        float softness = exp(-max(0.,166.-jadeP.y)*.128);
        totalEmissiveRadiance += diffuseColor.rgb*(1.-.81*candleDusk)*(.039+.075*side);
        totalEmissiveRadiance += wickHeat*vec3(1.68,.38,.035)*softness*(.79+.34*edge);
        roughnessFactor -= edge*.085;
      `,
      wick: `totalEmissiveRadiance += vec3(1.5,.12,.009)*wickHeat*smoothstep(168.,172.,jadeP.y);`,
    }[kind];
    shader.fragmentShader = 'varying vec3 jadeP; uniform float wickHeat, candleDusk;\n' +
      shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n'+response);
  };
}

// Approximate the contact under the actual 45 mm foot and the partial shade
// cast by the wax dish. Use world coordinates on every board the foot can overlap.
function contact(m, anchor, heat) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + '/candle-occlusion';
  m.onBeforeCompile = function(shader, renderer) {
    before.call(this, shader, renderer);
    shader.uniforms.candleBase = { value: anchor };
    shader.uniforms.candleFlux = heat;
    shader.vertexShader = 'varying vec3 onBoard;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n onBoard = (modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 onBoard; uniform vec3 candleBase; uniform float candleFlux;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float radiusToBase = distance(onBoard.xz,candleBase.xz);
        float gap = max(radiusToBase-.044,0.);
        float contactShade = .57*exp(-gap*235.)+.29*exp(-gap*37.);
        float basinShade = .36*candleFlux*(1.-smoothstep(.059,.132,radiusToBase));
        outgoingLight *= (1.-contactShade)*(1.-basinShade);
        #include <opaque_fragment>
      `);
  };
}

// A broad, soft pool on the desk. Only the desk pack gets this contribution,
// so the pond, sky, shadow maps and the number of scene lights stay unchanged.
function deskBounce(material, level) {
  if (!material.isMeshStandardMaterial || material.userData.candle) return;
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '/reading-light';
  material.onBeforeCompile = function(shader,renderer) {
    before.call(this,shader,renderer);
    shader.uniforms.readingLight = level;
    shader.fragmentShader = 'uniform float readingLight;\n'+shader.fragmentShader.replace(
      '#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      vec3 deskPoint = cameraPosition - (vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 deskNormal = (vec4(normal,0.)*viewMatrix).xyz;
      vec3 toShade = vec3(-1.11,2.12,-1.52)-deskPoint;
      float bounce = readingLight*smoothstep(.9,1.14,deskPoint.y)
                   * (.34+.66*max(dot(deskNormal,normalize(toShade)),0.))
                   / (.64+.52*dot(toShade,toShade));
      reflectedLight.indirectDiffuse += vec3(1.,.69,.42)*diffuseColor.rgb*bounce;
      `);
  };
}

export function createCandle(scene, dusk, reducedMotion, button) {
  const heat = { value: 0 }, reading = { value: 0 };
  const uniforms = { energy:heat, lean:{value:0}, heightFactor:{value:1}, phase:{value:0} };
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(.092,.092), new THREE.ShaderMaterial({
    uniforms, vertexShader:flameVertex, fragmentShader:flameFragment,
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  }));
  flame.name = '灯芯 · 实时焰光';
  flame.userData.interact = 'candle';
  flame.renderOrder = 2;
  flame.visible = false;
  const lamp = new THREE.PointLight(0xffb461,0,1.18,2);
  // Reserve the dark point light up front. Loading the desk must not change
  // NUM_POINT_LIGHTS and recompile every material in the middle of a walk.
  scene.add(lamp);
  const centre = new THREE.Vector3();
  let installed = false, manual = null, lit = false, ramp = 0;
  function choose(next) {
    if (lit === next) return;
    lit = next;
    button.textContent = lit ? '吹熄' : '点烛';
    button.setAttribute('aria-label',button.textContent);
  }
  function install(root, objects) {
    const attached = new Set();
    root.traverse(node => {
      if (!node.isMesh || !node.material.userData.candle) return;
      node.userData.interact = 'candle';
      if (!objects.includes(node)) objects.push(node);
      if (attached.has(node.material)) return;
      attached.add(node.material);
      scatter(node.material,heat,dusk);
      if (node.material.userData.candle === 'wick') {
        centre.copy(tip).applyMatrix4(node.matrixWorld);
        centre.y += .010;
        installed = true;
      }
    });
    if (!installed) throw new Error('未找到青白玉烛台灯芯');
    const anchor = centre.clone().sub(tip);
    const boards = new Set(), surfaces = new Set();
    root.traverse(node => {
      if (node.isMesh) surfaces.add(node.material);
      if (node.isMesh && node.material && /黄花梨风格/.test(node.material.name)) boards.add(node.material);
    });
    for (const material of surfaces) deskBounce(material,reading);
    for (const material of boards) contact(material, anchor, heat);
    flame.position.copy(centre);
    scene.add(flame);
    objects.push(flame);
  }
  function update(dt, time, wind, atDesk) {
    if (!installed) return;
    choose(manual ?? (dusk.value > .46));
    ramp = reducedMotion ? Number(lit) : THREE.MathUtils.clamp(ramp + dt*(lit?3.8:-6.2),0,1);
    const strength = atDesk ? ramp*ramp*(3-2*ramp)*(.48+.42*dusk.value) : 0;
    reading.value = reducedMotion ? strength : THREE.MathUtils.damp(reading.value,strength,12,dt);
    if (reading.value < .0001) reading.value = 0;
    flame.visible = ramp > 0;
    if (!flame.visible) { lamp.intensity = heat.value = 0; return; }
    const t = reducedMotion ? 0 : time;
    const breeze = reducedMotion ? 0 : wind*(1.45+1.7*Math.sin(t*2.3)+.87*Math.sin(t*4.73)+.39*Math.cos(t*9.17));
    const pulse = reducedMotion ? 0 : .042*Math.sin(t*8.6)+.021*Math.sin(t*13.4)+.012*Math.cos(t*20.7);
    uniforms.phase.value = t*5.1;
    uniforms.lean.value = breeze + (lit?0:11*(1-ramp));
    uniforms.heightFactor.value = (.35+.65*ramp)*(1+pulse);
    heat.value = ramp*ramp*(3-2*ramp)*(1+pulse);
    lamp.position.copy(centre);
    lamp.position.x += breeze*.0003;
    lamp.intensity = heat.value*.083;
  }
  return { install, update, get lit() { return lit; }, toggle() { manual = !lit; choose(manual); return lit; } };
}
