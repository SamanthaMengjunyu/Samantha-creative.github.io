import versions from './model-versions.mjs';

export function priority({x,north,heading,pitch,watching,dark}){
  const facing=(u,v)=>((u-x)*Math.sin(heading)+(v-north)*Math.cos(heading))/Math.max(.01,Math.hypot(u-x,v-north));
  const windows=watching || (x<-.5 && north>-.9 && (facing(-5.29,1.4)>.84 || facing(-3.52,4.3)>.84));
  const pond=facing(.15,-2.9)>.97 || (pitch<-.18 && north<.5);
  const order=[
    // Establish the playable desk, silk and pavilion structure before scenery.
    'desk','pavilion',dark && 'lamps','core',
    windows && 'background',windows && 'borders',
    pond && 'plants',pond && 'rocksNear',
    'plants','borders','rocksNear','lamps','sky','rocks','background'
  ];
  return [...new Set(order.filter(Boolean))];
}

// Versions belong to individual model bytes, independently of HTML and JS revisions.
async function download(name,progress,refresh,urgent){
  const file=name.split('?')[0], version=versions[file];
  const path=version?file+'?v='+version[0]:name;
  const controller=new AbortController();
  let timer;
  const keepAlive=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>controller.abort(),25000);
  };
  try{
    keepAlive();
    const response=await fetch('./assets/'+path,{
      signal:controller.signal,priority:urgent?'high':'auto',
      cache:refresh?'reload':version?'force-cache':'default'
    });
    if(!response.ok)throw Object.assign(Error(path+' HTTP '+response.status),{status:response.status});
    const total=version?.[1]||Number(response.headers.get('content-length'));
    if(!response.body||!version)return await response.arrayBuffer();
    const reader=response.body.getReader(),bytes=new Uint8Array(total);
    let loaded=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      keepAlive();
      bytes.set(value,loaded);loaded+=value.byteLength;
      progress?.({loaded,total});
    }
    if(loaded!==total)throw Error('Incomplete model '+name);
    return bytes.buffer;
  }finally{clearTimeout(timer)}
}

export function modelPool(mobile,parse){
  const queue=[],pending=new Map();
  let available=mobile?2:3;
  async function get(name,progress,urgent=false){
    if(available)available--;
    else await new Promise(resume=>urgent?queue.unshift(resume):queue.push(resume));
    try{
      for(let attempt=0;;attempt++){
        try{
          const bytes=await download(name,progress,attempt>0,urgent);
          return await parse(bytes,name);
        }catch(error){
          if(attempt>=2 || (error.status<500 && ![408,429].includes(error.status)))throw error;
          await new Promise(resolve=>setTimeout(resolve,700*3**attempt));
        }
      }
    }finally{if(queue.length)queue.shift()();else available++}
  }
  return {
    load(name,progress,urgent){
      if(!pending.has(name))pending.set(name,get(name,progress,urgent).catch(e=>{pending.delete(name);throw e}));
      return pending.get(name);
    },
    release(names){for(const name of names)pending.delete(name)}
  };
}
