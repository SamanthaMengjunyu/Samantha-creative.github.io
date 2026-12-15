import * as THREE from 'three';

const { sin, cos, hypot } = Math;
const smooth = THREE.MathUtils.smoothstep;

// The top and underside have separate UV charts. Use local coordinates so
// the folds and branching veins meet on both sides of the blade.
function shapeLeaf(blade) {
  const high = blade.name.includes('立叶');
  const phase = (Number(blade.name.slice(-3)) || 0) * 2.399;
  const g = blade.geometry;
  g.computeBoundingBox();
  const size = g.boundingBox.getSize(new THREE.Vector3());
  const radius = (size.x + size.z) * .25;
  const pos = g.attributes.position;
  const veinsUV = new Float32Array(pos.count * 2);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; ++i) {
    const x = pos.getX(i), z = pos.getZ(i);
    const a = Math.atan2(z,x);
    const r = hypot(x,z) / radius;
    const lip = smooth(r, .69, 1.06);
    const fold = sin(4*a + phase + .7*r) + .62*sin(7*a - phase) + .27*sin(11*a + 2*r);
    const angle = a + .019*sin(a*5+phase) + .015*sin(a*3-r*4);
    const rib = cos(18*angle);
    // A shallow central hollow, expanding flutes, then a curled margin.
    // Keep the submerged stalk fixed and allow the floaters to touch water.
    const rise = high
      ? .117*r*r + .063*fold*r*r + lip*(.068 + .028*sin(13*a+phase))
      : .023*r*r + .029*fold*r*r + lip*(.059 + .033*sin(9*a+phase));
    const relief = (.006 + .011*r) * r * rib * (.86 + .24*sin(5*a + phase));
    let y = pos.getY(i) + radius * (rise - relief) * smooth(r,.04,.22);
    if (!high) y = Math.max(y, -.010);
    const curl = 1 - lip*(.044 + .023*fold + .017*sin(13*a-phase));
    pos.setXYZ(i, x*curl,y,z*curl);
    veinsUV[2*i] = r*cos(angle);
    veinsUV[2*i+1] = r*sin(angle);
    const core = 1-smooth(r,.035,.53);
    const green = .98 + .12*sin(phase) - .23*core + .085*fold*r - .07*rib*r;
    colors[i*3] = green*(.96 + .48*lip + .1*cos(phase));
    colors[i*3+1] = green*(1.04 + .16*lip);
    colors[i*3+2] = green*(1.35 - .51*lip + .16*sin(phase+1));
  }
  g.setAttribute('lotusCoord',new THREE.BufferAttribute(veinsUV,2));
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
}

