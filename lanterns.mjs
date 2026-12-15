import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Web world coordinates in metres, +Z points towards the pond.
// Reverse the middle bracket so all three shades read separately from the hall.
const corridor = [
  new THREE.Vector3(2.55, 2.56, -2.32),
  new THREE.Vector3(3.52, 2.56, -1.28),
  new THREE.Vector3(4.49, 2.56, -2.32),
];
// The rear corners turn onto the side fascias to clear the moon-gate wall.
const pondEave = .89, rearEave = -4.19;
const pavilion = [
  { frontX: -3.14, rearX: -3.44 },
  { frontX:  1.64, rearX:  1.94 },
];
const shadeScale = .74;
const bankLights = [
  // Centre of footing, rotation, light intensity, throw.
  [-3.755, .333, 1.55, .36, .44, 2.35],
  [4.54, .023, 1.285, -.21, .34, 1.68],
];
const windowHeight = .237;

export function addGardenLamps(scene, lights) {
  function point(x, y, z, intensity, range, color = 0xffae61) {
    const lamp = new THREE.PointLight(color, 0, range, 2);
    lamp.position.set(x, y, z);
    scene.add(lamp);
    lights.push({ lamp, intensity });
  }
  // One broad inward spill per corner, aimed below the timber and away
  // from the roof. Reuse the four original spots across both eaves.
  for (const {frontX, rearX} of pavilion) {
    for (const [x,z] of [[frontX, pondEave], [rearX, rearEave]]) {
      const front = z === pondEave;
      const lamp = new THREE.SpotLight(0xffc486, 0, 4.6, 1.50, .58, 2);
      lamp.position.set(x, 3.264, z);
      lamp.target.position.set(x - Math.sign(x) * (front ? .38 : .75), 2.77, z + (front ? -.75 : .38));
      scene.add(lamp, lamp.target);
      lights.push({ lamp, intensity: front ? 4.2 : 2.75 });
    }
  }
  for (const {x,y,z} of corridor) {
    point(x, y, z, z > -1.8 ? .86 : 1.04, 2.85, 0xffbb75);
  }
  point(2.91, .252, -.62, .52, 2.25); // east step
  point(-2.40, .246, -4.89, .67, 2.25); // moon gate
  point(-1.25, 1.96, -1.05, 1.45, 3.1, 0xffc489); // desk fill
  for (const [x, y, z, , intensity, range] of bankLights) {
    point(x, y + windowHeight, z, intensity, range);
  }
  // A shielded light tucked into the planting at the bend beyond the gate.
  const wash = new THREE.SpotLight(0xffc58b, 0, 4.3, .86, .86, 2);
  wash.position.set(-3.25, .42, -7.75);
  wash.target.position.set(-2.84, 1.41, -9.15);
  scene.add(wash, wash.target);
  lights.push({lamp:wash, intensity:4.8});
}

export function arrangeLanterns(root) {
  // Transform the entire fitting around the centre of the original shade.
  // The three exports split hinges, hook and frame across separate files.
  const pivot = new THREE.Vector3(3.55, 2.4896, -1.025);
  const silk = new Map();
  const copies = [];
  function repeat(part, dx, dz) {
    const copy = part.clone();
    copy.position.x += dx;
    copy.position.z += dz;
    copies.push(copy);
  }
  root.traverse(part => {
    if (!part.name.startsWith('六角素绢挂灯')) return;
    if (Math.abs(part.position.z - pondEave) < .2) {
      const {frontX, rearX} = pavilion.find(p => Math.abs(p.frontX - part.position.x) < .2);
      repeat(part, rearX - frontX, rearEave - pondEave);
      return;
    }
    if (part.position.distanceTo(pivot) > .3) return;
    part.position.sub(pivot).multiplyScalar(shadeScale).add(corridor[0]);
    part.scale.multiplyScalar(shadeScale);
    if (part.material?.userData.lamp) {
      const m = part.material;
      if (!silk.has(m)) {
        const copy = m.clone();
        copy.userData.corridor = true;
        silk.set(m,copy);
      }
      part.material = silk.get(m);
    }
    for (const target of corridor.slice(1)) {
      repeat(part, target.x - corridor[0].x, target.z - corridor[0].z);
    }
  });
  // Do not mutate the scene graph during traversal.
  root.add(...copies);

  const bronze = new THREE.MeshStandardMaterial({color:0x574835, metalness:.47, roughness:.49});
  // The hook crowns end at 3.439 m, the four fascia soffits at 3.445 m.
  const socket = new THREE.CylinderGeometry(.027,.019,.022,12);
  for (const {frontX, rearX} of pavilion) {
    for (const [x,z] of [[frontX, pondEave], [rearX, rearEave]]) {
      const mount = new THREE.Mesh(socket, bronze);
      mount.name = '琴亭 · 檐下吊座';
      mount.userData.fixture = true;
      mount.position.set(x,3.443,z);
      root.add(mount);
    }
  }
  // Short arm fixed to the inner face of each beam, with a socket for the hook.
  const arm = new THREE.Mesh(mergeGeometries([
    new THREE.BoxGeometry(.082,.11,.031).translate(0,.19,-.194),
    new THREE.BoxGeometry(.032,.029,.238).translate(0,.166,-.090),
    new THREE.CylinderGeometry(.022,.028,.021,12).translate(0,.15,0),
  ]), bronze);
  arm.userData.fixture = true;
  arm.name = '东廊 · 挑灯短臂';
  for (const centre of corridor) {
    const bracket = arm.clone();
    bracket.position.copy(centre);
    if (centre.z > -1.8) bracket.rotation.y = Math.PI;
    root.add(bracket);
  }
  addBankLights(root,bronze);
}

