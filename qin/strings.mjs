// [seconds, string number, hui, harmonic]. The first study follows the
// opening of Charlie Huang's 2006 recording, with slides reduced to anchors.
// The two tuning drills follow 與古齋琴譜 卷三. Sources in assets/qin/credits.txt.
export const songs=[
  ['秋风词 · 起句',21.2,[
    [0,3,7],[.36,4,7],[1.83,4],[3.58,3,7],[3.96,4,7],
    [6.98,6,7],[8.42,6,7],[8.76,5],[9.29,5,7],[10.08,4],
    [12.8,6],[14.94,7],[16.16,5,9],[16.57,4,7],[17.04,7],[18.05,7]
  ]],
  ['大间调弦 · 散按',12,[
    [0,7],[1,4,9],[2.8,6],[3.8,3,9],[5.6,5],[6.6,2,9],[8.4,4],[9.4,1,9]
  ]],
  ['小间调弦 · 泛音',14,[
    [0,7,9,true],[1,5,10,true],[2.6,6,9,true],[3.6,4,10,true],
    [5.2,5,10,true],[6.2,3,11,true],[7.8,4,9,true],[8.8,2,10,true],
    [10.4,3,9,true],[11.4,1,10,true]
  ]]
].map(([title,duration,score])=>({title,duration,
  notes:score.map(([at,n,hui=0,harmonic=false])=>({at,string:n-1,hui,harmonic}))
}));

const positions=[1,1/8,1/6,1/5,1/4,1/3,2/5,1/2,3/5,2/3,3/4,4/5,5/6,7/8];
const partials=[1,8,6,5,4,3,5,2,5,3,4,5,6,8];
const tuning=[63.65,71.72,85.32,95.95,107.92,127.8,144.11];
const midi=[36,38,41,43,45,48,50];
export function createStrings(audio){
  let samples,flight,master;
  const voices=new Set();
  async function ready(){
    if(!await audio.wake())throw Error('Audio context unavailable');
    if(samples)return;
    if(!flight){
      const ctx=audio.context;
      flight=fetch(new URL('../assets/qin/open.wav',import.meta.url))
        .then(r=>{if(!r.ok)throw Error('琴音 '+r.status);return r.arrayBuffer();})
        .then(bytes=>ctx.decodeAudioData(bytes))
        .then(buffer=>{
          samples=buffer;
          const limiter=ctx.createDynamicsCompressor();
          limiter.threshold.value=-12;
          limiter.knee.value=8;
          limiter.ratio.value=5;
          limiter.attack.value=.004;
          limiter.release.value=.17;
          master=ctx.createGain();
          master.gain.value=.48;
          master.connect(limiter).connect(ctx.destination);
        }).finally(()=>{flight=null;});
    }
    await flight;
  }
  function pluck(string,when,volume=1,{hui=0,harmonic=false}={}){
    const ctx=audio.context,src=ctx.createBufferSource(),env=ctx.createGain();
    const ratio=harmonic?partials[hui]:1/positions[hui];
    const hz=440*2**((midi[string]-69)/12)*ratio;
    // Keep the recorded attack near its native speed when the pitch rises.
    let sample=string;
    while(sample<6 && hz/tuning[sample]>1.36)sample++;
    const rate=hz/tuning[sample];
    const t=Math.max(when,ctx.currentTime);
    src.buffer=samples;
    src.playbackRate.value=rate;
    env.gain.value=volume;
    if(harmonic){
      const colour=ctx.createBiquadFilter();
      colour.type='lowpass';
      colour.frequency.value=hz*1.35;
      colour.Q.value=5;
      env.gain.value=volume*.72;
      src.connect(colour).connect(env);
    }else src.connect(env);
    env.connect(master);
    const voice={src,env,string,t,rate};
    voices.add(voice);
    src.onended=()=>{voices.delete(voice);src.disconnect();env.disconnect();};
    src.start(t,3*sample,2.999);
    // Replucking a string damps only that string. Other strings ring on.
    for(const v of voices){
      if(v===voice || v.string!==string || v.t>t || v.damped)continue;
      v.damped=true;
      v.env.gain.setTargetAtTime(.0001,t,.022);
      v.src.stop(t+.13);
    }
    return voice;
  }
  function slide(voice,semitones){
    if(!voices.has(voice)||voice.damped)return;
    const rate=voice.rate*2**(semitones/12);
    voice.src.playbackRate.setTargetAtTime(rate,audio.context.currentTime,.026);
  }
  function stop(){
    for(const {src,env,t:onset} of voices){
      const t=audio.context.currentTime;
      env.gain.cancelScheduledValues(t);
      env.gain.setTargetAtTime(.0001,t,.018);
      src.stop(onset>=t?t:t+.1);
    }
    voices.clear();
  }
  return {ready,pluck,slide,stop};
}
