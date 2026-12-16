// Keep the original manuscript at its existing key. Only the active sheet
// needs to be rewritten as someone types.
const first='garden.writing.sketch.1';
const textKey=i=>i===0?first:first+'.page.'+i;
const indexKey=first+'.index';
export function manuscripts(edit,tip){
  let at=0, pages=[''], available=true;
  try{
    let index;
    try{index=JSON.parse(localStorage.getItem(indexKey))}catch{}
    const count=Number.isSafeInteger(index?.length)&&index.length>0?index.length:1;
    pages=Array.from({length:count},(_,i)=>localStorage.getItem(textKey(i))||'');
    if(Number.isInteger(index?.at)&&index.at>=0&&index.at<count)at=index.at;
  }catch{available=false}
  edit.value=pages[at];
  const dirty=new Set();
  function save(){
    pages[at]=edit.value;
    dirty.add(at);
    try{
      for(const i of dirty){
        localStorage.setItem(textKey(i),pages[i]);
        dirty.delete(i);
      }
      localStorage.setItem(indexKey,JSON.stringify({at,length:pages.length}));
      available=true;
    }catch{
      if(available)tip('未能保存，请导出文稿');
      available=false;
    }
  }
  return {
    get at(){return at},get length(){return pages.length},
    get saved(){return available},get empty(){return !edit.value},
    save,
    turn(i){
      if(i===pages.length)pages.push('');
      at=i;
      edit.value=pages[at];
      edit.scrollTop=0;
      save();
    }
  };
}

// Compressed, transparent PNGs live in IndexedDB. Never keep an undo stack
// or a full-resolution canvas per sheet. The first record is the page index.
export function paintings(pad,brush,tip){
  let at=0,pages=[null],db,loading=true,dirty=false,timer,revision=0;
  function fallback(){
    db?.close();db=null;
    if(!pad.closest('section').hidden)tip('墨迹仅在本次保留，请导出');
  }
  function persist(){
    if(!db)return;
    try{
      const tx=db.transaction('ink','readwrite');
      tx.onabort=fallback;
      const store=tx.objectStore('ink');
      store.put(at,0);
      store.put(pages[at],at+1);
    }catch{fallback()}
  }
  async function display(blob){
    const image=blob?await createImageBitmap(blob):null;
    brush.replace(image);
    image?.close();
  }
  async function load(){
    pad.inert=true;
    try{
      db=await new Promise((resolve,reject)=>{
        const req=indexedDB.open('garden.writing.ink',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('ink');
        req.onsuccess=()=>resolve(req.result);
        req.onerror=req.onblocked=()=>reject();
      });
      const [index,...sheets]=await new Promise((resolve,reject)=>{
        const req=db.transaction('ink').objectStore('ink').getAll();
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>reject();
      });
      if(sheets.length){
        if(!Number.isInteger(index)||index<0||index>=sheets.length)throw Error('Invalid ink index');
        await display(sheets[index]);
        at=index;pages=sheets;
      }
    }catch{fallback()}
    finally{loading=false;pad.inert=false}
  }
  load();
  async function flush(){
    clearTimeout(timer);
    if(!dirty)return;
    const stamp=++revision;
    const blob=brush.marked?await new Promise(resolve=>pad.toBlob(resolve)):null;
    if(stamp!==revision)return;
    if(brush.marked&&!blob)throw Error('PNG encoding failed');
    pages[at]=blob;
    dirty=false;
    persist();
  }
  function autosave(){
    if(!loading&&!brush.busy)flush().catch(()=>tip('墨迹未能保存，请导出'));
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)autosave()});
  return {
    get at(){return at},get length(){return pages.length},
    get saved(){return !!db||loading},get empty(){return !brush.marked},
    get busy(){return loading},
    changed(){
      dirty=true;revision++;
      clearTimeout(timer);
      timer=setTimeout(autosave,750);
    },
    autosave,
    async turn(i){
      loading=true;pad.inert=true;
      try{
        brush.settle();
        await flush();
        await display(pages[i]);
        if(i===pages.length)pages.push(null);
        at=i;
        persist();
      }finally{loading=false;pad.inert=false}
    }
  };
}
