import * as THREE from 'three';

// Little clumps of lilyturf among the much wider hosta leaves. Each ribbon
// folds along its midrib and arches out of a compact, shaded crown.
export function lilyturf(root, random) {
  const positions=[], colors=[], indices=[];
  function plant(x,north,y,scale,spikes) {
    const vertex=(along,up,side,color,light)=>{
      positions.push(x+scale*(along*dx-side*dz), y+up*scale, -north+scale*(along*dz+side*dx));
      colors.push(color.r*light,color.g*light,color.b*light);
    };
    let dx,dz;
    for(let i=0;i<39;i++) {
      const a=i*2.39996+random()*.43;
      dx=Math.cos(a); dz=Math.sin(a);
      const open=random(), span=.075+.155*open, height=.33-.19*open+random()*.04;
      const width=.0028+.0039*random();
      const color=new THREE.Color().lerpColors(new THREE.Color(0x497035),new THREE.Color(0xa9b54b),random());
      for(let j=0;j<=8;j++) {
        const t=j/8, k=positions.length/3;
        const w=width*(1-.99*t**3);
        const run=.036*open+span*(.23*t+.77*t*t);
        const rise=-.052+height*t+.57*t*(1-t);
        for(const side of [-1,0,1]) vertex(run,rise+(side?0:w*.47),w*side,color,(.18+.82*t)*(side?.84:1.2));
        if(j) for(let h=k-3;h<k-1;h++)indices.push(h,h+1,h+3,h+1,h+4,h+3);
      }
    }
    for(let i=0;i<spikes;i++) {
      const a=i*2.4+random();
      dx=Math.cos(a); dz=Math.sin(a);
      const h=.29+random()*.11, run=.026+random()*.094;
      const stem=new THREE.Color(0x849347);
      const k=positions.length/3;
      for(let j=0;j<=6;j++) {
        const t=j/6;
        for(const side of [-1,1])vertex(run*t*t,h*t-.034*(1-t),.0018*side,stem,.41+t*.5);
        if(j) {
          const s=k+2*j;
          indices.push(s-2,s-1,s,s,s-1,s+1);
        }
      }
      for(let j=0;j<26;j++) {
        const t=.64+.36*j/26, b=2.4*j, u=Math.cos(b), v=Math.sin(b);
        const r=.0068*(1-.49*(j/26)**2);
        const tint=new THREE.Color(j<19?0xc0a1ef:0x9276c1);
        const start=positions.length/3;
        const tip=run*t*t, level=h*t-.034*(1-t);
        vertex(tip,level,0,tint,.41);
        for(let l=0;l<6;l++) {
          const c=l*Math.PI/3, d=r*Math.cos(c);
          vertex(tip+1.66*r*u-v*d,level+r*(.65+Math.sin(c)),1.66*r*v+u*d,tint,1+.31*Math.sin(c));
        }
        vertex(tip+r*2.4*u,level+.95*r,r*2.4*v,tint,1.35);
        for(let l=1;l<=6;l++) indices.push(start,start+l,start+l%6+1,start+7,start+l%6+1,start+l);
      }
    }
  }
  for(const site of [
    [-4.32,4.99,.048,.63,0],[-4.59,5.04,.036,.76,0],[-4.68,5.23,.04,.79,0],
    [-4.32,5.96,.065,.76,0],[-4.15,6.19,.054,.83,0],[-4.08,6.41,.037,.62,0],
    [-2.54,5.16,.054,.64,0],[-2.32,5.28,.055,.77,2],[-2.42,5.45,.055,.94,3],
    [-2.34,5.77,.046,.68,1],[-2.29,6.08,.025,.75,0],[-2.11,6.37,.02,.93,0],
    [-3.75,7.28,.016,.8,0],[-3.68,7.47,.034,.74,0],[-3.59,7.7,.025,.81,0],
    [-3.37,8.86,.025,.99,2],[-3.49,9.03,.021,.9,2],[-3.4,9.27,.027,.82,0],
    [-6.17,-.24,.012,.65,0],[-6.23,-.46,.014,.94,2],[-6.39,-.62,.017,.76,1],
    [-6.14,-.96,.011,.78,0],[-6.81,-.71,.02,.78,0],[-7.07,-.84,.02,.95,0],
    [-7.72,-1.49,.085,.84,0],[-8.19,-1.64,.09,1.22,0],[-8.39,-2.12,.098,1.17,0],
    [3.31,-6.5,-.023,.91,0],[3.57,-6.82,-.042,.9,0],[-3.65,-6.3,-.004,.81,0],
    [-4.985,1.65,.052,.68,0],[-4.805,1.762,.049,.78,2],[-4.781,1.93,.052,.58,0],
    [-4.808,2.816,.051,.72,0],[-4.945,2.987,.058,.81,0],
    [4.147,-.657,.041,.67,0],[4.383,-.709,.04,.84,1],[4.512,-.753,.047,.58,0],
    [4.632,-1.175,.041,.71,0],[4.49,-1.418,.041,.81,0],[4.312,-1.657,.038,.66,0],
    [2.241,3.742,.059,.77,0],[2.444,3.662,.058,.68,1],[2.86,3.843,.055,.76,0],
    [3.073,3.685,.057,.64,0],[3.143,3.877,.054,.81,0],
  ]) plant(...site);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,side:THREE.DoubleSide});
  material.name='新植 · 石畔麦冬';
  const patch=new THREE.Mesh(geometry,material);
  patch.name='月门 · 石畔麦冬';
  root.add(patch);
}
