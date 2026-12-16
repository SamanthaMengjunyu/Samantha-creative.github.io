import * as THREE from 'three';

const size = 64;
const screenVertex = `
      varying vec2 screenUV;
      void main() {
        screenUV = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `;

// Extract only bright emitters in linear light, then blur two directions
// at low resolution. Reuse the main pass, without re-rendering the garden.
function createGlow(target, camera) {
  const low = new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
  const blur = low.clone();
  const pass = new THREE.Scene();
  const uniforms = {inputMap:{value:null},axis:{value:new THREE.Vector2()},extract:{value:true}};
  const filter = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms, depthTest:false,depthWrite:false,toneMapped:false,vertexShader:screenVertex,
    fragmentShader:`
      varying vec2 screenUV;
      uniform sampler2D inputMap;
      uniform vec2 axis;
      uniform bool extract;
      vec3 bright(vec2 uv) {
        vec3 c = texture2D(inputMap,uv).rgb;
        float peak = max(max(c.r,c.g),c.b);
        return c * (max(0.,peak-.52)/max(peak,.001));
      }
      void main() {
        vec3 sum = vec3(0.);
        if (extract) {
          for(int i=0;i<4;i++) for(int j=0;j<4;j++)
            sum += bright(screenUV + (vec2(float(i),float(j))-1.5)*axis)*.0625;
        } else {
          sum = texture2D(inputMap,screenUV).rgb*.16;
          for(int i=1;i<=6;i++) {
            float f = float(i);
            vec2 delta = axis*f;
            sum += (texture2D(inputMap,screenUV+delta).rgb + texture2D(inputMap,screenUV-delta).rgb)*(.16*exp(-.08*f*f));
          }
        }
        gl_FragColor = vec4(sum,1.);
      }`
  }));
  filter.frustumCulled = false;
  pass.add(filter);
  function draw(renderer,source,destination,x,y,extract=false) {
    uniforms.axis.value.set(x,y);
    uniforms.inputMap.value=source.texture;
    uniforms.extract.value=extract;
    renderer.setRenderTarget(destination);
    renderer.render(pass,camera);
  }
  return renderer=>{
    const w = Math.ceil(target.width/4), h = Math.ceil(target.height/4);
    low.setSize(w,h);
    blur.setSize(w,h);
    draw(renderer,target,low,1/target.width,1/target.height,true);
    const spread = Math.max(.9,h/185);
    draw(renderer,low,blur,spread/w,0);
    draw(renderer,blur,low,0,spread/h);
    return low.texture;
  };
}

