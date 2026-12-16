import * as T from 'three';

// Reuse the ink and scanned material images that the final garden needs.
export function entryMaps(){
  const loader=new T.TextureLoader();
  const files={wood:'pbr/hardwood-c.jpg',stone:'pbr/stone-c.jpg'};
  for(const id of 'ABCDEFGH') files[id]='silk-ink-'+id+'.png';
  return Promise.all(Object.entries(files).map(async ([key,file])=>{
    try{
      const map=await loader.loadAsync('./assets/finish/'+file);
      map.flipY=false;
      if(key.length>1){
        map.wrapS=map.wrapT=T.RepeatWrapping;
        map.colorSpace=T.SRGBColorSpace;
      }
      return [key,map];
    }catch{ return [key,null] }
  })).then(rows=>Object.fromEntries(rows));
}

function project(mesh,kind){
  const g=mesh.geometry,p=g.attributes.position,uv=new T.BufferAttribute(new Float32Array(p.count*2),2);
  const v=new T.Vector3();
  mesh.updateWorldMatrix(true,false);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
    if(kind==='desk')uv.setXY(i,v.x*.65,v.z*1.82+v.y);
    else if(kind==='wood')uv.setXY(i,(v.x+v.z)*1.63,v.y*.52+v.z*.18);
    else uv.setXY(i,v.x*.87+v.y*.45,v.z*.87-v.y*.64);
  }
  g.setAttribute('uv',uv);
}
function finish(m,kind,frag){
  m.customProgramCacheKey=()=>'entry-'+kind;
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 entryPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n entryPos=(modelMatrix * vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 entryPos;\n'+shader.fragmentShader.replace('#include <map_fragment>',frag);
  };
}
export function finishEntry(groups,maps,gardenLight){
  const prepared=new Set();
  for(const [section,root] of groups){
    root.updateMatrixWorld(true);
    root.traverse(o=>{
      if(!o.isMesh)return;
      const m=o.material,name=m.name;
      const rock=/太湖石/.test(name);
      const timber=/亭廊|硬木|琴案/.test(name);
      if(!prepared.has(m)&&name.includes('琴案'))m.color.multiplyScalar(.57);
      const slab=/条石|青砖|墙面/.test(name);
      const leaf=/^莲叶 · 蜡质/.test(name);
      const ink=name.match(/([A-H]) · 平纹绢/);
      if((rock||leaf) && !o.geometry.hasAttribute('normal'))o.geometry.computeVertexNormals();
      if((timber||slab||rock)&&!o.geometry.hasAttribute('uv'))project(o,name.includes('琴案')?'desk':timber?'wood':'stone');
      if(prepared.has(m))return;
      prepared.add(m);
      m.flatShading=!(rock||leaf);
      if(ink && maps[ink[1]]){
        m.map=maps[ink[1]];
        m.transparent=true;m.depthWrite=false;m.side=T.FrontSide;
        finish(m,'silk',`
          float script=texture2D(map,vMapUv).r;
          float warp=sin(vMapUv.x*83.+.22*sin(vMapUv.y*21.));
          float cloud=.5+.5*sin(vMapUv.y*49.+3.*sin(vMapUv.x*11.));
          diffuseColor.rgb=mix(diffuseColor.rgb*(.95+.025*warp+.023*cloud),vec3(.024,.019,.013),script*.94);
          diffuseColor.a=.79+.18*script;
        `);
      }else if(leaf){
        finish(m,'leaf',`
          vec2 blade=entryPos.xz*13.+entryPos.y*3.;
          float speck=sin(blade.x*6.+sin(blade.y*7.))*sin(blade.y*4.2);
          diffuseColor.rgb*=vec3(.78,.94,1.12)*(.86+.10*sin(blade.x)*sin(blade.y)+.07*speck);
        `);
      }else if(timber && maps.wood){
        m.map=maps.wood;
        finish(m,'wood',`
          vec3 wood=texture2D(map,vMapUv).rgb;
          float grain=dot(wood,vec3(.42,.46,.12));
          diffuseColor.rgb*=clamp(.54+grain*2.5,.60,1.4)*(.70+.30*smoothstep(.33,.62,entryPos.y));
        `);
      }else if(rock && maps.stone){
        m.map=maps.stone;
        finish(m,'rock',`
          float coarse=texture2D(map,vMapUv*.94).g;
          float grit=texture2D(map,vMapUv*3.87).g;
          float stain=texture2D(map,vMapUv*.42).r;
          float wet=1.-smoothstep(-.16,.24,entryPos.y+.15*(stain-.5));
          vec3 moss=mix(vec3(1.),vec3(.55,.68,.34),smoothstep(.22,.54,stain)*(.45+.55*wet));
          diffuseColor.rgb*=clamp(.13+1.74*coarse+1.56*grit,.27,1.7)*moss*(1.-.49*wet);
        `);
      }else if(slab && maps.stone){
        m.map=maps.stone;
        finish(m,'masonry',`
          float cover=(1.-smoothstep(2.3,2.78,abs(entryPos.x+.75)))*(1.-smoothstep(-.68,.42,entryPos.z));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.61,.68),cover);
          float mottling=texture2D(map,vMapUv).g;
          diffuseColor.rgb*=clamp(.76+.62*mottling,.81,1.17)*(.73+.27*smoothstep(-.10,.14,entryPos.y));
        `);
      }
      gardenLight.install(m);
    });
  }
}

// The old proxy omits the relocated holder. Keep its silhouette and the brush
// hit target in one place while the writing tools are downloading.
export function setDesk(root,spot){
  const cup=new T.Group();
  cup.position.set(spot.x,1.1312,-spot.north);
  root.add(cup);
  function turned(parent,rt,rb,h,y,color,name){
    const m=new T.MeshStandardMaterial({color,roughness:.68});
    m.name=name;
    const o=new T.Mesh(new T.CylinderGeometry(rt,rb,h,24),m);
    o.position.y=y;
    o.castShadow=o.receiveShadow=true;
    parent.add(o);
    return o;
  }
  turned(cup,.044,.043,.103,.053,0x73431f,'硬木笔筒');
  turned(cup,.0445,.0445,.005,.009,0x462411,'筒足');
  turned(cup,.041,.041,.001,.105,0x26130a,'筒口');
  for(const [x,z,a,h] of [[.017,.013,-.105,.201],[-.014,-.008,.12,.183],[-.003,.014,.014,.193]]){
    const pen=new T.Group();
    pen.position.set(x,.01,z);pen.rotation.z=a;
    cup.add(pen);
    turned(pen,.0036,.0039,h,h/2,0xa3692c,'竹笔管');
    turned(pen,.0038,.004,.012,h-.004,0x422719,'笔箍');
    turned(pen,.001,.0042,.033,h+.018,0x231910,'笔锋');
  }
}
