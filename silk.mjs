// The eight paintings, their side seams and weighted hems share the local
// coordinates of their rods. +X runs along the rod, +Y out, +Z down.
// Each hanging strip has a damped bending angle, side sway and torsion.
const spans=16;
const length=2.86;
const ds=length/spans;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

function follow(q,goal,frequency,damping,dt) {
  q.v+=((goal-q.x)*frequency*frequency-2*damping*frequency*q.v)*dt;
  q.x+=q.v*dt;
}
function spring(){return {x:0,v:0};}

function panel(mesh,index) {
  const e=mesh.matrixWorld.elements;
  return {
    normalX:e[4],normalZ:e[6],acrossX:e[0],acrossZ:e[2],
    sign:index%2===0 ? 1 : -1, phase:1.13*e[12]+.78*e[14]+index*.43,
    north:index===4||index===5,
    wet:0, clock:0, breath:0, lift:0,
    links:Array.from({length:spans},()=>({bend:spring(),turn:spring(),sway:spring()})),
    curve:{value:new Float32Array(4*(spans+1))},
    folds:{value:new Float32Array(4*(spans+1))},
  };
}

function step(p,air,dt) {
  const {x,y}=air.motion;
  const normal=x*p.normalX+y*p.normalZ;
  const across=x*p.acrossX+y*p.acrossZ;
  const exposed=Math.max(0,-normal);
  // Windward curtains catch spray under the eaves. Wet hems are heavier,
  // flap less and take time to dry again after the rain stops.
  const spray=air.water*(.22+.78*exposed)*(.49+.51*air.shower);
  p.wet+=(spray-p.wet)*(1-Math.exp(-dt*(spray>p.wet ? .66 : .068)));
  const v=air.speedNow*(.64+.36*exposed);
  const pressure=normal*v;
  const head=pressure*Math.abs(pressure);
  const load=head/(14+Math.abs(head));
  const energy=v/(v+3.1);
  const cross=across*energy;
  p.clock+=dt*(1.48+.49*v);
  const t=p.clock, a=p.phase;
  const gust=.63*Math.sin(t*.83+a)+.37*Math.sin(t*1.28-a*.76);
  const snap=(.022+.64*energy*energy)*(.48+.52*Math.abs(normal))*(1-.45*p.wet);
  const inertia=1/(1+.34*p.wet);
  p.breath+=(snap-p.breath)*(1-Math.exp(-dt*3.2));
  p.lift+=(energy*energy-p.lift)*(1-Math.exp(-dt*2.8));
  for(let j=0;j<spans;j++){
    const s=(j+.5)/spans;
    const link=p.links[j];
    // A broad billow, followed by a smaller travelling roll. The hem
    // lags the centre. The sleeve itself is held on a rigid wooden rod.
    const wave=Math.sin(t*1.48+a-5.1*s)+.34*Math.sin(t*2.24-a-9.3*s);
    const pull=(.56*load+.11*normal*energy)*(.82+.28*gust)*(1.26-.65*s);
    const flutter=snap*(.38+.9*s)*wave;
    const bend=(pull+flutter+.047*energy*gust)*inertia;
    const twist=(.48*cross+.22*load*Math.sin(a)+
        (.32*energy+.35*Math.abs(load))*Math.sin(t*1.36+a-s*3.7))*s*s*inertia;
    const side=(.098*cross+.044*energy*Math.sin(t*.88+a-1.84*s))*inertia;
    const damp=.52+.25*p.wet+.08*s;
    const response=(10.4-5.6*s)*inertia;
    follow(link.bend,bend,response,damp,dt);
    follow(link.sway,side,response*.84,damp,dt);
    follow(link.turn,twist,response*1.38,damp,dt);
  }
}