// Two small pierced bronze footlights. Keep the lattice off the luminous
// surface and share both geometries across the pond and the bamboo bed.
function addBankLights(root, metal) {
  const parts = [];
  function ring(bottom, top, y, h) {
    parts.push(new THREE.CylinderGeometry(top,bottom,h,6).translate(0,y+h*.5,0));
  }
  ring(.114,.114,-.078,.110);
  ring(.118,.089,.032,.023);
  ring(.082,.068,.055,.080);
  ring(.078,.113,.135,.022);
  ring(.114,.114,.157,.012);
  ring(.10,.10,.169,.013);
  ring(.10,.10,.292,.015);
  ring(.138,.138,.307,.009);
  ring(.138,.065,.316,.022);
  ring(.065,.023,.338,.023);
  ring(.023,.015,.361,.014);
  parts.push(new THREE.SphereGeometry(.013,10,6).translate(0,.38,0));
  for(let i=0;i<6;i++) {
    const angle = i*Math.PI/3;
    // Raised seams running down each facet of the cap.
    parts.push(new THREE.BoxGeometry(.004,.004,.079).rotateX(.294)
      .translate(0,.329,.1).rotateY(angle));
    parts.push(new THREE.BoxGeometry(.013,.118,.013).translate(0,windowHeight,.093).rotateY(angle));
    for (const y of [.196,.278]) {
      parts.push(new THREE.BoxGeometry(.094,.004,.004).translate(0,y,.081).rotateY(angle+Math.PI/6));
    }
  }
  const housing = mergeGeometries(parts);
  const patina = metal.clone();
  patina.vertexColors = true;
  const colors = [];
  const pos = housing.attributes.position;
  for (let i=0; i<pos.count; i++) {
    const y = pos.getY(i);
    const trim = Math.abs(y-.314)<.006 || Math.abs(y-.163)<.007 || y>.363;
    if (trim) colors.push(1.65,1.27,.85);
    else if (y>.32 || y<.15) colors.push(.46,.74,.87);
    else colors.push(.81,.77,.69);
  }
  housing.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const diffuser = new THREE.CylinderGeometry(.089,.089,.112,6);
  const glass = new THREE.MeshStandardMaterial({color:0xd6bb91, roughness:.62});
  glass.userData.lamp = glass.userData.bank = true;
  for(const [x,y,z,angle] of bankLights) {
    const body = new THREE.Mesh(housing,patina);
    const shade = new THREE.Mesh(diffuser,glass);
    body.userData.fixture = true;
    body.name = '岸边 · 铜棂小灯';
    shade.name = '岸边 · 暖纱';
    body.position.set(x,y,z);
    body.rotation.y = angle;
    shade.position.y = windowHeight;
    body.add(shade);
    root.add(body);
  }
}

export function prepareLamp(material) {
  if (material.name.includes('绷框素绢')) {
    const tucked = material.userData.corridor;
    material.emissive.setRGB(1, tucked ? .51 : .69, tucked ? .19 : .36);
    material.sheen = .15;
    material.specularIntensity = .30;
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 silkShade;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n silkShade = position;',
      );
      shader.fragmentShader = 'varying vec3 silkShade;\n' + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // The exported shade panels have a local height axis along Z.
        float heightFromFlame = (silkShade.z + .014) / .130;
        float widthFromCenter = length(silkShade.xy) / .060;
        float glow = exp(-1.7 * heightFromFlame * heightFromFlame
                         - .6 * widthFromCenter * widthFromCenter);
        totalEmissiveRadiance *= .50 + .88 * glow;`,
      );
    };
    return { material, night: tucked ? 1.03 : 1.65, flicker: 0 };
  }
  if (material.userData.bank) {
    material.emissive.setRGB(1,.52,.18);
    return {material, night: 1.05, flicker:0};
  }
  material.emissive.setRGB(1, .60, .26);
  return { material, night: .72, flicker: 0 };
}

export function lightLanterns(lights, finishes, level, time) {
  const flame = Math.sin(time * 6.8) + .42 * Math.sin(time * 10.7);
  for (const { lamp, intensity, flicker = 0 } of lights) {
    lamp.intensity = intensity * level * (1 + flicker * flame);
  }
  for (const { material, night, flicker } of finishes) {
    material.emissiveIntensity = night * level * (1 + flicker * flame);
  }
}
