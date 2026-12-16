export function makeBrush(pad,tip,changed=()=>{}){
  const ctx=pad.getContext('2d'),undo=[],sizes=[13,24,42],labels=['小楷','中笔','大笔'];
  const capacity=16000;
  let ink=1,size=1,stroke=null,marked=false,seed=37,bloom=[],frame;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function dab(x,y,r,alpha,angle){
    ctx.beginPath();ctx.ellipse(x,y,r,.78*r,angle,0,2*Math.PI);
    ctx.fillStyle='rgba(18,17,15,'+alpha+')';ctx.fill();
  }
  function settle(){
    cancelAnimationFrame(frame);frame=0;bloom=[];
  }
  function diffuse(){
    frame=0;
    const now=performance.now();
    for(const p of bloom){
      const f=Math.min(1,(now-p.time)/660);
      if(f-p.phase<.12)continue;
      dab(p.x,p.y,p.r*(1+.18*f),.043*p.wet,p.angle);
      for(let i=0;i<6;i++){
        const a=rand()*Math.PI*2,r=p.r*(.85+.18*f);
        dab(p.x+r*Math.cos(a),p.y+r*.77*Math.sin(a),rand()*1.7+.45,.085*p.wet,a);
      }
      p.phase=f;
    }
    bloom=bloom.filter(p=>now-p.time<660);
    if(bloom.length)frame=requestAnimationFrame(diffuse);
  }
  function draw(e){
    // The browser maps offsets through the projected canvas' inverse CSS transform.
    const x=e.offsetX*2,y=e.offsetY*2,t=e.timeStamp,s=stroke;
    const dx=x-s.x,dy=y-s.y,d=Math.hypot(dx,dy),dt=Math.max(1,t-s.t);
    if(!Number.isFinite(d)||d>4000)return;
    const speed=d/dt;
    const pressure=e.pointerType==='pen'?Math.max(.02,e.pressure):.12+.83/(1+1.85*speed);
    const radius=sizes[size]*(.13+pressure)*.48+s.r*.52;
    const n=Math.max(1,Math.ceil(d/1.6)),theta=Math.atan2(dy,dx);
    for(let j=1;j<=n;j++){
      const u=j/n,cx=s.x+dx*u,cy=s.y+dy*u,r=s.r+u*(radius-s.r);
      // Moisture in the core feeds the tip. Even a spent brush leaves dry,
      // separated hair marks instead of cutting off a stroke mid-gesture.
      const wet=.27+.73*Math.sqrt(ink);
      ink=Math.max(0,ink-(d/n+.05)*(.35+r/25)/capacity);
      if(wet>.34)dab(cx,cy,r*(.16+.70*wet),.10+.34*wet,theta*.25);
      for(const hair of s.hairs){
        if(hair.level>wet+.05)continue;
        const spread=r*(.84+.07*rand());
        dab(cx+hair.x*spread,cy+hair.y*spread,.43+r*(.027+.060*wet),.13+.37*wet,theta);
      }
      if(wet>.48&&rand()<.28)bloom.push({x:cx,y:cy,r:r*(.54+.45*wet),angle:theta*.25,time:performance.now(),wet,phase:0});
    }
    if(!frame&&bloom.length)frame=requestAnimationFrame(diffuse);
    Object.assign(s,{x,y,r:radius,t});
  }
  pad.onpointerdown=e=>{
    if(stroke||e.button!==0)return;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    if(undo.length>=8)undo.shift();
    undo.push({pic:ctx.getImageData(0,0,pad.width,pad.height),ink,marked});
    marked=true;
    stroke={id:e.pointerId,x:e.offsetX*2,y:e.offsetY*2,r:sizes[size]*.2,t:e.timeStamp,hairs:Array.from({length:54},()=>{
      const a=rand()*Math.PI*2,r=Math.sqrt(rand());
      return {x:r*Math.cos(a),y:r*.85*Math.sin(a),level:rand()*.86+r*.14};
    })};
    draw(e);
  };
  pad.onpointermove=e=>{
    if(e.pointerId!==stroke?.id)return;
    const events=e.getCoalescedEvents?.();
    if(events?.length){
      const m=new DOMMatrix(getComputedStyle(pad.parentNode).transform);
      // Solve the 2D homography for samples that lack a DOM event target.
      for(const p of events){
        const X=p.clientX,Y=p.clientY,a=m.m11-X*m.m14,b=m.m21-X*m.m24,c=m.m12-Y*m.m14,d=m.m22-Y*m.m24;
        const x=X*m.m44-m.m41,y=Y*m.m44-m.m42;
        draw({offsetX:(x*d-b*y)/(a*d-b*c),offsetY:(a*y-c*x)/(a*d-b*c),timeStamp:p.timeStamp,pressure:p.pressure,pointerType:p.pointerType});
      }
    }else draw(e);
  };
  pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=e=>{
    if(e.pointerId!==stroke?.id)return;
    stroke=null;changed();
    if(ink<.09&&undo.at(-1).ink>=.09)tip('墨渐淡，移至砚台或按空格续墨');
  };
  return {
    get busy(){return !!stroke},
    get ink(){return ink},
    get marked(){return marked},
    settle,
    replace(image){
      settle();undo.length=0;
      ctx.clearRect(0,0,pad.width,pad.height);
      if(image)ctx.drawImage(image,0,0);
      marked=!!image;
    },
    dip(){ink=1},
    resize(){size=(size+1)%3;return labels[size]},
    undo(){
      if(stroke)return;
      const p=undo.pop();
      if(!p){tip('没有可撤回的笔画');return}
      settle();marked=p.marked;ink=Math.max(ink,p.ink);ctx.putImageData(p.pic,0,0);changed();
    }
  };
}
