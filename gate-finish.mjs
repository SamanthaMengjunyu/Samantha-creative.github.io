import * as THREE from 'three';

// Work in metres so repeated stones and plants don't inherit identical stains.
const grain = /* glsl */ `
  varying vec3 gateP;
  varying vec3 gateN;
  float speck(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float grain(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(speck(i),speck(i+vec2(1.,0.)),f.x),
               mix(speck(i+vec2(0.,1.)),speck(i+1.),f.x),f.y);
  }
`;
const rock = /* glsl */ `
  // Project the colour scan along each face normal, including the inside
  // of pierced rocks. A top-down UV alone streaks on the vertical faces.
  vec3 w=pow(abs(normalize(gateN)),vec3(4.));
  w/=max(dot(w,vec3(1.)),.0001);
  vec3 p=gateP*1.14;
  vec3 stone=texture2D(map,p.zy).rgb*w.x+texture2D(map,p.xz).rgb*w.y
            +texture2D(map,p.xy).rgb*w.z;
  vec2 patchUV=p.xz+p.y*vec2(.52,1.21);
  float stain=grain(patchUV*4.)*.64+grain(patchUV*18.)*.36;
  float fine=grain(patchUV*82.);
  float foot=1.-smoothstep(-.03,.39,gateP.y);
  float green=smoothstep(.60,.85,stain+.19*foot+.135*(fine-.5)+.08*max(0.,gateN.y));
  stone*=vec3(.58,.63,.65)*(.77+.39*stain)*(1.-.38*foot);
  diffuseColor.rgb=mix(stone,stone*vec3(.36,.54,.21),green*.83);
`;
const paving = /* glsl */ `
  vec2 p=gateP.xz;
  float distanceN=clamp(-p.y-4.66,0.,3.89);
  float center=-3.52+.22*distanceN*smoothstep(0.,2.6,distanceN);
  float side=abs(p.x-center);
  float speckles=grain(p*71.);
  float stain=grain(p*3.)*.65+grain(p*14.)*.35;
  float edge=smoothstep(.39,.71,side+.16*(stain-.5))*(1.-smoothstep(8.45,9.22,-p.y));
  float joint=1.-smoothstep(.55,.999,gateN.y);
  float worn=clamp(.49*joint+.62*edge,0.,1.);
  diffuseColor.rgb*=mix(vec3(.91,.95,.97),vec3(.34,.42,.27),worn)
                    *(.76+.41*stain+.12*(speckles-.5));
`;
const earth = /* glsl */ `
  float fleck=grain(gateP.xz*62.);
  float moss=grain(gateP.xz*4.)*.6+grain(gateP.xz*17.)*.32+.16*fleck;
  diffuseColor.rgb*=mix(vec3(.55,.54,.41),vec3(.25,.41,.105),smoothstep(.40,.74,moss));
`;
const turf = /* glsl */ `
  float moss=grain(gateP.xz*16.)*.55+grain(gateP.xz*91.)*.45;
  diffuseColor.rgb*=mix(vec3(.23,.31,.18),vec3(1.4,1.17,.73),moss);
`;
const finish = { rock, paving, earth, turf };

export function surfaceVariants() {
  const local = new Map();
  return (mesh, kind) => {
    const source=mesh.material;
    const key=source.uuid + kind;
    if (!local.has(key)) {
      const mat=source.clone();
      if (kind==='rock') {
        // Soil normal maps are too strong for the weathered grey limestone.
        mat.normalScale.multiplyScalar(.32);
        mat.roughness=.92;
      }
      mat.customProgramCacheKey=()=> 'gate/' + kind;
      mat.onBeforeCompile = shader => {
        shader.vertexShader='varying vec3 gateP; varying vec3 gateN;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', `
            #include <begin_vertex>
            mat4 objectToGarden = modelMatrix;
            #ifdef USE_INSTANCING
              objectToGarden *= instanceMatrix;
            #endif
            gateP=(objectToGarden*vec4(position,1.)).xyz;
            gateN=normalize(mat3(objectToGarden)*normal);
          `);
        const texture = kind==='rock' && mat.map ? '' : '#include <map_fragment>\n';
        const treatment = kind==='rock' && !mat.map ? 'diffuseColor.rgb *= .65;' : finish[kind];
        shader.fragmentShader=grain+shader.fragmentShader.replace('#include <map_fragment>',texture+'{\n'+treatment+'\n}');
      };
      local.set(key,mat);
    }
    mesh.material=local.get(key);
  };
}

// Contact points come from the actual bevelled paving. Falling bamboo leaves
// collect against the edges with a few scattered singles across the walk.
export function pathLitter(root, stones, random) {
  const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.9);
  const xyz=[], tint=[], faces=[];
  for (let i=0;i<68;i++) {
    const d=.17+random()*3.44;
    const x=-3.52+.22*d*THREE.MathUtils.smoothstep(d,0,2.6)
      +(random()<.55?-1:1)*(i%7===0?random()*.48:.43+random()*.15);
    const z=-4.66-d;
    ray.ray.origin.set(x,.4,z);
    const hit=ray.intersectObjects(stones,false)[0];
    if (!hit || hit.face.normal.y<.95) continue;
    const a=random()*6.28, length=.043+.095*random(), width=.004+.008*random();
    const color=new THREE.Color([0x83702e,0x9a7b3c,0x66652b,0xb59149,0x5d5927][i%5]);
    const first=xyz.length/3;
    for(let j=0;j<=4;j++) {
      const t=j*.25, f=length*(t-.5), bend=Math.sin(t*Math.PI);
      for (const side of [-1,0,1]) {
        const l=width*bend*(side+.51);
        xyz.push(x+f*Math.cos(a)-l*Math.sin(a),hit.point.y+.0013+.0028*(1.-bend)+
          (side===0?.0015:0),z+f*Math.sin(a)+l*Math.cos(a));
        tint.push(...color.clone().multiplyScalar(side===0?1.24:.74).toArray());
      }
      if(j) for(let k=first+(j-1)*3;k<first+(j-1)*3+2;k++) faces.push(k,k+1,k+3,k+1,k+4,k+3);
    }
  }
  if (!faces.length) return;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  g.setIndex(faces);
  g.computeVertexNormals();
  const leaves=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.91}));
  leaves.name='月门 · 竹叶落径';
  root.add(leaves);
}
