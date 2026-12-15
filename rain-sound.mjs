// Source credits and processing notes in assets/rain/credits.txt.
async function recording(ctx,file) {
  const res=await fetch(new URL('./assets/rain/'+file,import.meta.url));
  if(!res.ok)throw Error(file+' '+res.status);
  return ctx.decodeAudioData(await res.arrayBuffer());
}

// Crossfade the tail into the intro, then loop back to the first untouched
// sample. Trim both ends so encoder padding cannot leave a gap on Safari.
function loop(ctx,buffer,output) {
  const src=ctx.createBufferSource();
  const pad=Math.round(buffer.sampleRate*.09), fade=Math.round(buffer.sampleRate*1.8);
  const end=buffer.length-pad;
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const a=buffer.getChannelData(ch);
    for(let i=0;i<fade;i++){
      const t=i/(fade-1)*Math.PI*.5;
      a[end-fade+i]=a[end-fade+i]*Math.cos(t)+a[pad+i]*Math.sin(t);
    }
  }
  src.buffer=buffer;
  src.loop=true;
  src.loopStart=(pad+fade)/buffer.sampleRate;
  src.loopEnd=end/buffer.sampleRate;
  src.connect(output);
  src.start(0,src.loopStart+Math.random()*(src.loopEnd-src.loopStart));
  return src;
}

export function makeRainSounds(ctx,bus){
  const background=ctx.createGain();
  background.connect(bus);
  function channel(type,hz,q) {
    const filter=ctx.createBiquadFilter(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
    filter.type=type;
    filter.frequency.value=hz;
    filter.Q.value=q;
    gain.gain.value=0;
    filter.connect(pan).connect(gain).connect(background);
    return {filter,pan:pan.pan,level:gain.gain};
  }
  const wind=channel('bandpass',195,.88);
  const rustle=channel('bandpass',1160,1.17);
  const noise=ctx.createBuffer(2,Math.floor(ctx.sampleRate*6.71),ctx.sampleRate);
  for(let ch=0;ch<2;ch++){
    const out=noise.getChannelData(ch);
    for(let i=0;i<out.length;i++)out[i]=Math.random()*2-1;
  }
  const airSource=ctx.createBufferSource();
  airSource.buffer=noise;
  airSource.loop=true;
  airSource.connect(wind.filter);
  airSource.connect(rustle.filter);
  airSource.start();

  const rain=channel('lowpass',14500,-2);
  let rainfall,loading=false,retry=0,last=-1;
  async function loadRain(){
    if(loading || rainfall || ctx.currentTime<retry)return;
    loading=true;
    try{
      rainfall=loop(ctx,await recording(ctx,'rainfall.mp3'),rain.filter);
    }catch(error){
      console.warn('Rain recording unavailable',error);
      retry=ctx.currentTime+12;
    }finally{loading=false;}
  }

  function listen(pos,heading,air){
    const now=ctx.currentTime;
    if(now-last<.065)return;
    last=now;
    const {water:wet,surge}=air;
    const x=pos.x,z=-pos.north;
    if(wet>.001)loadRain();
    const edge=Math.min(Math.max(Math.abs(x+.75)-2.70,Math.abs(z+1.80)-2.69),
      Math.max(Math.abs(x-3.44)-2,Math.abs(z+1.8)-1.15));
    const cover=Math.max(0,Math.min(1,.48-edge*.84));
    const speed=Math.min(1.65,air.speedNow/7);
    const side=-(air.motion.x*Math.cos(heading)+air.motion.y*Math.sin(heading));
    const swell=.8+.15*Math.sin(now*1.72)+.09*Math.sin(now*4.1);
    const set=(param,value,time=.26)=>param.setTargetAtTime(value,now,time);
    set(wind.filter.frequency,137+148*speed+65*surge);
    set(wind.level,(.053+.137*speed)*(1-.28*cover)*(1-.48*wet)+.115*surge*surge);
    set(wind.pan,side*.42);
    set(rustle.filter.frequency,880+710*speed*swell);
    set(rustle.level,((.009+.045*speed)*(1-.68*wet)+.031*surge*surge)*swell*(1-.45*cover));
    set(rustle.pan,side*.57+.12*Math.sin(now*.84));

    // One uninterrupted stereo perspective, slightly muffled under the eaves.
    set(rain.level,wet*(.22+.46*wet+.25*surge)*(1-.29*cover));
    set(rain.filter.frequency,9700+5100*wet-5600*cover);
    if(rainfall)set(rainfall.playbackRate,.84+.16*wet+.14*surge,.65);
  }

  function clear(){
    for(const track of [rain,wind,rustle])track.level.setTargetAtTime(0,ctx.currentTime,.035);
    last=-1;
  }
  const strikes=[];
  let previous=-1,loadingThunder=false,retryThunder=0;
  async function prepareThunder(){
    if(loadingThunder || strikes.length===3 || ctx.currentTime<retryThunder)return;
    loadingThunder=true;
    try{
      for(let i=1;i<=3;i++){
        if(!strikes[i-1])strikes[i-1]=await recording(ctx,'thunder-'+i+'.mp3');
      }
    }catch(error){
      console.warn('Thunder recording unavailable',error);
      retryThunder=ctx.currentTime+8;
    }finally{loadingThunder=false;}
  }

  function thunder(proximity,side){
    if(!strikes.length)return;
    const now=ctx.currentTime,src=ctx.createBufferSource();
    const pan=ctx.createStereoPanner(),level=ctx.createGain();
    let index=previous<0?0:Math.floor(Math.random()*strikes.length);
    if(index===previous)index=(index+1)%strikes.length;
    previous=index;
    src.buffer=strikes[index];
    src.playbackRate.value=.94+.08*Math.random();
    pan.pan.value=side*.21;
    level.gain.value=.72+.26*proximity;
    src.connect(pan).connect(level).connect(bus);
    // Briefly make room for the crack, then let the wind and rain return
    // while the long natural roll is still audible.
    const bed=background.gain;
    bed.cancelScheduledValues(now);
    bed.setTargetAtTime(.65,now,.028);
    bed.setTargetAtTime(1,now+.46,.54);
    src.start(now);
    src.onended=()=>{src.disconnect();pan.disconnect();level.disconnect();};
    return level;
  }
  return {listen,clear,prepareThunder,thunder};
}
