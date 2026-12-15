import * as T from './vendor/three/build/three.module.min.js';
import {inscription} from './garden-inscription.mjs';

// Composite the live model, the paper and the hand-painted inscription in
// one pass. The transparent parts expose the real pond camera underneath.
export function ricePaper(renderer,reduced,report){
  const scene=new T.Scene(),camera=new T.Camera();
  const target=new T.WebGLRenderTarget(1,1,{samples:2});
  const grain=new Uint8Array(256*256);
  for(let i=0;i<grain.length;i++)grain[i]=Math.random()*256;
  const noise=new T.DataTexture(grain,256,256,T.RedFormat);
  noise.minFilter=noise.magFilter=T.LinearFilter;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true;
  const uniforms={
    model:{value:target.texture},fibres:{value:noise},paint:{value:null},
    sheet:{value:new T.Vector4()},size:{value:new T.Vector2()},
    written:{value:-1},wash:{value:0}
  };
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=vec2(uv.x,1.-uv.y);
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D model,fibres,paint;
      uniform vec2 size;
      uniform vec4 sheet;
      uniform float written,wash;
      float n(vec2 p){return texture2D(fibres,p/256.).r;}
      float cloud(vec2 p){
        return .47*n(p)+.27*n(p*2.41)+.15*n(p*5.7)+.075*n(p*14.)+.035*n(p*35.);
      }
      void main(){
        vec2 p=st*size;
        float tooth=n(p*.86);
        float fibre=n(p*vec2(.16,.68));
        float haze=cloud(p*.006);
        float edge=smoothstep(.21,.73,length(st-.5));
        vec3 paper=vec3(.968,.946,.877)+.055*(haze-.5)-edge*vec3(.074,.059,.045);
        paper+=.036*(tooth-.5)+.021*(fibre-.5);
        // Pale ink foothills bleed into the two outside margins.
        float bank=(st.y-.58)+.20*abs(st.x-.5)+.23*(haze-.5)+.04*(cloud(p*.027)-.5);
        float mist=smoothstep(.22,.58,abs(st.x-.5))*exp(-3.*abs(bank));
        paper-=vec3(.18,.132,.094)*mist*(.32+smoothstep(-.012,.026,bank));
        vec4 garden=texture2D(model,vec2(st.x,1.-st.y));
        vec3 col=paper*(1.-garden.a)+garden.rgb;
        vec2 q=(p-sheet.xy)/sheet.zw+.5;
        if(written>=0.&&min(q.x,q.y)>0.&&max(q.x,q.y)<1.){
          vec4 brush=texture2D(paint,q);
          float t=dot(brush.rg,vec2(256.,1.))*(255./65535.)/max(.001,brush.a);
          float coverage=written>=1.?1.:1.-smoothstep(written-.003,written+.001,t);
          col=mix(col,vec3(.055,.077,.065)+.044*(tooth-.5),brush.b*coverage);
        }
        float alpha=1.;
        if(wash>0.){
          // Each character wets the paper at a different speed. Coarser
          // blooms join first, with fine capillary fringes along the edge.
          float scale=length(size);
          float dist=2.;
          for(int i=0;i<7;i++){
            float f=float(i);
            float x=f<3.?(f+.5)*.14:.51+(f-3.)*.14;
            vec2 origin=sheet.xy+vec2((x-.5)*sheet.z,sin(5.*f)*sheet.w*.18);
            dist=min(dist,length((p-origin)*vec2(1.,.86))/scale+.011*sin(f*7.));
          }
          float tide=cloud(p*.014+vec2(haze,0.));
          float pulp=(haze-.5)*.18+(tide-.5)*.135+(tooth-.5)*.009;
          // First diffuse the original brush texture into the paper fibres.
          // Its coarser mip levels supply a soft halo around the dry edges.
          float wet=smoothstep(0.,.21,wash);
          if(written>=0.&&wash<.4){
            vec2 seep=q+vec2(tide-.5,haze-.5)*wet*vec2(.055,.21);
            float ink=texture2D(paint,clamp(seep,0.,1.),wet*4.8).b;
            float bleed=1.-smoothstep(.45,.62,max(abs(q.x-.5),abs(q.y-.5)));
            col=mix(col,vec3(.05,.085,.08),smoothstep(.02,.42,ink)*bleed*wet*.85);
          }
          float flow=dist-.93*pow(wash,1.43)+pulp*smoothstep(.0,.29,wash);
          float plume=(1.-smoothstep(-.012,.046,flow))*smoothstep(.06,.23,wash);
          float pigment=1.-smoothstep(-.10,.005,flow);
          float dilute=clamp(.26+.75*(haze-.5)+.48*(tide-.5)+.32*(1.-pigment),.02,.86);
          vec3 soot=mix(vec3(.035,.074,.066),vec3(.67,.73,.68),dilute)+.028*tooth;
          col=mix(col,soot,plume*(.54+.46*pigment));
          vec2 pond=(p-size*vec2(.5,.31))/scale;
          float open=length(pond)+pulp*1.5-1.04*pow(max(0.,wash-.21),1.28);
          alpha=mix(1.,smoothstep(-.055,.04,open),smoothstep(.21,.38,wash));
          alpha*=1.-smoothstep(.89,1.,wash);
        }
        gl_FragColor=vec4(col*alpha,alpha);
      }`
  }));
  quad.frustumCulled=false;
  scene.add(quad);
  let stops,disposed=false,pen=0,release=0,waiting=0;
  inscription().then(({data,w,h,stops:times})=>{
    if(disposed||release>0)return;
    const art=new T.DataTexture(data,w,h);
    art.generateMipmaps=true;
    art.minFilter=T.LinearMipmapLinearFilter;art.magFilter=T.LinearFilter;art.needsUpdate=true;
    uniforms.paint.value=art;stops=times;
  }).catch(()=>{if(!disposed){stops=null;report('lettering-fallback')}});
  return {
    resize(width,height,ratio){
      target.setSize(Math.round(width*ratio),Math.round(height*ratio));
      const wide=Math.min(width*.84,height*.7);
      uniforms.sheet.value.set(width*.49,height*(width/height<.75?.215:.12),wide,wide*490/2172);
      uniforms.size.value.set(width,height);
    },
    draw(garden,view,dt,progress,opening){
      if(stops){
        // On slow connections pause between characters, never halfway through a stroke.
        const limit=stops.find(t=>t>=progress*1.12)??1;
        const old=pen;
        pen=reduced?1:Math.min(limit,pen+dt/(opening?1.35:4.6));
        if(old<1&&pen===1)report('signed');
        uniforms.written.value=pen;
      }
      if(opening){
        waiting+=dt;
        if(stops===undefined&&waiting>.65){stops=null;report('lettering-fallback')}
        if(stops===null||pen===1){
          const before=release;
          release+=dt;
          if(before<.34&&release>=.34)report('revealing');
        }
      }
      uniforms.wash.value=T.MathUtils.clamp((release-.4)/1.65,0,1);
      renderer.setRenderTarget(target);renderer.render(garden,view);
      renderer.setRenderTarget(null);renderer.render(scene,camera);
      return uniforms.wash.value===1;
    },
    dispose(){
      disposed=true;
      target.dispose();uniforms.paint.value?.dispose();noise.dispose();
      quad.geometry.dispose();quad.material.dispose();
    }
  };
}