function pose(p) {
  let x=0,y=0,lift=0;
  const data=p.curve.value, folds=p.folds.value;
  for(let j=0;j<spans;j++){
    const link=p.links[j],i=4*(1+j);
    const b=clamp(link.bend.x,-.86,.86),s=link.sway.x;
    // Integrate a unit tangent: the lower edge rises as the arc swings
    // out. Limit travel near the corner post and the north courtyard wall.
    const nextX=clamp(x+ds*Math.sin(s),p.sign>0?-.014:-.28,p.sign>0?.28:.014);
    const nextY=clamp(y+ds*Math.sin(b)*Math.cos(s),-1.02,p.north ? .36 : 1.02);
    lift+=ds-Math.sqrt(Math.max(0,ds*ds-(nextX-x)**2-(nextY-y)**2));
    data[i]=x=nextX;
    data[i+1]=y=nextY;
    data[i+2]=-lift;
    data[i+3]=clamp(link.turn.x,-.66,.66);
    // Short travelling rolls and unequal edge lift over the longer swing.
    // Keep this calculation on the 16 links, not on every silk vertex.
    const depth=(j+1)/spans, tip=depth*depth*depth;
    const roll=1.82*p.clock+p.phase-10.7*depth;
    const curl=.72*Math.sin(roll)+.28*Math.sin(1.47*roll+2.3*p.phase);
    const corners=tip*p.lift*(1-.46*p.wet);
    folds[i]=p.breath*depth*(.067+.104*tip)*curl;
    folds[i+1]=p.breath*depth*.105*Math.cos(roll+1.3);
    folds[i+2]=corners*(.064+.055*Math.sin(roll-.75));
    folds[i+3]=corners*(.060+.054*Math.cos(roll*1.26+p.phase));
  }
}

const vertex=`
uniform vec4 silkCurve[${spans+1}];
uniform vec4 silkFolds[${spans+1}];
uniform float silkSide;
vec3 silkPoint(vec3 p,vec4 offset,vec4 folds){
  float twist=offset.w;
  float c=cos(twist),s=sin(twist);
  // Rotate the original folds about the warp, keeping their relief.
  float across=c*p.x+offset.x;
  float u=clamp(p.x/.285,-1.1,1.1);
  float billow=offset.y+s*p.x+folds.x*(1.-u*u)+folds.y*u*(1.65-2.2*u*u);
  float curl=u*u*mix(folds.z,folds.w,.5+.5*u);
  // Adjacent strips hang at right angles to each side of the same post.
  // Ease the post-side edge into the diagonal between them, without
  // flattening the free edge or displacing the strip at rest.
  float clearance=max(.025,.365+silkSide*across+p.y);
  float ratio=min(0.,billow)/clearance;
  float sq=ratio*ratio;
  billow*=inversesqrt(sqrt(1.+sq*sq));
  return vec3(across,p.y+billow,p.z+offset.z-curl);
}
`;
const deform=`
  float slice=clamp((position.z-.025)*${spans/length},0.,${spans}.0);
  int row=min(${spans-1},int(slice));
  vec4 startRow=silkCurve[row], endRow=silkCurve[row+1];
  vec4 strip=mix(startRow,endRow,slice-float(row));
  vec4 f0=silkFolds[row], f1=silkFolds[row+1];
  vec4 folds=mix(f0,f1,slice-float(row));
  vec3 silkPos=silkPoint(position,strip,folds);
  // Tilt the sheen and the weave with the changing surface. The local
  // deformation gradient is applied to normals by its cofactor matrix.
  vec4 slope=mix(endRow-silkCurve[max(0,row-1)],
                 silkCurve[min(${spans},row+2)]-startRow,slice-float(row))*(.5*${spans/length});
  vec3 du=silkPoint(position+vec3(.002,0.,0.),strip,folds)-silkPos;
  vec3 dv=silkPoint(position+vec3(0.,.002,0.),strip,folds)-silkPos;
  vec3 dw=silkPoint(position+vec3(0.,0.,.002),strip+.002*slope,folds+.002*(f1-f0)*${spans/length})-silkPos;
  objectNormal=normalize(mat3(cross(dv,dw),cross(dw,du),cross(du,dv))*objectNormal);
  #ifdef USE_TANGENT
    objectTangent=normalize(mat3(du,dv,dw)*objectTangent);
  #endif
`;

export function createSilk() {
  const panels=new Map();
  function install(mesh,material) {
    const index=material.name.charCodeAt(0)-65;
    if(index<0||index>=8)return;
    if(!panels.has(index))panels.set(index,panel(mesh,index));
    const p=panels.get(index);
    const previous=material.onBeforeCompile, key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'/wind-silk';
    material.onBeforeCompile=function(shader,renderer) {
      previous.call(this,shader,renderer);
      shader.uniforms.silkCurve=p.curve;
      shader.uniforms.silkFolds=p.folds;
      shader.uniforms.silkSide={value:p.sign};
      shader.vertexShader=vertex+shader.vertexShader
        .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+deform)
        .replace('#include <begin_vertex>','vec3 transformed=silkPos;');
    };
  }
  function update(elapsed,air) {
    const dt=Math.min(.15,elapsed);
    if(dt<=0)return;
    const n=Math.ceil(dt*90);
    for(const p of panels.values()){
      for(let i=0;i<n;i++)step(p,air,dt/n);
      pose(p);
    }
  }
  return {install,update};
}
