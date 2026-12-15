import { mirrorRegion } from './mirror-region.mjs';
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { horizonGLSL } from './horizon.mjs?weather=1';

const waterHeight = -.163;
const bedNear = .004;
const bedFar = .85;

const lakeShader = {
  name: 'Courtyard water',
  uniforms: {
    tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() },
    color: { value: new THREE.Color(0x455951) }, time: { value: 0 },
    pondHits: {value: Array.from({length:6},()=>new THREE.Vector4(0,0,1,0))},
    rain: { value: 0 }, wind: { value: .84 }, glint: { value: .78 },
    sunshine: { value: 1 }, bedColor: { value: null }, bedDepth: { value: null },
    lightDir: { value: new THREE.Vector3() }, lightTint: { value: new THREE.Color() },
    bedBounds: { value: new THREE.Vector4() }, bedRange: { value: new THREE.Vector2(bedNear, bedFar) },
    horizon: { value: null }, horizonRotation: { value: new THREE.Matrix3() },
    horizonStrength: { value: 1 }, useHorizon: { value: 0 },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 refUv;
    varying vec3 worldPosition;
    void main() {
      vec4 point = vec4(position, 1.0);
      refUv = textureMatrix * point;
      worldPosition = (modelMatrix * point).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * point;
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 color;
    uniform float time;
    uniform float rain;
    uniform vec4 pondHits[6];
    uniform float wind;
    uniform float glint;
    uniform float sunshine;
    uniform vec3 lightDir, lightTint;
    uniform sampler2D bedColor;
    uniform sampler2D bedDepth;
    uniform vec4 bedBounds;
    uniform vec2 bedRange;
    ${horizonGLSL}
    uniform float useHorizon;
    varying vec4 refUv;
    varying vec3 worldPosition;
    vec2 bedUV(vec2 point) {
      return vec2(point.x - bedBounds.x, bedBounds.y - point.y) / bedBounds.zw;
    }
    float depthAt(vec2 point) {
      return mix(bedRange.x, bedRange.y, texture2D(bedDepth, bedUV(point)).r);
    }
    vec3 transmittedWater(vec2 point, vec3 viewDirection, vec3 normal) {
      vec3 ray = refract(-viewDirection, normal, 1.0 / 1.333);
      vec2 slope = ray.xz / max(-ray.y, .24);
      float firstDepth = depthAt(point);
      vec2 hit = point + slope * firstDepth;
      float depth = depthAt(hit);
      // The second sample follows the actual relief around submerged rocks and the bank.
      hit = point + slope * mix(firstDepth, depth, .64);
      vec2 uv = bedUV(hit);
      float distance = depth / max(-ray.y, .28);
      vec3 transmission = exp(-vec3(3.5, 2.1, 3.8) * distance);
      vec3 floorColor = texture2D(bedColor, uv).rgb;
      float coverage = 1.0 - smoothstep(bedRange.y - .05, bedRange.y, depth);
      vec3 body = color * .58;
      return mix(body, floorColor * .72, transmission * coverage);
    }
    vec3 reflectedWater(vec2 mirrorUv) {
      vec2 texel = 1.0 / vec2(textureSize(tDiffuse, 0));
      vec3 reflection = texture2D(tDiffuse, mirrorUv).rgb * .4;
      reflection += texture2D(tDiffuse, mirrorUv + texel * vec2(-1.5, -.7)).rgb * .15;
      reflection += texture2D(tDiffuse, mirrorUv + texel * vec2(1.5, -.7)).rgb * .15;
      reflection += texture2D(tDiffuse, mirrorUv + texel * vec2(-1.5, .7)).rgb * .15;
      reflection += texture2D(tDiffuse, mirrorUv + texel * vec2(1.5, .7)).rgb * .15;
      return reflection;
    }
    void main() {
      vec2 point = worldPosition.xz;
      vec3 viewDirection = normalize(cameraPosition - worldPosition);
      float pixel = min(.4, max(length(dFdx(point)),length(dFdy(point))));
      vec3 waves = pondWaves(point, time, wind, rain, pixel);
      float reach = smoothstep(1.8,9.,point.y);
      float gust = .5+.5*windNoise(point*.57-gardenFlow.zw*.068);
      vec2 slope = waves.xy * (.76+.46*gust);
      // Small, short-crested ripples break up broad mirrored tree shapes.
      float detail = sin(dot(point,vec2(8.2,64.))+slope.y*16.-time*2.4)
                    +.56*sin(dot(point,vec2(-16.5,101.))+slope.x*28.+time*2.15);
      slope.y += detail*(.006+.013*reach)*(.32+wind)*(1.-smoothstep(.032,.095,pixel));
      float circles = waves.z;
      // The closest audible drops add an inner splash and an expanding rim.
      // Keep reflection distortion within the existing mirror crop.
      if (rain>.001 && point.y<5.4 && pixel<.05) {
        for(int i=0;i<6;i++) {
          vec4 hit=pondHits[i];
          vec2 d=point-hit.xy;
          if(hit.z<.57 && dot(d,d)<.09) {
            float r=length(d), edge=.014+min(pixel,.022);
            float rim=1.-smoothstep(.0,edge,abs(r-.43*hit.z));
            float splash=(1.-smoothstep(.0,.038,r))*(1.-smoothstep(.0,.12,hit.z));
            circles+=(rim*2.4+splash*7.)*hit.w*(1.-smoothstep(.04,.57,hit.z));
          }
        }
      }
      vec3 surfaceNormal = normalize(vec3(-slope.x, 1.0, -slope.y));
      vec2 scatter = (viewMatrix * vec4(surfaceNormal.x, 0.0, surfaceNormal.z, 0.0)).xy;
      vec2 mirrorUv = clamp(refUv.xy / refUv.w + scatter * (.135+.155*reach), .003, .997);
      float cosTheta = clamp(dot(viewDirection, surfaceNormal), 0.0, 1.0);
      float fresnel = .07 + .93 * pow(1.0 - cosTheta, 3.8);
      vec3 body = transmittedWater(point, viewDirection, surfaceNormal);
      vec3 deep = color * vec3(.92,.81,.38);
      body = mix(body,deep,smoothstep(3.4,6.6,point.y));
      vec3 mirror = reflectedWater(mirrorUv) * glint;
      mirror *= mix(vec3(1.),vec3(1.03,1.,.81),smoothstep(1.1,5.2,point.y));
      vec3 water = mix(body,mirror,fresnel);
      water=mix(water,water*vec3(.81,.95,1.08)+vec3(.013,.022,.032)*horizonStrength,horizonWeather.x*.68);
      water += deep * (.21*reach);
      float highlight = pow(max(dot(surfaceNormal, normalize(lightDir + viewDirection)), 0.0), 112.0);
      water += lightTint * highlight * sunshine * .15 + circles * .018;
      if (useHorizon > 0.5) {
        // The distant bank occupies a fixed angular band of the panorama.
        // Keep the water in world space under the rocks and emerging lotus.
        vec3 ray = -viewDirection;
        vec2 uv = gardenUV(ray);
        vec2 dx = dFdx(uv), dy = dFdy(uv);
        float chop=.014*windNoise(point*vec2(.72,1.67))+.058*slope.y;
        float distant=1.-smoothstep(.105,.177,-ray.y+chop);
        float blend = smoothstep(6.2,9.,point.y)*distant;
        if (blend>0.) {
          vec3 farWater = gardenRadiance(ray,uv,dx,dy);
          water = mix(water,farWater,blend);
        }
      }
      gl_FragColor = vec4(water, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

export function createWater(source, smallScreen) {
  source.updateWorldMatrix(true, false);
  const geometry = source.geometry;
  const coordinates = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const vertices = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const cross = new THREE.Vector3(), tangent = new THREE.Vector3();
  const join = 5.5;
  const getIndex = i => index ? index.getX(i) : i;
  for (let i = 0; i < (index?.count ?? coordinates.count); i += 3) {
    a.fromBufferAttribute(coordinates, getIndex(i)).applyMatrix4(source.matrixWorld);
    b.fromBufferAttribute(coordinates, getIndex(i + 1)).applyMatrix4(source.matrixWorld);
    c.fromBufferAttribute(coordinates, getIndex(i + 2)).applyMatrix4(source.matrixWorld);
    if (Math.min(a.y, b.y, c.y) < -.206) continue;
    if (Math.min(a.z,b.z,c.z) >= join) continue;
    tangent.subVectors(c, a);
    cross.subVectors(b, a).cross(tangent);
    if (cross.y <= .000001) continue;
    vertices.push(a.x, -a.z, 0, b.x, -b.z, 0, c.x, -c.z, 0);
  }
  if (!vertices.length) return null;
  const nearWater = new THREE.Box3();
  for (let i=0; i<vertices.length; i+=3) {
    nearWater.expandByPoint(a.set(vertices[i],waterHeight,-vertices[i+1]));
  }
  nearWater.expandByScalar(.002);
  // Join within the curved shore, before the original water narrows.
  // Keep crossing triangles so the coplanar strip has no slivers of sky.
  vertices.push(-30,-join,0, -30,-31,0, 30,-join,0,
                 30,-join,0, -30,-31,0, 30,-31,0);
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  surface.computeBoundingSphere();
  surface.computeBoundingBox();
  const water = new Reflector(surface, {
    shader: lakeShader,
    color: 0x455951,
    clipBias: .0015,
    textureWidth: smallScreen ? 384 : 1024,
    textureHeight: smallScreen ? 256 : 768,
    multisample: smallScreen ? 0 : 2,
  });
  water.name = '池面实时倒影';
  water.rotation.x = -Math.PI / 2;
  water.position.y = waterHeight;
  // Keep the texel density of the original shallow-bed capture.
  const bed = surface.boundingBox.clone();
  bed.min.set(-4.8,-8.3,0);
  bed.max.x=4.8;
  attachPondBed(water, bed, smallScreen);
  // The long extension joining the panorama makes the bounding sphere
  // reach behind the viewer. Check the actual surface before drawing a mirror.
  const patches = [nearWater];
  for (let x=-30; x<30; x+=3) {
    const min = new THREE.Vector3(x,waterHeight,join);
    const max = new THREE.Vector3(x+3,waterHeight,31);
    patches.push(new THREE.Box3(min,max).expandByScalar(.002));
  }
  const poolFrustum = new THREE.Frustum(), clip = new THREE.Matrix4();
  water.checkView = camera => {
    poolFrustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    water.visible = patches.some(p => poolFrustum.intersectsBox(p));
    if (!water.visible) water.forceUpdate = true;
  };
  mirrorRegion(water, nearWater, join, waterHeight);
  const original = water.onBeforeRender.bind(water);
  const lastEye = new THREE.Vector3(100, 100, 100);
  const lastLook = new THREE.Quaternion();
  let last = -1000;
  water.onBeforeRender = function(renderer, scene, camera, ...rest) {
    const now = performance.now();
    const moved = lastEye.distanceToSquared(camera.position) > .0004 || lastLook.angleTo(camera.quaternion) > .018;
    if (!water.forceUpdate && now - last < (moved ? (smallScreen ? 170 : 95) : (smallScreen ? 440 : 310))) return;
    last = now;
    lastEye.copy(camera.position);
    lastLook.copy(camera.quaternion);
    original(renderer, scene, camera, ...rest);
    water.forceUpdate = false;
  };
  source.visible = false;
  return water;
}

function attachPondBed(water, bounds, smallScreen) {
  const margin = .76;
  const left = bounds.min.x - margin;
  const right = bounds.max.x + margin;
  const nearBank = -bounds.min.y + margin;
  const farBank = -bounds.max.y - margin;
  const width = right - left;
  const depth = nearBank - farBank;
  const captureWidth = smallScreen ? 512 : 896;
  const captureHeight = Math.ceil(captureWidth * depth / width);
  const capture = new THREE.WebGLRenderTarget(captureWidth, captureHeight, {
    depthTexture: new THREE.DepthTexture(captureWidth, captureHeight, THREE.UnsignedIntType),
  });
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, depth / 2, -depth / 2, 1 + bedNear, 1 + bedFar);
  const centerX = (left + right) / 2;
  const centerZ = (nearBank + farBank) / 2;
  camera.up.set(0, 0, -1);
  camera.position.set(centerX, waterHeight + 1, centerZ);
  camera.lookAt(centerX, waterHeight, centerZ);
  const uniforms = water.material.uniforms;
  uniforms.bedColor.value = capture.texture;
  uniforms.bedDepth.value = capture.depthTexture;
  uniforms.bedBounds.value.set(left, nearBank, width, depth);

  let dirty = true;
  water.invalidateBed = () => { dirty = true; };
  water.captureBed = (renderer, scene) => {
    if (!dirty) return;
    const background = scene.background;
    const target = renderer.getRenderTarget();
    const visible = water.visible;
    water.visible = false;
    scene.background = null;
    try {
      renderer.setRenderTarget(capture);
      renderer.render(scene, camera);
      dirty = false;
    } finally {
      renderer.setRenderTarget(target);
      scene.background = background;
      water.visible = visible;
    }
  };
}

export function setWaterHorizon(water, horizon) {
  if (!water || !horizon) return;
  Object.assign(water.material.uniforms, horizon);
  water.material.uniforms.useHorizon.value = 1;
}