// Only resolve the smaller branching veins when the leaf covers enough
// pixels. The geometry supplies the broad highlights even in reflection.
function leafFinish(m) {
  m.vertexColors = true;
  m.side = THREE.FrontSide;
  m.color.setRGB(1.72,1.7,1.64);
  m.roughness = 1.13;
  m.clearcoat = .035;
  m.specularIntensity = .54;
  const base = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => key + '/lotus-veins';
  m.onBeforeCompile = function(shader,renderer) {
    base.call(this,shader,renderer);
    shader.vertexShader = 'attribute vec2 lotusCoord; varying vec2 vDisk;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDisk=lotusCoord;');
    shader.fragmentShader = 'varying vec2 vDisk;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float rLeaf = length(vDisk);
      float pxLeaf = max(length(dFdx(vDisk)), length(dFdy(vDisk)));
      float spoke = atan(vDisk.y,vDisk.x+1e-7)*2.864789;
      float dVein = abs(fract(spoke+.5)-.5)*rLeaf*.349066;
      float width = mix(.005,.001,smoothstep(.08,.96,rLeaf));
      float primary = (1.-smoothstep(width*.24, width+pxLeaf, dVein))*width/(width+pxLeaf*.42);
      float fork = abs(fract((rLeaf-1.25*dVein-.006*sin(70.*dVein))*10. + .22*sin(spoke*2.094))-.5);
      float branches = (1.-smoothstep(.0,.02+pxLeaf*12.,fork))*(1.-smoothstep(.012,.091,dVein))
                      * (1.-smoothstep(.002,.022,pxLeaf));
      float veinMask = (primary + branches*.23)*smoothstep(.02,.10,rLeaf)*(1.-smoothstep(.71,1.0,rLeaf));
      float hilum = 1.-smoothstep(.018,.045+pxLeaf,rLeaf);
      diffuseColor.rgb *= 1. + vec3(.63,.38,.27)*veinMask + vec3(1.15,.69,.27)*hilum;
    `);
  };
}

function petals(node) {
  const g = node.geometry, pos = g.attributes.position;
  g.computeBoundingBox();
  const lo = g.boundingBox.min.y, span = g.boundingBox.max.y-lo;
  const colors = new Float32Array(3*pos.count);
  for (let i=0; i<pos.count; i++) {
    const t = (pos.getY(i)-lo)/span;
    const edge = smooth(t,.46,1);
    const depth = .68 + .32*smooth(t,.04,.46);
    colors[3*i] = depth*(1.03 + .19*edge);
    colors[3*i+1] = depth*(1.04 - .40*edge);
    colors[3*i+2] = depth*(.86 + .21*smooth(t,.05,.4) - .12*edge);
  }
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));
  node.material.vertexColors = true;
  node.material.color.setRGB(1.94,1.67,1.67);
}

// Rotate the entire crown about the junction so that the stamens, carpels
// and sepals stay in registration. The flower stalk stays rooted.
function openFlower(nodes, scale, tilt, lean) {
  const junction = nodes.find(n=>n.name.includes('flower_junction'));
  if (!junction) return;
  const pivot = junction.position;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,0,lean));
  for (const n of nodes) {
    if (/flower_peduncle|stem_papillae|flower_junction/.test(n.name)) continue;
    n.position.sub(pivot).multiplyScalar(scale).applyQuaternion(q).add(pivot);
    n.scale.multiplyScalar(scale);
    n.quaternion.premultiply(q);
    n.updateMatrixWorld(true);
  }
}

export function detailLotus(nodes) {
  openFlower(nodes.filter(n=>n.name.includes('粉白') && n.name.includes('东')),1.33,-.22,-.10);
  openFlower(nodes.filter(n=>n.name.includes('粉白') && n.name.includes('西')),1.39,-.49,-.17);
  openFlower(nodes.filter(n=>n.name.includes('半开')),1.18,-.07,-.11);
  const finished = new Set(), leaves = new Set();
  for (const node of nodes) {
    const {geometry, name, material:m} = node;
    // The original sparse vein tubes cut across folded areas. Replace
    // them with the surface-bound detail on both faces.
    if (name.includes('_vein')) {
      node.removeFromParent();
      continue;
    }
    if (finished.has(geometry)) continue;
    finished.add(geometry);
    if (name.includes('leaf_blade')) {
      if (name.includes('初卷叶')) continue;
      shapeLeaf(node);
      leaves.add(m);
    }
    if (name.includes('petal_')) petals(node);
    if (name.includes("stamen_anther")) m.color.setRGB(1.55,.74,.046);
    if (name.includes("flower_receptacle")) m.color.setRGB(.94,.65,.061);
  }
  // Keep the very narrow unfurling shoots on the original shader.
  const shoots = new Map();
  for (const node of nodes) {
    if (leaves.has(node.material) && !node.geometry.hasAttribute('lotusCoord')) {
      const m = node.material;
      if (!shoots.has(m)) {
        const copy = m.clone();
        copy.onBeforeCompile = m.onBeforeCompile;
        copy.customProgramCacheKey = m.customProgramCacheKey;
        copy.color.setRGB(1.37,1.52,1.18);
        shoots.set(m,copy);
      }
      node.material = shoots.get(m);
    }
  }
  for (const m of leaves) leafFinish(m);
}
