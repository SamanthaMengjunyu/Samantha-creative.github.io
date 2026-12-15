import * as T from 'three';

// The original liquid is below the grinding slope. Raise it into the shallow
// part of the well, retaining the ink material and the pavilion light probes.
export function fillInkstone(objects,reduced){
  const pool=objects.find(o=>o.userData.interact==='inkstone'&&o.material.name.startsWith('活墨'));
  const level=.0246, center=new T.Vector3(.056,level,0);
  const surface=new T.PlaneGeometry(.067,.094);
  surface.rotateX(-Math.PI/2).translate(.042,level,0);
  pool.geometry=surface;
  pool.castShadow=false;
  const mat=pool.material;
  mat.color.setRGB(.0014,.0011,.001);
  mat.roughness=.075;
  const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  const age={value:2};
  mat.customProgramCacheKey=()=>key+'/wet-ink';
  mat.onBeforeCompile=(shader,renderer)=>{
    prev.call(mat,shader,renderer);
    shader.uniforms.inkAge=age;
    shader.vertexShader='varying vec2 inkPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      inkPoint=position.xz*1000.;
    `);
    shader.fragmentShader='varying vec2 inkPoint; uniform mat3 normalMatrix; uniform float inkAge;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Curving wet edge on the grinding stone and a rounded contact line at the rim.
        vec2 p=inkPoint;
        float slope=16.+.013*p.y*p.y+.32*sin(p.y*.41)+.23*cos(p.y*.67);
        vec2 sides=vec2(max(slope-p.x,p.x-72.2),abs(p.y)-45.5)+5.;
        float bank=5.-length(max(sides,0.))-min(max(sides.x,sides.y),0.);
        if(bank<0.) discard;
        // A small depression under the moving hairs, confined to the tip.
        vec2 local=p-vec2(56.,4.*sin(14.96*(inkAge+.16)));
        float press=smoothstep(0.,.05,inkAge)*(1.-smoothstep(.06,.24,inkAge));
        float dimple=press*exp(-dot(local,local)*.032);
        vec2 grad=local*dimple*.018;
        grad+=vec2(p.x<49.?1.:-1.,-.024*p.y)*.36*exp(-bank*1.6);
        normal=normalize(normal+normalMatrix*vec3(grad.x,0.,grad.y));
      `)
      .replace('#include <opaque_fragment>',`
        // Oblique skylight in the meniscus, interrupted by the reflected eaves.
        vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
        float y=p.y+eye.z*12.+grad.y*13.;
        float x=p.x-56.+.22*y+grad.x*19.+eye.x*14.;
        float sky=exp(-.0018*(x+9.)*(x+9.))*smoothstep(-15.,34.,y);
        float edge=exp(-bank*.79)*(.48+.32*sin(.104*y+.7)+.20*sin(.32*x));
        float streak=exp(-abs(x+9.+.012*y*y)*.38)*smoothstep(0.,22.,y);
        float glint=dimple*max(0.,dot(local,vec2(-.55,.83)));
        float shine=exp(-.04*(bank-4.)*(bank-4.))*smoothstep(26.,38.,-y);
        float highlight=.003+.039*sky+.14*edge+.13*streak+.024*shine
          +.009*glint;
        outgoingLight=outgoingLight*.48+vec3(.74,.84,.95)*highlight;
        #include <opaque_fragment>
      `);
  };
  const contact=center.clone();
  const rim=[[.08,.053],[-.08,.053],[-.08,-.053],[.08,-.053]];
  const corners=rim.map(()=>new T.Vector3());
  let began=-Infinity,interrupted=false;
  return {
    contact,corners,
    dip(now){began=now;interrupted=false},
    interrupt(){interrupted=true},
    update(now){
      const t=(now-began)/1000;
      age.value=reduced?2:T.MathUtils.clamp(t-.16,0,2);
      rim.forEach(([x,z],i)=>corners[i].set(x,.032,z).applyMatrix4(pool.matrixWorld));
      contact.copy(center).applyMatrix4(pool.matrixWorld);
      contact.y+=.021;
      if(t>=.42||reduced||interrupted)return false;
      // Clear the lip, press the hairs into the pool, then lift with a short sweep.
      contact.y-=.025*T.MathUtils.smoothstep(t,.075,.185)*(1-T.MathUtils.smoothstep(t,.24,.41));
      contact.z+=.004*Math.sin(2*Math.PI*t/.42);
      return true;
    }
  };
}