export async function loadDisplay(renderer, smallScreen) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null;
  const response = await fetch('./assets/finish/garden-agx.rgba');
  if (!response.ok) throw new Error('Unable to load the Blender display transform');
  const values = new Uint8Array(await response.arrayBuffer());
  if (values.length !== size ** 3 * 4) throw new Error('Invalid Blender display transform');

  // Linear Rec.709 to the original project's sRGB AgX Medium High Contrast view.
  const look = new THREE.Data3DTexture(values, size, size, size);
  look.minFilter = look.magFilter = THREE.LinearFilter;
  look.needsUpdate = true;
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: smallScreen ? 0 : 2,
    depthTexture: smallScreen ? null : new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    defines: smallScreen ? {} : { CONTACT_SHADOWS: 1 },
    uniforms: {
      glow: { value: null }, glowGain: { value: 0 },
      prior: { value: null }, blendBack: { value: 0 }, source: { value: target.texture }, look: { value: look }, exposure: { value: 1 },
      depth: { value: target.depthTexture }, inverseProjection: { value: new THREE.Matrix4() },
      projectionScale: { value: new THREE.Vector2() },
    },
    vertexShader: screenVertex,
    fragmentShader: `
      uniform sampler2D source, glow, prior;
      uniform float blendBack;
      uniform float glowGain;
      uniform highp sampler3D look;
      uniform float exposure;
      varying vec2 screenUV;
      #ifdef CONTACT_SHADOWS
      uniform sampler2D depth;
      uniform mat4 inverseProjection;
      uniform vec2 projectionScale;
      vec3 viewPosition(vec2 uv, float z) {
        vec4 p = inverseProjection * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
        return p.xyz / p.w;
      }
      float contactShadow() {
        float z = texture2D(depth, screenUV).r;
        vec3 p = viewPosition(screenUV, z);
        vec3 dx = dFdx(p), dy = dFdy(p);
        if (z >= .99999 || p.z < -14.0 || max(abs(dx.z), abs(dy.z)) > .09) return 1.0;
        vec3 normal = normalize(cross(dx, dy));
        const float radius = .31;
        vec2 stepSize = min(projectionScale * (radius / (-2.0 * p.z)), vec2(.16));
        vec2 px = 1./vec2(textureSize(depth,0));
        float blocked = 0.0;
        // Interleave close taps with a wider spiral. Avoid sampling
        // across the frame and ignore distant silhouettes at edges.
        for (int i = 0; i < 16; i++) {
          float angle = float(i) * 2.399963;
          float span = (float(i)+.5) / 16.;
          vec2 offset = vec2(cos(angle),sin(angle))*max(stepSize*span*span,px*1.5);
          vec2 uv = clamp(screenUV + offset,px*.5,1.-px*.5);
          vec3 delta = viewPosition(uv,texture2D(depth,uv).r)-p;
          float dist = length(delta);
          float facing = (dot(normal,delta)-.0018)/max(dist,.0001);
          blocked += smoothstep(.09,.76,facing)*(1.-smoothstep(.025,radius,dist));
        }
        return max(.42,1.-blocked*.069);
      }
      #endif
      void main() {
        vec3 radiance = max(vec3(0.0), texture2D(source, screenUV).rgb * exposure);
        #ifdef CONTACT_SHADOWS
          radiance *= contactShadow();
        #endif
        if (glowGain > 0.) radiance += texture2D(glow,screenUV).rgb * glowGain;
        vec3 encoded = clamp(log2(1.0 + 64.0 * radiance) / log2(4097.0), 0.0, 1.0);
        gl_FragColor = vec4(texture(look, (encoded * 63.0 + .5) / 64.0).rgb, 1.0);
        if(blendBack>0.) gl_FragColor=mix(gl_FragColor,texture2D(prior,screenUV),blendBack);
      }
    `,
  }));
  screen.frustumCulled = false;
  const canvasScene = new THREE.Scene();
  canvasScene.add(screen);
  const canvasCamera = new THREE.Camera();
  const resolution = new THREE.Vector2();
  const glow = smallScreen ? null : createGlow(target,canvasCamera);
  // Keep the previous graded frame on the GPU only while a section is changing.
  let prior, start=0, capture=false;
  const release=()=>{
    capture=false; start=0;
    screen.material.uniforms.prior.value=null;
    prior?.dispose(); prior=null;
  };
  return {
    dissolve(){capture=true},
    resize() {
      release();
      renderer.getDrawingBufferSize(resolution);
      target.setSize(resolution.x, resolution.y);
    },
    render(scene, camera, lamps = 0, moving = false) {
      const uniforms = screen.material.uniforms;
      uniforms.exposure.value = renderer.toneMappingExposure;
      uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
      const projection = camera.projectionMatrix.elements;
      uniforms.projectionScale.value.set(projection[0], projection[5]);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      uniforms.glowGain.value = glow ? .22 * THREE.MathUtils.smoothstep(lamps,.26,.95) : 0;
      if (uniforms.glowGain.value > 0) uniforms.glow.value = glow(renderer);
      renderer.setRenderTarget(null);
      if(moving || (start && performance.now()-start>=340))release();
      if(prior && !start)start=performance.now();
      uniforms.blendBack.value=prior ? 1-THREE.MathUtils.smoothstep(performance.now()-start,0,340) : 0;
      renderer.render(canvasScene, canvasCamera);
      if(capture){
        release();
        prior=new THREE.FramebufferTexture(resolution.x,resolution.y);
        renderer.copyFramebufferToTexture(prior);
        uniforms.prior.value=prior;
      }
    },
  };
}
