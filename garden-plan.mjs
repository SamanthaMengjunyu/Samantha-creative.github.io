// A light, independent scale model for the first frame. Coordinates use the
// walk mesh's (east, north, height) metres. No GLB or texture is needed here.
import {eastShore,entry} from './navigation.mjs?court=1';

export function gardenPlan(markEntry){
  const faces=[],lines=[];
  const ochre=0xb09260,gold=0xffda8e,teal=0x588578,light=0x97b1a0;
  const pi=Math.PI,tau=2*pi;
  let seed=823;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Vertices of a piece share a start time. Mesh and wire edges rise together.
  let start=0;
  function vertex(target,p,c){
    target.push(...p,start,(c>>16)/255,((c>>8)&255)/255,(c&255)/255);
  }
  function line(points,c){
    for(let i=1;i<points.length;i++){
      vertex(lines,points[i-1],c);vertex(lines,points[i],c);
    }
  }
  function face(points,c,edge){
    for(let i=2;i<points.length;i++){
      vertex(faces,points[0],c);vertex(faces,points[i-1],c);vertex(faces,points[i],c);
    }
    if(edge)line([...points,points[0]],edge);
  }
  function rect(x,y,w,d,h){
    return [[x-w/2,y-d/2,h],[x+w/2,y-d/2,h],[x+w/2,y+d/2,h],[x-w/2,y+d/2,h]];
  }
  function box(x,y,w,d,z,h,c,edge,side=0x163632){
    const a=rect(x,y,w,d,z),b=rect(x,y,w,d,z+h);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face([a[i],a[j],b[j],b[i]],i%2?0x102823:side,edge);
    }
    face(b,c,edge);
  }
  const ring=(count,fn)=>Array.from({length:count+1},(_,i)=>fn(i*tau/count));
  const grid=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  // The square lattice extends past the sliced edge of the model.
  for(let i=-21;i<=21;i++){
    start=-1;
    for(const axis of [0,1]){
      const at=j=>axis?[i/2,j,-.69]:[j,i/2,-.69];
      line([at(-11),at(11)],i%4?0x24413a:0x335047);
    }
  }
  const shore=eastShore.map(([x,y])=>[x,y]);
  function pond(x,y){
    const i=shore.findIndex(p=>p[1]<=y);
    if(i<=0||x< -4.2+.82*Math.sin((y+1)*1.2))return false;
    const [a,b]=shore[i-1],[u,v]=shore[i];
    return x<a+(u-a)*(y-b)/(v-b);
  }
  for(let i=-12;i<12;i++)for(let j=-12;j<10;j++){
    const x=i*.5+.25,y=j*.5+.25,wet=pond(x,y);
    start=.008+.021*Math.hypot(x+.75,y-1.8)+.022*rand();
    const top=wet?-.158:0;
    const tile=wet?(rand()<.5?0x205450:0x1f504d):(rand()<.5?0x3b5144:0x354b41);
    box(x,y,.5,.5,-.66,.66+top,tile,null,0x183630);
    line(rect(x,y,.5,.5,top).slice(0,3),wet?0x346863:0x536958);
    if(i===11||j===-12){
      const edge=i===11?[[6,y-.25],[6,y+.25]]:[[x-.25,-6],[x+.25,-6]];
      for(const z of [-.65,-.54,0])line(edge.map(p=>[...p,z]),z===-.54?ochre:teal);
      line([[...edge[0],-.66],[...edge[0],0]],0x36544a);
    }
  }
  // Each shore stone has two uneven bands, with fine triangulated facets.
  function rock(x,y,r,h){
    const s=rand()*tau,level=pond(x,y)?-.19:-.04;
    let last;
    for(const [k,z] of [[1,0],[.88,.64],[.52,1]]){
      const p=ring(7,a=>{
        const f=k*r*(1+.18*Math.sin(3*a+s));
        return [x+f*Math.cos(a)+z*r*.16,y+.8*f*Math.sin(a),level+h*z*(.9+.1*Math.sin(2*a+s))];
      });
      if(last)for(let i=0;i<7;i++){
        face([last[i],last[i+1],p[i]],0x28483e,0x527164);
        face([p[i],last[i+1],p[i+1]],i%2?0x38594a:0x466456,0x577269);
      }
      last=p;
    }
    face(last,0x587967,light);
  }
  for(let i=0;i<58;i++){
    const y=-.56-rand()*5.2;
    start=.22+rand()*.17;
    rock(-4.23+.82*Math.sin((y+1)*1.2)+rand()*.62,y,.18+rand()*.64,.36+rand()*1.1);
  }
  for(let i=0;i<30;i++){
    const t=i/30*(shore.length-1),k=Math.floor(t),a=shore[k],b=shore[k+1];
    start=.24+.13*t/shore.length;
    rock(a[0]+(b[0]-a[0])*(t-k)-.2,a[1]+(b[1]-a[1])*(t-k),.15+rand()*.2,.19+rand()*.3);
  }
  rock(-3.62,-.69,.55,2.12);rock(-4.25,-1,.55,1.6);rock(4.12,-1.1,.42,1.25);
  // Plinths, stone stairs and the two covered walks.
  start=.26;
  for(const [x,y,w,d] of [[-.75,1.8,4.46,4.4],[3.45,1.8,3.92,1.82]]){
    box(x,y,w,d,-.13,.46,0x647366,ochre);
    for(let i=1;i<8;i++)line([[x-w/2+w*i/8,y-d/2,.34],[x-w/2+w*i/8,y+d/2,.34]],0x798370);
    box(x,y,w+.08,d+.08,.21,.075,0x637163,light);
  }
  box(3.86,.67,1.43,.45,0,.165,0x54685b,ochre);
  box(-3.18,1.8,.43,1.47,0,.165,0x54685b,ochre);
  // Brick wall and the pierced moon gate.
  start=.34;
  const wall=0x466259;
  box(-5.05,4.46,.88,.23,0,2.8,wall,teal,wall);
  box(.40,4.46,5.68,.23,0,2.8,wall,teal,wall);
  box(-5.4,2.2,.2,4.6,0,2.8,wall,teal);
  box(-1.11,4.46,8.98,.48,2.8,.19,0x29433b,ochre);
  box(-5.4,2.2,.48,4.6,2.8,.19,0x29433b,ochre);
  for(let i=0;i<32;i++){
    const arc=t=>[-3.52+1.09*Math.cos(pi*t),4.34,1.15+1.09*Math.sin(pi*t)];
    const a=arc(i/32),b=arc((i+1)/32);
    face([a,b,[b[0],4.34,2.8],[a[0],4.34,2.8]],wall);
    line([a,b],gold);
    if(i%2===0)line([a,[a[0]-.13*Math.cos(pi*i/32),4.34,a[2]+.13*Math.sin(pi*i/32)]],teal);
  }
  // Pierced opening below the spring line.
  for(const sign of [-1,1])for(let i=0;i<12;i++){
    const a=k=>[-3.52+sign*1.09*Math.cos(pi*k/24),4.34,1.15-1.09*Math.sin(pi*k/24)];
    face([a(i),a(i+1),[a(i+1)[0],4.34,0],[a(i)[0],4.34,0]],wall);
    line([a(i),a(i+1)],gold);
  }
  start=.4;
  for(const x of [-2.75,1.25,2.02,5.02])for(const n of [-1,1]){
    const y=1.8+n*(x<2?2:.77),top=x<2?3.25:2.83;
    start=.37+.015*(x+3)+rand()*.06;
    box(x,y,.32,.32,.34,.14,0x77816d,light);
    box(x,y,.165,.165,.48,top-.48,0x685742,ochre,0x493e2e);
    box(x,y,.35,.35,top-.22,.12,0x795732,ochre);
    box(x,y,.24,.24,top-.1,.1,0x997d4a,gold);
    if(x<2)box(x+(x<0?.4:-.4),y,.43,.028,.5,2.59,0x9a916c,0xc2b78c,0x87836b);
  }
  start=.48;
  box(-.75,1.69,1.71,.69,1.05,.08,0x906a46,gold);
  box(-.86,1.84,1.18,.16,1.13,.06,0x301d15,ochre);
  box(-.41,2.5,.5,.48,.74,.06,0x906a46,ochre);
  for(const x of [-.62,-.2]){
    for(const y of [2.3,2.7])box(x,y,.04,.04,.34,y===2.7?1.03:.4,ochre,ochre);
  }
  box(-.41,2.7,.52,.05,1.33,.06,ochre,gold);
  for(const x of [-1.5,0])for(const y of [1.43,1.94])box(x,y,.05,.05,.34,.71,ochre,ochre);
  for(const n of [-1,1]){
    box(-.75,1.8+n*2,4.5,.15,3.08,.22,0x8f7246,ochre);
    box(-.75+2*n,1.8,.15,4.47,3.08,.22,0x8f7246,ochre);
    box(3.45,1.8+n*.77,4,.14,2.66,.16,0x8f7246,ochre);
  }
  // Curved hip roof and tiled ridge. Build one course at a time.
  for(let side=0;side<4;side++){
    const a=side*pi/2;
    function roof(u,v){
      const x=(u*2-1)*v*2.74,y=-2.74*v;
      return [-.75+x*Math.cos(a)-y*Math.sin(a),1.8+x*Math.sin(a)+y*Math.cos(a),
        3.29+1.55*(1-v)**1.85+.31*v**3*(2*u-1)**4];
    }
    for(let j=0;j<12;j++){
      start=.6+(11-j)*.018+side*.006;
      for(let i=0;i<26;i++){
        const p=roof(i/26,j/12),b=roof((i+1)/26,j/12),q=roof(i/26,(j+1)/12);
        face([p,b,roof((i+1)/26,(j+1)/12),q],side%2?0x1d3b3a:0x2b5049);
        line([p,q],i===0?gold:i%2?0x67887b:0x466c66);
        line([p,b],0x44645c);
        if(j===11)line([q,roof((i+1)/26,1)],gold);
      }
    }
    start=.81;
    line(grid(14,t=>{const p=roof(0,t);p[2]+=.07;return p}),gold);
  }
  for(const s of [-1,1]){
    const tile=(x,t)=>[1.5+x*3.95,1.8+s*t*1.18,2.77+.72*(1-t)**1.5];
    for(let i=0;i<25;i++){
      start=.51+i*.004;
      for(let j=0;j<7;j++)face([tile(i/25,j/7),tile(i/25,(j+1)/7),tile((i+1)/25,(j+1)/7),tile((i+1)/25,j/7)],0x23423e,0x55786b);
    }
    line([tile(0,1),tile(1,1)],gold);line([tile(0,0),tile(1,0)],gold);
  }
  // Bamboo sprays and lotus leaves. Catch the high points in warm light.
  for(const [x,y,z] of [[-5.1,-3.6,3],[-4.6,-1.1,3.7],[4.3,-1.2,2.75],[5.5,3.56,3.85],[-4.9,3.8,3.4],[-5.1,-5,2.35]]){
    for(let i=0;i<15;i++){
      start=.47+rand()*.35;
      const a=rand()*tau,h=z*(.52+.48*rand());
      const stalk=t=>[x+(.35+.4*t*t)*Math.cos(a),y+(.35+.4*t*t)*Math.sin(a),h*t];
      line(grid(6,stalk),0x81a478);
      for(let j=0;j<8;j++){
        const p=stalk(.48+rand()*.52),angle=rand()*tau,dx=Math.cos(angle),dy=Math.sin(angle);
        const tip=[p[0]+dx*.44,p[1]+dy*.44,p[2]+.13];
        face([p,[tip[0]-.19*dx,tip[1]-.19*dy,tip[2]+.086],tip],j%2?0x9da762:0x567c51);
      }
    }
  }
  for(let i=0;i<125;i++){
    const x=rand()*7-3.4,y=-1-rand()*4.6;
    if(!pond(x,y))continue;
    start=.44+rand()*.38;
    const h=.02+rand()*.23,r=.08+rand()*.16;
    line([[x,y,-.16],[x,y,h]],teal);
    face(ring(9,a=>[x+r*Math.cos(a),y+r*Math.sin(a),h+.06*Math.cos(a)]),0x397060,0x80a674);
    if(i%6===0){
      line([[x,y,h],[x,y,h+.24]],light);
      for(const d of [-1,0,1])face([[x,y,h+.23],[x+d*.11,y,h+.39],[x+.045,y,h+.25]],0xffb39b,gold);
    }
  }
  start=.84;
  for(const [x,y,z] of [[-3.14,-.78,3],[1.64,-.78,3],[5.2,.88,2.52],[4.6,-2,.42],[-3.85,-2,.45]]){
    box(x,y,.18,.18,z,.3,0xffda88,gold,0xffc061);
    box(x,y,.24,.24,z+.3,.045,ochre,gold);
    line([[x,y,z+.34],[x,y,z+.53]],ochre);
  }
  // Highlight the starting point at the end of the eastern walk.
  if(markEntry){
    start=.86;
    line(ring(36,a=>[entry.x+.28*Math.cos(a),entry.north+.28*Math.sin(a),.04]),gold);
    line([[entry.x,entry.north,.04],[entry.x,entry.north,.59]],gold);
    box(entry.x,entry.north,.13,.13,.58,.13,gold,gold,0xffda88);
  }
  return {faces,lines};
}
