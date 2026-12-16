import modelVersions from './model-versions.mjs';
import {loadDetail,linkDetail} from './detail.mjs';
import {prepareSky} from './sky-upload.mjs';
import {modelPool,priority} from './streaming.mjs?desk=1';
import { entryMaps, finishEntry, setDesk } from './entry-art.mjs';
import { createWriting } from './writing/desk.mjs?paper=1';
import { showPlan } from './garden-intro.mjs?pages=1';
import { brushSpot } from './writing/holder.mjs?paper=1';
import { createQin } from './qin/player.mjs?desk=8';
import { openBook } from './paper/reader.mjs?paper=1';
import { markFocus, syncClimate, setSeatIcon, showWind } from './garden-ui.mjs?qin=2';
import { climateAt, periods } from './climate.mjs?storm=1';
import { createSight } from './sight.mjs?pond=3';
import { createGardenLight } from './garden-light.mjs?weather=1';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshoptimizer/meshopt_decoder.mjs';
import { profile } from './content.mjs?scroll=10';
import { openPortfolio } from './paper/portfolio.mjs?scroll=10';
import { filenames } from './models.mjs?shore=5';
import { gardenViews, nearView, framing } from './views.mjs?garden=3';
import { advance, entry, groundHeight, seating, stand } from './navigation.mjs?court=walk1';
import { createPondMotion } from './pond-motion.mjs?storm=1';
import { GardenSound } from './sound.mjs?qin=1';
import { createWeather } from './weather-fx.mjs?storm=1';
import { createWater, setWaterHorizon } from './water.mjs?pond=1';
import { loadLotusIndices, plantPond } from './pond-lotus.mjs?pond=2';
import { loadHorizon } from './horizon.mjs?weather=2';
import { dressGate, loadGateIndices } from './gate.mjs?court=1';
import { dressCourt } from './courtyard.mjs';
import { loadDisplay } from './display.mjs?light=2';
import { createSurfaceFinish } from './surfaces.mjs?shore=6';
import { addGardenLamps, arrangeLanterns, lightLanterns, prepareLamp } from './lanterns.mjs?night=4';
import { createCandle } from './candle.mjs?jade=4';
import { createBreeze } from './wind.mjs?pond=1';

const $ = selector => document.querySelector(selector);
const ui = {
  view: $('#view'), welcome: $('#welcome'), hud: $('#hud'), panel: $('#panel'),
  inner: $('#panel-inner'), enter: $('#enter'), goSeat: $('#go-seat'),
  entryActions: $('#entry-actions'),
  status: $('#load-status'), notice: $('#notice'), position: $('#position-label'),
  hotspots: $('#hotspots'), aim: $('#aim'), seat: $('#seat'), mute: $('#mute'),
};
const mobile = matchMedia('(pointer: coarse)').matches;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const breeze = createBreeze(reducedMotion);
const periodControl = $('#period');
const params = new URLSearchParams(location.search);
const quality={detail:!params.has('original')&&!params.has('exact'),lights:!params.has('original'),pool:!params.has('original')};
const quick = (!params.has('view') || ['entry','walk'].includes(params.get('view'))) && !params.has('sheet') && !params.has('full');
const lightweight = new Map();
let previewReady = false, streaming = false;
const initialWeather = params.get('weather');
const initialPeriod = params.get('time');
if ([...periodControl.options].some(o => o.value === initialPeriod)) periodControl.value = initialPeriod;
let period = periodControl.value === 'auto' ? 'day' : periodControl.value;
let weather = [...document.querySelectorAll('[data-weather]')].some(b => b.dataset.weather === initialWeather)
  ? initialWeather : 'sun';
let cycleElapsed = 0, lastShadow = 0, lastReflection = 0;
const gardenLight = createGardenLight();
const daylight = climateAt('day', 'sun');
const spawn = { x: entry.x, north: entry.north };
const keys = new Set();
const objects = [];
const lampMaterials = [];
const nightLamps = [];
const requests = new Map();
const completed = new Set();
const proxies = new Map();
const audio = new GardenSound(profile.music);
const pondMotion = createPondMotion(reducedMotion);
let candle, candleView = false, writing, overBrush=false;
let registerSight, renderer, scene, camera, loader, atmosphere, water, skyLight, sunLight;
let display, finishSurface, finishReady, horizon;
let transition, position = { ...spawn }, heading = entry.heading, pitch = entry.pitch;
let lanternLevel = 0, windLevel = daylight.wind;
let height = groundHeight(position) + 1.63, seated = false, active = false, changing = false;
let lastFrame = 0, ambienceTime = 0, frameRequest = 0, loadStartedAt = new Map(), photoTexture;
let drag, noticeTimer, hover = null, nextBackgroundLoad = 0;
const toWorld = (x, north, y) => new THREE.Vector3(x, y, -north);
let viewing = null, approach = null;
const hotspotData = {
  brush: brushSpot,
  windowView: gardenViews.windowView.marker,
  gateView: gardenViews.gateView.marker,
  candle: { x: -1.483, north: 1.45, y: 1.205, label: '点烛', placement: [-106, -15] },
  qin: { x: -.65, north: 1.88, y: 1.22, label: '听琴 · 抚琴', placement: [-52, -17] },
  scroll: { x: -.43, north: 1.38, y: 1.23, label: '展卷', placement: [16, 3] },
  chair: { x: -.40, north: 2.54, y: 1.06, label: '入座', placement: [7, -22] },
};
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const direction = new THREE.Vector3();
const viewVector = new THREE.Vector3();

for (const [tag, spot] of Object.entries(hotspotData)) {
  const button = document.createElement('button');
  button.dataset.object = tag;
  button.textContent = spot.label;
  button.hidden = true;
  button.addEventListener('click', () => act(tag));
  ui.hotspots.append(button);
  spot.button = button;
  spot.point = toWorld(spot.x, spot.north, spot.y);
  // Original labels floated above the objects. Anchor the new marks on their surfaces.
  spot.anchor = toWorld(spot.x, spot.north, tag === 'scroll' ? 1.166 : spot.y);
}

const stopQin=$('#qin-stop'),miniQin=$('#qin-mini');
let qinNoticeTimer;
const deskLight=$('#desk-light');
deskLight.onclick=()=>act('candle');
const qin=createQin(audio,(playing,available,title,loading)=>{
  miniQin.hidden=!available;
  // A slow track can start after the seated controls have faded.
  if(playing && stopQin.classList.contains('loading')){
    clearTimeout(qinNoticeTimer);
    miniQin.classList.add('q-recent');
    qinNoticeTimer=setTimeout(()=>miniQin.classList.remove('q-recent'),4000);
  }
  stopQin.classList.toggle('loading',loading);
  stopQin.setAttribute('aria-label',loading?'琴曲加载中，点击取消':playing?'暂停琴曲':'继续听曲');
  stopQin.title=loading?title+' · 加载中，点击取消':title;
  stopQin.classList.toggle('playing',playing);
  hotspotData.qin.button.textContent=loading?'琴曲加载中':playing?'琴曲播放中':hotspotData.qin.label;
},()=>act('candle'),reducedMotion);

stopQin.addEventListener('click',qin.toggleMusic);
$('#qin-end').addEventListener('click',qin.endMusic);

async function setup() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ antialias: !mobile, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.65));
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.setAttribute('aria-label', '庭院视野，拖动环顾');
  ui.view.append(renderer.domElement);
  scene = new THREE.Scene();
  registerSight = createSight(scene,quality);
  scene.background = new THREE.Color(0xa7b4a8);
  scene.fog = new THREE.FogExp2(0xa7b4a8, .008);
  camera = new THREE.PerspectiveCamera(53, 1, .035, 85);
  const anisotropy = Math.min(mobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  finishSurface = createSurfaceFinish(renderer, anisotropy);
  finishReady = loadDisplay(renderer, mobile)
    .then(view => { display = view; display?.resize(); })
    .catch(error => console.warn('Unable to load the Blender display transform:', error));
  MeshoptDecoder.useWorkers(mobile ? 2 : 3);
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  skyLight = new THREE.HemisphereLight(0xcad6d0, 0x8b8776, 1.75);
  sunLight = new THREE.DirectionalLight(0xffe6c0, 2.15);
  // The Z axis of the Blender sun is its direction toward the source.
  sunLight.position.copy(toWorld(-.576315, -.537422, .615661)).multiplyScalar(17);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.setScalar(mobile ? 1024 : 2048);
  Object.assign(sunLight.shadow.camera, { left: -13, right: 11, top: 10, bottom: -9, near: 2, far: 34 });
  sunLight.shadow.normalBias = .008;
  sunLight.shadow.bias = -.00009;
  sunLight.shadow.radius = mobile ? 1.4 : 2.65;
  scene.add(skyLight, sunLight);
  addGardenLamps(scene, nightLamps);
  if(quality.lights && climateAt(period,weather).lamp===0)for(const {lamp} of nightLamps)lamp.visible=false;
  candle = createCandle(scene, finishSurface.dusk, reducedMotion, hotspotData.candle.button);
  atmosphere = createWeather(scene,mobile,reducedMotion,audio);
  photoTexture = loadHorizon(scene, renderer, mobile, quick).then(uniforms => {
    horizon = uniforms;
    setWaterHorizon(water, horizon);
  });
  resize();
  window.addEventListener('resize', resize);
  registerLook(renderer.domElement);
  updateCamera();
}

function resize() {
  if (!camera) return;
  const w = ui.view.clientWidth, h = ui.view.clientHeight;
  camera.aspect = w / Math.max(1, h);
  camera.fov = framing(viewing, camera.aspect);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  display?.resize();
  if (active && !ui.welcome.hidden) ensureRenderLoop();
}

let lastInput=-1000,deskIntent=0;
const moving=()=>!!(keys.size||approach||drag||qin.active||writing?.active||performance.now()-lastInput<210);
async function quietFrame(){
  await yieldFrame();
  while(previewReady && (!active || moving() || document.hidden))await pause(90);
}
const models=modelPool(mobile,async (bytes,name)=>{
  if(previewReady)await quietFrame();
  return loader.parseAsync(bytes,'./assets/');
});
const loadModel=(path,progress)=>models.load(path,progress,path.startsWith('04-')||path==='entry.glb');

const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
const yieldFrame = () => new Promise(resolve=>requestAnimationFrame(resolve));
async function loadPreview(plan) {
  let step=0;
  const advance=(n)=>{step+=n;plan?.progress(.02+step)};
  let modelProgress=0;
  const [model,maps]=await Promise.all([
    loadModel('entry.glb', e=>{
      const next=Math.min(1,e.loaded/(e.total||2964096));
      if(next>modelProgress){advance((next-modelProgress)*.26);modelProgress=next}
    }),
    entryMaps().then(maps=>{advance(.12);return maps}),
    gardenLight.ready.then(()=>advance(.12)),finishReady.then(()=>advance(.06)),photoTexture.then(()=>advance(.22))
  ]);
  plan?.progress(.79);
  const groups = new Map();
  let pond;
  for(const child of [...model.scene.children]){
    const key=child.userData.section;
    if(key==='pond'){pond=child;continue}
    if(!groups.has(key))groups.set(key,new THREE.Group());
    groups.get(key).add(child);
    child.material.flatShading=true;
    child.receiveShadow=true;
    child.castShadow=key!=='pavilion';

  }
  for(const [key,g] of groups) {
    if(key==='core'||key==='rocks'){
      g.updateMatrixWorld(true);
      for(const obj of g.children) {
        if(!obj.name.includes('连续地表'))continue;
        const geo=obj.geometry, p=geo.attributes.position, world=new THREE.Vector3();
        const arr=new Float32Array(p.count*3);
        for(let i=0;i<p.count;i++)world.fromBufferAttribute(p,i).applyMatrix4(obj.matrixWorld).toArray(arr,i*3);
        geo.setAttribute('position',new THREE.BufferAttribute(arr,3));
        obj.position.setScalar(0);obj.scale.setScalar(1);obj.quaternion.identity();obj.updateMatrixWorld(true);
        geo.computeBoundingSphere();
      }
      dressCourt(key,g);
      g.traverse(o=>{if(o.isMesh)o.receiveShadow=true});
    }
  }
  if(groups.has('desk'))setDesk(groups.get('desk'),brushSpot);
  finishEntry(groups,maps,gardenLight);
  if(groups.has('plants'))plantPond(groups.get('plants'),null,true);
  if(!pond || !groups.has('core'))throw new Error('Entry model incomplete');
  water=createWater(pond,mobile);
  if(!water)throw new Error('No pond');
  scene.add(water);setWaterHorizon(water,horizon);
  for(const [key,g] of groups){
    lightweight.set(key,g);
    g.name='初景 · '+key;
    scene.add(g);g.updateMatrixWorld(true);
  }
  renderer.shadowMap.needsUpdate=true;
  models.release(['entry.glb']);
  previewReady=true;
  plan?.progress(.9);
}
function releasePreview(key){
  const old=lightweight.get(key);
  if(!old)return;
  old.removeFromParent();lightweight.delete(key);
  const geometries=new Set(),materials=new Set();
  old.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);materials.add(o.material)}});
  old.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
  for(const g of geometries)g.dispose();
  const textures=new Set();
  for(const m of materials){
    if(m.map)textures.add(m.map);
    m.dispose();
  }
  for(const g of lightweight.values())g.traverse(o=>textures.delete(o.material?.map));
  for(const map of textures)map.dispose();
  // install() invalidates the combined scene once, including the outgoing preview.
}
// Only one section may change the visible scene per transition. Capture the
// current frame after all render passes, before swapping the prepared meshes.
let pendingSwap, lastSwap=-1000;
async function swap(){
  while(pendingSwap || performance.now()-lastSwap<470)await pause(55);
  return new Promise(resolve=>{pendingSwap=resolve});
}
function startSwap(){
  if(!pendingSwap || !ui.welcome.hidden || moving())return;
  if(!reducedMotion)display?.dissolve();
  const resolve=pendingSwap;
  pendingSwap=null;
  lastSwap=performance.now();
  resolve();
}
async function warm(root){
  const maps=new Set();
  function add(v){
    if(v?.isTexture&&v.image&&!v.isRenderTargetTexture)maps.add(v);
  }
  root.traverse(o=>{
    if(!o.isMesh)return;
    for(const m of [].concat(o.material)){
      for(const v of Object.values(m))add(v);
      if(m.uniforms)for(const u of Object.values(m.uniforms))add(u.value);
    }
  });
  await quietFrame();
  let start=performance.now();
  for(const map of maps){
    renderer.initTexture(map);
    if(performance.now()-start>3 || map.image.width>=2048){
      await quietFrame();start=performance.now();
    }
  }
  await quietFrame();
  // Compile for the same linear render target as the main display pass.
  const scratch=new THREE.WebGLRenderTarget(2,2,{type:display?THREE.HalfFloatType:THREE.UnsignedByteType});
  const stage=new THREE.Scene();
  stage.environment=scene.environment;
  stage.fog=scene.fog;
  stage.matrixWorldAutoUpdate=false;
  scene.traverseVisible(o=>{if(o.isLight)stage.children.push(o)});
  const lights=stage.children.length;
  const meshes=[];
  root.updateMatrixWorld(true);
  root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)});
  const renderIntoScratch=fn=>{
    const target=renderer.getRenderTarget(),dirty=renderer.shadowMap.needsUpdate;
    try{
      renderer.shadowMap.needsUpdate=false;
      renderer.setRenderTarget(scratch);
      return fn();
    }finally{
      renderer.setRenderTarget(target);
      renderer.shadowMap.needsUpdate=dirty;
    }
  };
  try{
    // Three keys lighting programs on the number of point/spot lights.
    // Warm the other variant in small batches, with detached light stand-ins.
    // Never toggle the visible garden while compiling or inherit its shadow pass.
    if(quality.lights && renderer.compileAsync && !root.isScene){
      const alternate=new THREE.Scene();
      alternate.matrixWorldAutoUpdate=false;
      alternate.fog=scene.fog;
      alternate.environment=scene.environment;
      const bulbs=new Set(nightLamps.map(n=>n.lamp));
      for(const light of stage.children)if(!bulbs.has(light))alternate.children.push(light);
      if(!lanternLevel)for(const lamp of bulbs){
        const standby=lamp.clone();
        standby.visible=true;
        alternate.add(standby);
      }
      const base=alternate.children.length,seen=new Set(),examples=[];
      for(const o of meshes){
        const m=o.material;
        if(!m?.isMeshStandardMaterial)continue;
        const sig=m.id+'/'+!!o.isInstancedMesh+'/'+!!o.geometry.attributes.color;
        if(seen.has(sig))continue;
        seen.add(sig);
        examples.push(o);
      }
      for(let i=0;i<examples.length;i+=8){
        await quietFrame();
        alternate.children.length=base;
        alternate.children.push(...examples.slice(i,i+8));
        await renderIntoScratch(()=>renderer.compileAsync(alternate,camera));
        await quietFrame();
        renderIntoScratch(()=>renderer.render(alternate,camera));
      }
      alternate.children.length=0;
    }
    if(renderer.compileAsync)await renderIntoScratch(()=>renderer.compileAsync(root,camera,scene));
    // Submit small groups so first use does not allocate every vertex buffer in a single frame.
    for(let i=0;i<meshes.length;){
      await quietFrame();
      let vertices=0;
      stage.children.length=lights;
      do{
        const mesh=meshes[i++];
        vertices+=mesh.geometry.attributes.position.count;
        stage.children.push(mesh);
      }while(i<meshes.length && vertices<175000 && stage.children.length-lights<85);
      renderIntoScratch(()=>renderer.render(stage,camera));
    }
  }catch(error){console.warn('Deferred GPU preparation',error)}
  finally{stage.children.length=0;scratch.dispose()}
}
async function upgradeHorizon(){
  const stage=new THREE.Scene();
  const full=await loadHorizon(stage,renderer,mobile,false,scene.environment,horizon?.horizon.value);
  if(!full)throw Error('Panorama unavailable');
  if(!params.has('original'))await prepareSky(renderer,full.horizon.value,quietFrame);
  await warm(stage);
  await swap();
  const old=scene.getObjectByName('苏州荷塘 · 四时环景');
  if(old){old.removeFromParent();old.geometry.dispose();old.material.dispose()}
  if(!scene.environment)scene.environment=stage.environment;
  scene.environmentRotation.copy(stage.environmentRotation);
  scene.background=null;scene.add(...stage.children);
  if(horizon?.horizon.value!==full.horizon.value)horizon?.horizon.value.dispose();
  horizon?.gardenField.value.dispose();
  // A panorama swap does not change the lighting or the submerged scene.
  // Transfer live uniforms without ending an ongoing weather transition.
  if(horizon && quality.pool){
    for(const key of ['horizonStrength','horizonPhase','horizonAir','horizonTime',
      'windClock','gardenFlow','horizonWeather','horizonWind','horizonSun','horizonTint']){
      const value=horizon[key].value;
      if(value?.isVector3||value?.isVector4||value?.isColor)full[key].value.copy(value);
      else full[key].value=value;
    }
    horizon=full;
    setWaterHorizon(water,horizon);
    if(water)water.forceUpdate=true;
  }else{
    horizon=full;
    setWaterHorizon(water,horizon);
    applyClimate(0);
  }
  completed.add('sky');
}

const inFlight=new Map(),failed=new Set();
let nextCheck=0,settled=false;

// Reserve the last part of each section for decoding, materials and the scene swap.
function gardenMeter(){
  const box=$('#garden-progress');
  if(!box || params.has('hold') || !quick)return null;
  const arc=$('#garden-arc'),label=$('#garden-detail-label'),retry=$('#garden-retry');
  const sections=Object.keys(filenames);
  const sizes=new Map(sections.flatMap(name=>filenames[name]).map(path=>
    [path,modelVersions[path.split('?')[0]][1]]));
  const total=[...sizes.values()].reduce((sum,bytes)=>sum+bytes,0);
  const installed=[...sections,'sky'];
  const fractions=new Map();
  let received=0,previous=-1,finished=false;
  function render(){
    if(!streaming||finished)return;
    const count=installed.filter(key=>completed.has(key)).length;
    const done=count===installed.length;
    const offline=!navigator.onLine;
    const blocked=installed.some(key=>failed.has(key));
    const state=done?'done':offline?'offline':blocked?'failed':'loading';
    const progress=done?100:Math.min(99,Math.floor(85*received/total+15*count/installed.length));
    if(progress!==previous){
      arc.setAttribute('stroke-dashoffset',100-progress);
      previous=progress;
    }
    if(box.dataset.state===state)return;
    box.hidden=false;
    box.dataset.state=state;
    retry.hidden=state!=='failed';
    label.textContent={loading:'正在细绘庭院…',done:'庭院细景已成',offline:'等待网络恢复',failed:'细景未齐'}[state];
    if(done){
      finished=true;
      setTimeout(()=>{
        box.dataset.state='fading';
        setTimeout(()=>{box.hidden=true},reducedMotion?0:700);
      },2600);
    }
  }
  function track(path,fraction){
    if(finished||!sizes.has(path))return;
    const prior=fractions.get(path)||0;
    if(fraction<=prior)return;
    received+=sizes.get(path)*(fraction-prior);
    fractions.set(path,fraction);
  }
  retry.addEventListener('click',()=>{
    for(const key of installed)failed.delete(key);
    settled=false;nextCheck=0;
    render();
  });
  window.addEventListener('offline',render);
  return {render,track};
}
const meter=gardenMeter();
function startSection(key){
  if(inFlight.has(key))return inFlight.get(key);
  failed.delete(key);
  performance.mark('start-'+key);
  const job=(key==='sky'?upgradeHorizon():loadPack(key)).then(()=>{
    performance.mark('ready-'+key);
    if(key==='desk'&&seated&&ui.notice.textContent==='正在铺纸理弦…')showNotice('案上已备好笔墨与琴');
    return true;
  }).catch(error=>{
    failed.add(key);
    console.warn('Retaining preview',key,error);
    if(key==='desk' && seated)showNotice('案上细节暂未备齐，点器物可重试');
    return false;
  }).finally(()=>{
    inFlight.delete(key);
    meter?.render();
    nextCheck=performance.now()+400;
  });
  inFlight.set(key,job);
  return job;
}
function schedule(now){
  if(now<nextCheck || !streaming || params.has('hold'))return;
  nextCheck=now+260;
  meter?.render();
  if(!navigator.onLine)return;
  const dark=climateAt(period,weather).lamp>.05;
  const wanted=priority({...position,heading,pitch,watching:!!viewing,dark});
  const next=wanted.find(k=>!completed.has(k)&&!failed.has(k));
  if(!next && !settled && !inFlight.size){
    settled=true;
    performance.mark(failed.size?'settled':'upgraded');
  }
  if(!next||inFlight.has(next))return;
  // Keep a second lane for explicit changes of viewpoint or time of day.
  const urgent=next==='desk'||(next==='lamps'&&dark)||(next==='background'&&!!viewing);
  if(!inFlight.size || (urgent && inFlight.size<2))void startSection(next);
}
function improve(){
  streaming=true;
  meter?.render();
  performance.mark('can-walk');
  nextCheck=0;
  if(navigator.onLine && !params.has('hold') && !completed.has('desk'))void startSection('desk');
}
window.addEventListener('online',()=>{
  failed.clear();settled=false;nextCheck=0;
  meter?.render();
});
function loadPack(key, progress) {
  if (requests.has(key)) return requests.get(key);
  loadStartedAt.set(key, performance.now());
  const partProgress = new Map();
  const paths = filenames[key];
  function track(path, fraction) {
    if(previewReady)meter?.track(path,fraction);
    if (!progress) return;
    partProgress.set(path, Math.max(partProgress.get(path) || 0, fraction));
    progress(Math.round([...partProgress.values()].reduce((sum, value) => sum + value, 0) * 100 / paths.length));
  }
  const pending = paths.map(path => loadModel(path, event => {
    // Without Content-Length use a conservative estimate until parsing finishes.
    track(path, event.total ? Math.min(1, event.loaded / event.total)
                            : Math.min(.95, event.loaded / (24 * 1024 * 1024)));
  }).then(model => {
    track(path, 1);
    return model;
  }));
  const details=quality.detail?loadDetail(key):null;
  const gateIndices = key === 'borders' || key === 'background' ? loadGateIndices() : null;
  const lotus = key === 'plants' ? loadLotusIndices() : null;
  const promise = Promise.all([Promise.all(pending), finishReady, gateIndices, lotus, gardenLight.ready,details]).then(async ([parts,,,lods,,records]) => {
    linkDetail(records,parts,paths,key);
    if(previewReady)await quietFrame();
    const root = new THREE.Group();
    for (const { scene: model } of parts) root.add(model);
    root.updateMatrixWorld(true);
    await finishSurface.prepare(key, root);
    if(previewReady)await quietFrame();
    if (key === 'plants') plantPond(root,lods);
    if (key === 'lamps') arrangeLanterns(root);
    dressCourt(key, root);
    dressGate(key, root);
    if (previewReady && key==='core') {
      // Keep a single water reflector. Each remaining preview is managed independently.
      root.traverse(o => { if (o.userData.group?.startsWith('Proxy') || o.userData.group === 'PondSurface') o.visible=false; });
    }
    if (previewReady) await quietFrame();
    await install(key, root);
    releasePreview(key);
    models.release(paths);
    completed.add(key);
    return root;
  }).catch(error => {
    requests.delete(key);
    throw error;
  });
  requests.set(key, promise);
  return promise;
}

async function install(key, root) {
  let pond;
  const seen = new Set();
  let shadowChange=false;
  if(key==='plants')pondMotion.attach(root);

  root.updateMatrixWorld(true);

  root.traverse(node => {
    const { group, interact } = node.userData;
    if (group?.startsWith('Proxy')) {
      if (!proxies.has(group)) proxies.set(group, []);
      proxies.get(group).push(node);
    }
    if (group === 'PondSurface') {
      node.traverse(child => { if (child.isMesh && !pond) pond = child; });
    }
    if (!node.isMesh) return;
    if (interact && key === 'desk') objects.push(node);
    node.castShadow = node.userData.fixture || (key === 'plants' && /leaf_blade|竹叶|孝顺竹/.test(node.name)) || node.userData.gateShadow || node.material?.name?.startsWith('SummerLotus/') || key === 'borders' || (key === 'core' && !group) || key === 'rocksNear' || key === 'rocks' || key === 'desk' || (key === 'pavilion' && !node.material?.userData?.curtain);
    node.receiveShadow = true;
    if(!reducedMotion && key==='pavilion' && node.material?.name?.includes('平纹绢')){
      // The static shadow map cannot follow a loose fabric edge.
      node.castShadow=false;
      if(!node.geometry.boundingSphere)node.geometry.computeBoundingSphere();
      node.geometry.boundingSphere.radius+=1.55;
    }
    for (const material of [].concat(node.material)) {
      if (!material || seen.has(material)) continue;
      seen.add(material);
      if (material.userData.lamp && material.emissive) lampMaterials.push(prepareLamp(material));
      if (material.userData.curtain) {
        material.side = THREE.FrontSide;
        material.transparent = true;
        material.depthWrite = false;
        node.castShadow = false;
      }
      breeze.install(node, material, key);
      gardenLight.install(material);
      const anisotropy = Math.min(mobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
      for (const map of [material.map, material.normalMap, material.roughnessMap]) {
        if (map) map.anisotropy = anisotropy;
      }
    }
  });
  const casts=o=>{if(o.isMesh&&o.castShadow)shadowChange=true};
  root.traverseVisible(casts);
  lightweight.get(key)?.traverseVisible(casts);
  if (key === 'desk') {
    // Turn the complete stack around its footprint so the orchid faces the seat.
    // Both meshes share a parent. Preserve the baked contact shadow and page offsets.
    const sheets = objects.filter(o => o.userData.interact === 'paper');
    const bounds = new THREE.Box3();
    for (const sheet of sheets) {
      if (!sheet.geometry.boundingBox) sheet.geometry.computeBoundingBox();
      bounds.union(sheet.geometry.boundingBox.clone().applyMatrix4(sheet.matrix));
    }
    const pivot = bounds.getCenter(new THREE.Vector3());
    for (const sheet of sheets) {
      sheet.position.x = 2 * pivot.x - sheet.position.x;
      sheet.position.z = 2 * pivot.z - sheet.position.z;
      sheet.rotation.y += Math.PI;
      sheet.updateMatrixWorld(true);
    }
    candle.install(root, objects);
    qin.attach(objects);
    writing=createWriting({root,renderer,ui,qin,reducedMotion,objects,act});
  }
  if (pond && !water) {
    water = createWater(pond, mobile);
    if (water) {
      scene.add(water);
      setWaterHorizon(water, horizon);
    }
  }
  if (key === 'borders' || key === 'plants' || key === 'pavilion' || key === 'lamps') reuseRepeatedMeshes(root);
  const replaced = { plants: 'ProxyPlant', pavilion: 'ProxySilk', desk: 'ProxyDesk', rocksNear: 'ProxyRock' }[key];
  if (replaced) for (const node of proxies.get(replaced) || []) node.visible = false;
  if (key === 'core') {
    const replacements = { plants: 'ProxyPlant', pavilion: 'ProxySilk', desk: 'ProxyDesk', rocksNear: 'ProxyRock' };
    for (const [finished, proxy] of Object.entries(replacements)) {
      if (completed.has(finished)) for (const node of proxies.get(proxy) || []) node.visible = false;
    }
  }

  if(previewReady){
    await warm(root);
    await swap();
  }
  scene.add(root);
  registerSight(root, key);
  if(!quality.pool||shadowChange)renderer.shadowMap.needsUpdate=true;
  if(water){
    water.forceUpdate=true;
    // Only the surface of the water sees the silk and the writing tools.
    // The bottom pass is a submerged orthographic capture.
    if(!quality.pool||!['pavilion','desk'].includes(key))water.invalidateBed();
  }
}

function reuseRepeatedMeshes(root) {
  const groups = new Map();
  root.traverse(node => {
    if (!node.isMesh || node.isInstancedMesh || Array.isArray(node.material) || node.material.transparent || node.userData.interact) return;
    // Cull each plant separately. Keep the dense flower sprays in local
    // groups so that a close view only submits the visible parts of the crown.
    const specimen = node.userData.specimen;
    let key = node.geometry.id + ':' + node.material.id;
    if (specimen) {
      const p = node.matrixWorld.elements;
      key += ':' + specimen;
      if (p[13] > .92) key += ':' + Math.floor(p[12] / 1.75);
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(node);
  });
  for (const matches of groups.values()) {
    if (matches.length < 3) continue;
    const source = matches[0];
    if (!source.userData.specimen && (source.geometry.index?.count || 0) > 18000) {
      // Spatial batches keep all original instances and their transform math.
      const cells = new Map();
      for (const mesh of matches) {
        const p = mesh.matrixWorld.elements;
        const cell = Math.floor(p[12]/2) + ':' + Math.floor(p[14]/2);
        if (!cells.has(cell)) cells.set(cell, []);
        cells.get(cell).push(mesh);
      }
      for (const cell of cells.values()) batch(cell);
    } else batch(matches);
  }
  function batch(matches) {
    const first = matches[0];
    const group = new THREE.InstancedMesh(first.geometry, first.material, matches.length);
    group.castShadow = first.castShadow;
    group.receiveShadow = first.receiveShadow;
    for (let i = 0; i < matches.length; i++) {
      group.setMatrixAt(i, matches[i].matrixWorld);
      matches[i].visible = false;
    }
    group.computeBoundingSphere();
    if (first.userData.specimen) group.boundingSphere.radius += .075; // wind travel
    root.add(group);
  }
}

function loadQuietly(key) {
  if (requests.has(key) || performance.now() - (loadStartedAt.get(key) ?? -10000) < 3500) return;
  loadPack(key).catch(error => console.warn('Unable to load garden section:', key, error));
}

async function enter(mode) {
  if (changing) return;
  changing = true;
  setAmbience(true);
  ui.enter.disabled = ui.goSeat.disabled = true;
  ui.entryActions.hidden = true;
  const requested=params.get('view');
  const east=mode==='walk'&&(!requested||['entry','walk'].includes(requested));
  const plan=ui.welcome.classList.contains('building')||(!previewReady&&!completed.has('core'))?showPlan(ui,reducedMotion,east):null;
  if(!plan)ui.status.textContent='正在入园…';
  try {
    await setup();
    const threshold=mode==='walk'&&requested==='threshold';
    plan?.progress(.02);
    if (quick && !previewReady && !completed.has('core')) {
      try { await loadPreview(plan); }
      catch (error) {
        console.warn('Loading original scene instead', error);
        await photoTexture;
        const prior=horizon;
        const oldSky=scene.getObjectByName('苏州荷塘 · 四时环景');
        const full=await loadHorizon(scene,renderer,mobile,false,scene.environment,prior?.horizon.value);
        if(full){
          oldSky?.removeFromParent();
          oldSky?.geometry.dispose();oldSky?.material.dispose();
          if(prior?.horizon.value!==full.horizon.value)prior?.horizon.value.dispose();
          prior?.gardenField.value.dispose();
          horizon=full;
          setWaterHorizon(water,horizon);
        }
      }
    }
    if (!previewReady) {
      const packs=['borders','rocksNear','plants','pavilion','core'];

      if(mode==='seat'||requested==='candle'||params.get('sheet')==='qin')packs.push('desk');
      if(threshold||['window','gate'].includes(requested))packs.push('background');
      // The walk loop streams distant stones and unlit lamps after entry.
      if(threshold||['hosta','azalea','myrtle'].includes(requested))packs.push('rocks');
      if(threshold||requested==='corridor'||(east&&climateAt(period,weather).lamp>.05))packs.push('lamps');
      // Weight sections by file count. Reserve the last part for decoding,
      // material preparation, horizon and the first real render.
      const units=packs.reduce((n,key)=>n+filenames[key].length,0);
      const progress=new Map();
      const report=(key,fraction)=>{
        if(!plan)return;
        progress.set(key,filenames[key].length*fraction);
        plan.progress(.02+.88*[...progress.values()].reduce((a,b)=>a+b,0)/units);
      };
      await Promise.all([photoTexture,...packs.map(async key=>{
        await loadPack(key,p=>report(key,p*.0066));
        report(key,1);
      })]);
    }
    await plan?.prepare();
    applyClimate(0);
    if (!previewReady && climateAt(period, weather).lamp > .05) loadQuietly('lamps');
    const startView = { window: 'windowView', gate: 'gateView' }[params.get('view')];
    if (['hosta', 'azalea', 'myrtle'].includes(params.get('view'))) {
      resetWalk();
      const shots = {
        hosta:  ['石畔玉簪', 4.85, -4.23, 4.14, -5.15, .38, 27],
        azalea: ['东岸疏枝', 4.85, -4.23, 3.91, -5.39, .38, 38],
        myrtle: ['西岸紫薇', 4.93, -4.76, -5.24, -4.73, 1.23, 18]
      };
      if (params.get('focus') === 'flower') {
        shots.myrtle = ['西岸紫薇', 4.93, -4.76, -4.18, -4.54, 2.015, 1.6];
        shots.hosta = ['石畔玉簪', 4.85, -4.23, 4.14, -5.15, .465, 14];
      }
      const [name, x, north, tx, ty, tz, fov] = shots[params.get('view')];
      position = { x, north };
      height = groundHeight(position) + 1.63;
      heading = Math.atan2(tx - x, ty - north);
      pitch = Math.atan2(tz - height, Math.hypot(tx - x, ty - north));
      viewing = { name, fov };
      camera.fov = framing(viewing, camera.aspect);
      camera.updateProjectionMatrix();
      updateCamera(); setLocation();
    } else if (threshold) {
      resetWalk();
      position={x:-3.68,north:3.99};
      height=groundHeight(position)+1.63;
      heading=2.63;
      pitch=-.075;
      updateCamera();setLocation();
    } else if (params.get('view') === 'silk') {
      resetWalk();
      position={x:3.96,north:-2.63};
      height=groundHeight(position)+1.63;
      heading=-.97;
      pitch=.035;
      updateCamera(); setLocation();
    } else if (params.get('view') === 'corridor') {
      resetWalk();
      position = { x: -.60, north: 1.05 };
      height = groundHeight(position) + 1.63;
      heading = 1.41;
      pitch = .09;
      updateCamera(); setLocation();
    } else if (params.get('view') === 'pond') {
      resetWalk();
      position = { x: -.42, north: .53 };
      height = groundHeight(position) + 1.63;
      heading = 3.09;
      pitch = -.273;
      updateCamera(); setLocation();
    } else if (params.get('view') === 'lotus') {
      resetWalk();
      position = { x: 4.86, north: -3.51 };
      const detail = params.get('focus') === 'flower';
      heading = Math.atan2(.95 - position.x, -3.2758 - position.north);
      pitch = Math.atan2(.51 - height, Math.hypot(.95 - position.x, -3.2758 - position.north));
      viewing = { name: '池东观荷', fov: detail ? 4.8 : 25 };
      camera.fov = framing(viewing, camera.aspect);
      camera.updateProjectionMatrix();
      updateCamera(); setLocation();
    } else if (gardenViews[startView]) {
      startWatching(startView, true);
    } else if (params.get('view') === 'candle') {
      // A low preview beside the table. Any walking input returns to eye height.
      seated = false;
      candleView = true;
      position = { x: -1.70, north: 1.143 };
      height = 1.355;
      heading = .665;
      pitch = -.332;
      updateCamera();
      setLocation();
    } else if (mode === 'seat') {
      sitNow();
      const look = params.get('look');
      if (look === 'desk' || look === 'table') {
        // Frame all four desk actions along with the lotus pond.
        heading = Math.PI + (look === 'table' ? .084 : -.44);
        pitch = -.45;
        updateCamera();
      }
    } else resetWalk();
    active = true;
    lastFrame = performance.now();
    nextBackgroundLoad = performance.now() + 3200;
    if(plan){
      // Hold the garden's first frame behind the ink until the wash clears.
      frame(lastFrame);
      await plan.reveal();
      lastFrame = performance.now();
    }else ui.welcome.hidden = true;
    ensureRenderLoop();
    ui.hud.hidden = false;
    if (previewReady && !streaming) void improve();
    if (document.body.classList.contains('classic')) showNotice(mode === 'seat' ? '拖动视野，看看池面' : mobile ? '左下角移动，拖动视野环顾' : 'WASD 移动，拖动视野环顾', 3600);
  } catch (error) {
    console.error(error);
    active=false;
    setAmbience(false);
    plan?.dispose();
    ui.entryActions.hidden = false;
    ui.status.textContent = '3D 庭院暂时无法载入，请重试。';
  } finally {
    changing = false;
    ui.enter.disabled = ui.goSeat.disabled = false;
  }
}

function startWatching(tag, instant = false) {
  if (!instant && (seated || changing || !nearView(tag, position))) return;
  stopWalking();
  viewing = gardenViews[tag];
  candleView = seated = false;
  keys.clear();
  hover = null;
  const angle = viewing.heading - heading;
  approach = {
    x: position.x, north: position.north, height, heading, pitch, fov: camera.fov,
    turn: Math.atan2(Math.sin(angle), Math.cos(angle)), start: performance.now(),
    duration: instant || reducedMotion ? 0 : 780,
  };
  followView(approach.start, 0);
  setLocation();
  updateCamera();
}

function leaveView() {
  viewing = approach = null;
}

function followView(now, dt) {
  const target = framing(viewing, camera.aspect);
  let fov = reducedMotion ? target : THREE.MathUtils.damp(camera.fov, target, 12, dt);
  if (approach) {
    const a = approach;
    const t = a.duration ? THREE.MathUtils.clamp((now - a.start) / a.duration, 0, 1) : 1;
    const ease = t*t*(3 - 2*t);
    const blend = (start, end) => THREE.MathUtils.lerp(start, end, ease);
    const x = blend(a.x, viewing.x), north = blend(a.north, viewing.north);
    if (!a.duration) position = { x, north };
    else advance(position, x - position.x, north - position.north);
    heading = a.heading + a.turn * ease;
    height = blend(a.height, viewing.height);
    pitch = blend(a.pitch, viewing.pitch);
    fov = blend(a.fov, target);
    if (t === 1) approach = null;
  }
  if (Math.abs(fov - target) < .01 && !approach) fov = target;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function resetWalk() {
  stopWalking();
  autoGaze=!params.has('view') || ['walk','entry'].includes(params.get('view'));
  leaveView();
  candleView = false;
  position = { ...spawn };
  height = groundHeight(position) + 1.63;
  heading = entry.heading;
  pitch = entry.pitch;
  seated = false;
  updateCamera();
  setLocation();
}

function sitNow() {
  stopWalking();
  lastInput=performance.now();
  if(previewReady && !completed.has('desk') && !params.has('hold')){
    if(active)showNotice('正在铺纸理弦…',4200);
    if(streaming)void startSection('desk');
  }
  leaveView();
  candleView = false;
  seated = true;
  keys.clear();
  position = { x: seating.x, north: seating.north };
  height = seating.eye;
  heading = seating.heading;
  pitch = seating.pitch;
  updateCamera();
  setLocation();
}

async function toggleSeat() {
  if (changing) return;
  if (seated) {
    deskIntent++;lastInput=performance.now();
    seated = false;
    position = { ...stand };
    height = groundHeight(position) + 1.63;
    heading = Math.PI;
    pitch = -.13;
    updateCamera();
    setLocation();
    showNotice('已起身');
    return;
  }
  if(previewReady){sitNow();return}
  changing = true;
  ui.seat.disabled = true;
  keys.clear();
  try {
    if (!completed.has('desk') || !completed.has('pavilion') || !completed.has('plants')) {
      showNotice('正在准备亭中座位…', 12000);
      await Promise.all([loadPack('desk'), loadPack('pavilion'), loadPack('plants')]);
    }
    if (!active) return;
    sitNow();
    if (document.body.classList.contains('classic')) showNotice('亭中坐席');
    else ui.notice.textContent = '';
  } catch (error) {
    console.error(error);
    showNotice('亭中模型暂时无法载入，请重试。');
  } finally {
    changing = false;
    ui.seat.disabled = false;
  }
}

function applyClimate(duration = 1350) {
  const preset = climateAt(period, weather);
  for (const button of document.querySelectorAll('[data-weather]')) {
    button.setAttribute('aria-pressed', String(button.dataset.weather === weather));
  }
  syncClimate(period);
  if (!previewReady && preset.lamp > .05 && active) loadQuietly('lamps');
  audio.changeWeather(weather);
  const blend = {
    sky: skyLight.color.clone(), floor: skyLight.groundColor.clone(), color: sunLight.color.clone(),
    direction: sunLight.position.clone().normalize(),
    phase: horizon?.horizonPhase.value.clone(), air: horizon?.horizonAir.value.clone(),
    ambient: skyLight.intensity, sunlight: sunLight.intensity, exposure: renderer.toneMappingExposure,
    background: scene.backgroundIntensity, water: water?.material.uniforms.color.value.clone() || new THREE.Color(preset.water),
    reflection: water?.material.uniforms.glint.value ?? .8,
    lamp: lanternLevel, wind: windLevel,
    snow:atmosphere.snow, shower:atmosphere.shower, squall:atmosphere.squall,
    heading:atmosphere.heading, speed:atmosphere.speed, gust:atmosphere.gust, turn:atmosphere.turn,
    fog: scene.fog.density, rainEffect: water?.material.uniforms.rain.value ?? horizon?.horizonAir.value.z ?? 0,
  };
  const angle=preset.heading-blend.heading;
  preset.heading=blend.heading+Math.atan2(Math.sin(angle),Math.cos(angle));
  const target = {
    sun: new THREE.Vector3(...preset.sun).normalize(),
    phase: new THREE.Vector3(...preset.phase), air: new THREE.Vector3(...preset.air),
    sky: new THREE.Color(preset.sky), floor: new THREE.Color(preset.floor),
    color: new THREE.Color(preset.color), water: new THREE.Color(preset.water),
  };
  transition = { start: performance.now(), duration: reducedMotion ? 0 : duration, blend, preset, target };
  paintClimate(performance.now());
}

function paintClimate(now) {
  if (!transition) return;
  const { start, duration, blend, preset, target } = transition;
  const t = duration === 0 ? 1 : THREE.MathUtils.smoothstep((now - start) / duration, 0, 1);
  const lerp = (from, to) => THREE.MathUtils.lerp(from, to, t);
  skyLight.color.copy(blend.sky).lerp(target.sky, t);
  skyLight.groundColor.copy(blend.floor).lerp(target.floor, t);
  sunLight.color.copy(blend.color).lerp(target.color, t);
  sunLight.position.lerpVectors(blend.direction, target.sun, t).setLength(17);
  if (blend.direction.distanceToSquared(target.sun) > .000001 && (now - lastShadow > (mobile ? 240 : 85) || t === 1)) {
    renderer.shadowMap.needsUpdate = true;
    lastShadow = now;
  }
  skyLight.intensity = lerp(blend.ambient, preset.ambient);
  sunLight.intensity = lerp(blend.sunlight, preset.sunlight);
  renderer.toneMappingExposure = lerp(blend.exposure, preset.exposure);
  scene.backgroundIntensity = lerp(blend.background, preset.background);
  scene.environmentIntensity = .35 * scene.backgroundIntensity;
  if (horizon) {
    horizon.horizonSun.value.copy(sunLight.position).normalize();
    horizon.horizonTint.value.copy(sunLight.color);
    horizon.horizonStrength.value = scene.backgroundIntensity;
    horizon.horizonPhase.value.lerpVectors(blend.phase, target.phase, t);
    horizon.horizonAir.value.lerpVectors(blend.air, target.air, t);
    gardenLight.update(sunLight,horizon.horizonPhase.value,horizon.horizonAir.value.z);
  }
  scene.fog.density = lerp(blend.fog, preset.fog);
  scene.fog.color.copy(skyLight.color).multiplyScalar(.57 * scene.backgroundIntensity);
  if (water) {
    const u = water.material.uniforms;
    u.color.value.copy(blend.water).lerp(target.water, t);
    u.glint.value = lerp(blend.reflection, preset.reflection);
    u.lightDir.value.copy(sunLight.position).normalize();
    u.lightTint.value.copy(sunLight.color);
    if (now - lastReflection > 110 || t === 1) {
      water.forceUpdate = true;
      lastReflection = now;
    }
  }
  lanternLevel = t===1 ? preset.lamp : lerp(blend.lamp,preset.lamp);
  // A zero-intensity point or spot light still contributes a shader loop.
  // Keep the fixtures, emissive material, candle and all nonzero lights.
  for(const {lamp} of nightLamps)lamp.visible=!quality.lights||lanternLevel!==0;
  finishSurface.dusk.value = lanternLevel;
  windLevel = lerp(blend.wind, preset.wind);
  const drops = lerp(blend.rainEffect, preset.air[2]);
  if (water) water.material.uniforms.rain.value = drops;
  atmosphere.water=drops;
  for(const key of ['snow','shower','squall','heading','speed','gust','turn']){
    atmosphere[key]=lerp(blend[key],preset[key]);
  }
  gardenLight.snow.value=atmosphere.snow;
  if (t >= 1) {
    water?.invalidateBed();
    transition = null;
  }
}

function setLocation() {
  let label = '池东步道';
  if (viewing) label = viewing.name;
  else if (seated) label = '亭中坐席';
  else if (position.x < -2.96 && position.north > 3.42) label = '月洞门前';
  else if (position.x < -2.96 && position.north > 1) label = '琴亭西阶';
  else if (groundHeight(position) > .26) label = position.x < 1.48 ? '琴亭' : '东廊';
  if (ui.position.textContent !== label) ui.position.textContent = label;
  setSeatIcon(seated);
  deskLight.hidden=!seated;
  $('#touch-move').hidden = seated;
}

// Keep the opening composition. Ease the gaze toward the path just once,
// and leave the player's pitch completely alone after the first manual tilt.
let autoGaze=false, stride=0, lift=0, walking=false;
let forwardSpeed=0, rightSpeed=0, blockedFor=0, warnedAt=null;
function stopWalking() {
  forwardSpeed=rightSpeed=lift=blockedFor=0;
  walking=autoGaze=false;
  clearEdgeHint();
}
function clearEdgeHint(){
  if(warnedAt && ui.notice.textContent===warnedAt.text){
    clearTimeout(noticeTimer);
    ui.notice.textContent='';
  }
  warnedAt=null;
}
function walk(dt) {
  const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
  const right=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const input=Math.hypot(forward,right);
  if(input){
    lastInput=performance.now();
    leaveView();
    candleView=false;
    walking=true;
  }
  const speed=input ? 1.53/input : 0;
  const rate=input ? 12 : 24;
  forwardSpeed=THREE.MathUtils.damp(forwardSpeed,forward*speed,rate,dt);
  rightSpeed=THREE.MathUtils.damp(rightSpeed,right*speed,rate,dt);
  if(!input && Math.hypot(forwardSpeed,rightSpeed)<.02)forwardSpeed=rightSpeed=0;
  const step=dt*Math.hypot(forwardSpeed,rightSpeed);
  let travelled=0;
  if(step>0){
    const sin=Math.sin(heading),cos=Math.cos(heading);
    const x=position.x,n=position.north;
    advance(position,dt*(sin*forwardSpeed+cos*rightSpeed),dt*(cos*forwardSpeed-sin*rightSpeed));
    travelled=Math.hypot(position.x-x,position.north-n);
    if(travelled>0)setLocation();
    if(warnedAt && Math.hypot(position.x-warnedAt.x,position.north-warnedAt.north)>.25)clearEdgeHint();
  }
  blockedFor=input && travelled<.12*step ? blockedFor+dt : 0;
  if(blockedFor>.72 && !warnedAt && !ui.notice.textContent){
    const east=position.x>1.48 && position.x<3.2 && position.north>-.42;
    const text=east?'入亭请走东廊石阶':'前方受阻，换个方向试试';
    warnedAt={...position,text};
    showNotice(text,1650);
  }
  if(autoGaze && walking){
    pitch=reducedMotion ? -.29 : THREE.MathUtils.damp(pitch,-.29,4.4,dt);
    if(Math.abs(pitch+.29)<.001)autoGaze=false;
  }
  // Distance drives the subtle step, so a blocked avatar never bobs in place.
  if(!reducedMotion){
    stride+=travelled*(2*Math.PI/.76);
    const target=.012*Math.sin(stride)*Math.min(1,travelled/Math.max(.001,1.35*dt));
    lift=THREE.MathUtils.damp(lift,target,20,dt);
    if(!travelled && Math.abs(lift)<.0001)lift=0;
  }
  if(!candleView && !viewing)height=THREE.MathUtils.damp(height,groundHeight(position)+1.63,11,dt);
}

function updateCamera() {
  camera.position.set(position.x, height+lift, -position.north);
  camera.rotation.set(pitch, -heading, 0, 'YXZ');
  camera.updateMatrixWorld();
}

function ensureRenderLoop() {
  if (!frameRequest) frameRequest = requestAnimationFrame(frame);
}

function frame(now) {
  frameRequest = 0;
  if (!active) return;
  const elapsed = Math.max(0, (now - lastFrame) / 1000);
  const dt = Math.min(.05, elapsed);
  lastFrame = now;
  if (document.hidden) {
    frameRequest = requestAnimationFrame(frame);
    return;
  }
  ambienceTime += dt;
  if (!qin.active && !ui.panel.open && !ui.hud.classList.contains('choose') && !seated && !changing) {
    walk(dt);
  } else if(walking || warnedAt)stopWalking();

  followView(now, dt);
  if(previewReady)schedule(now);
  else{
    if(position.north>-3.1 || now>nextBackgroundLoad+2300)loadQuietly('rocks');
    if(position.north>-.8 || (completed.has('pavilion') && now>nextBackgroundLoad+2800))loadQuietly('lamps');
    if(position.north>-.55 && position.x<5.55)loadQuietly('desk');
    if(position.x<0 || position.north>1.35 || (now>nextBackgroundLoad+2400 && completed.has('pavilion')))loadQuietly('background');
  }
  if (periodControl.value === 'auto') {
    cycleElapsed += elapsed;
    if (cycleElapsed >= 30) {
      period = periods[(periods.indexOf(period) + 1) % periods.length];
      cycleElapsed %= 30;
      applyClimate(10000);
    }
  }
  paintClimate(now);
  atmosphere.update(elapsed,position,weather,scene.backgroundIntensity,windLevel);
  const {wind, motion, flash, phase}=atmosphere;
  showWind(motion,atmosphere.speedNow,now);
  if (horizon) {
    horizon.gardenFlow.value.copy(motion);
    if(water && (flash>.55)!==(horizon.horizonWeather.value.y>.55))water.forceUpdate=true;
    horizon.horizonWeather.value.set(atmosphere.snow,flash,atmosphere.azimuth);
    horizon.windClock.value=phase;
    horizon.horizonTime.value = reducedMotion ? 0 : ambienceTime;
    horizon.horizonWind.value = reducedMotion ? 0 : wind;
  }
  lightLanterns(nightLamps, lampMaterials, lanternLevel, reducedMotion ? 0 : ambienceTime);
  candle.update(dt, ambienceTime, wind*(.77*motion.x+.23*motion.y),seated || qin.active || ui.panel.open && ui.panel.dataset.kind==='profile');
  const label = candle.lit ? '熄烛' : '点烛';
  if (deskLight.textContent !== label) deskLight.textContent = label;
  audio.listen(position,heading,atmosphere);
  pondMotion.update(elapsed,atmosphere,water?.material.uniforms.pondHits.value,scene.backgroundIntensity+flash*.6);
  breeze.update(phase,wind,motion,elapsed,atmosphere);
  gardenLight.wind.value = reducedMotion ? 0 : phase * 1.12;
  updateCamera();
  const baseFov=camera.fov;
  qin.frame(camera,now,candle.lit);
  writing?.frame(camera,now,!qin.active&&!ui.panel.open&&!drag&&
    (overBrush || hotspotData.brush.button.matches(':hover,:focus-visible') || !!document.pointerLockElement&&hover==='brush'));
  if (water) {
    water.material.uniforms.time.value = reducedMotion ? ambienceTime * .45 : ambienceTime;
    water.material.uniforms.wind.value = reducedMotion ? .30 : wind;
    water.material.uniforms.sunshine.value = sunLight.intensity / daylight.sunlight;
    water.checkView(camera);
    water.captureBed(renderer, scene);
  }
  // A diffuse cloud flash lights the scene without another shadow pass.
  const skyBase=skyLight.intensity;
  skyLight.intensity=skyBase+flash*1.72;
  updateHotspots();
  startSwap();
  if (display) display.render(scene, camera, lanternLevel,moving());
  else renderer.render(scene, camera);
  skyLight.intensity=skyBase;
  if(camera.fov!==baseFov){camera.fov=baseFov;camera.updateProjectionMatrix();}
  if (ui.welcome.hidden) ensureRenderLoop();
}

function updateHotspots() {
  const blocked = writing?.active || qin.active || ui.panel.open || ui.hud.classList.contains('choose') || ui.hud.classList.contains('clean');
  const allow = !blocked && (completed.has('desk') || previewReady && seated) && (seated || groundHeight(position) > .30);
  const locked = document.pointerLockElement === renderer.domElement;
  const hideAim = !locked || !!ui.panel.open;
  if (ui.aim.hidden !== hideAim) ui.aim.hidden = hideAim;
  const width = ui.view.clientWidth, h = ui.view.clientHeight;
  const classic = document.body.classList.contains('classic');
  let closest = Infinity;
  hover = null;
  camera.getWorldDirection(direction);
  for (const [tag, spot] of Object.entries(hotspotData)) {
    const anchor = classic ? spot.point : spot.anchor;
    viewVector.subVectors(anchor, camera.position);
    const allowed = gardenViews[tag]
      ? !seated && !blocked && nearView(tag, position)
      : allow && (tag !== 'chair' || !seated) && (tag!=='candle' || completed.has('desk'));
    let visible = !viewing && allowed && viewVector.lengthSq() < 8.6 && viewVector.dot(direction) > .20;
    let distance;
    if (visible) {
      viewVector.copy(anchor).project(camera);
      visible = Math.abs(viewVector.x) < .87 && Math.abs(viewVector.y) < .82 && Math.abs(viewVector.z) < 1;
      if (visible) {
        const [offsetX, offsetY] = classic ? spot.placement : tag === 'candle' ? [-Math.min(104, 43 / Math.max(.3, camera.position.distanceTo(anchor))), 0] : [0, 0];
        const x = (.5 + viewVector.x / 2) * width + offsetX;
        const y = (.5 - viewVector.y / 2) * h + offsetY;
        const tx = Math.round(x), ty = Math.round(y);
        if (tx !== spot.tx || ty !== spot.ty) {
          spot.tx = tx; spot.ty = ty;
          spot.button.style.transform = 'translate(' + tx + 'px,' + ty + 'px)';
        }
        distance = Math.hypot(viewVector.x * camera.aspect, viewVector.y);
      }
    }
    const hide = !visible || (locked && (classic || distance >= .52));
    if (spot.button.hidden !== hide) spot.button.hidden = hide;
    if(visible && !locked && (tag==='brush' && overBrush || !classic && spot.button.matches(':hover, :focus-visible'))) distance = -1;
    if (visible && distance < closest && distance < .52) {
      closest = distance;
      hover = tag;
    }
  }
  markFocus(hover, !mobile && !!hover && !classic);
}

function showNotice(message, duration = 2300) {
  ui.notice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { ui.notice.textContent = ''; }, duration);
}

function registerLook(canvas) {
  function setBrushHover(on) {
    overBrush=on;
    canvas.style.cursor=on?'pointer':'';
  }
  canvas.addEventListener('pointerleave',()=>setBrushHover(false));
  canvas.addEventListener('pointermove',event=>{
    if(!writing||writing.active||qin.active||ui.panel.open||drag||document.pointerLockElement||
       event.pointerType==='touch'||hotspotData.brush.button.hidden)return setBrushHover(false);
    const rect=canvas.getBoundingClientRect();
    mouse.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
    raycaster.setFromCamera(mouse,camera);
    setBrushHover(raycaster.intersectObject(writing.hit,false).length>0);
  });
  const lookBy = (dx, dy) => {
    if (approach) return;
    lastInput=performance.now();
    if(dy)autoGaze=false;
    heading += dx * .0034;
    pitch = THREE.MathUtils.clamp(pitch - dy * .0032, -1.22, 1.16);
  };
  canvas.addEventListener('pointerdown', event => {
    if (!active || qin.active || writing?.active || ui.panel.open || event.button !== 0) return;
    setBrushHover(false);
    if (document.pointerLockElement === canvas) {
      if (hover) act(hover);
      return;
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0 };
    canvas.setPointerCapture(event.pointerId);
  });
  document.addEventListener('pointermove', event => {
    if (document.pointerLockElement === canvas && active && !ui.panel.open) {
      lookBy(event.movementX, event.movementY);
      return;
    }
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.distance += Math.abs(dx) + Math.abs(dy);
    // Mouse steers the gaze. A finger drags the panorama itself.
    const sign=event.pointerType==='touch' ? -1 : 1;
    lookBy(dx*sign, dy*sign);
  });
  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    if (drag.distance < 5 && completed.has('desk') && (seated || groundHeight(position) > .30)) {
      const rect = canvas.getBoundingClientRect();
      mouse.set(2 * (event.clientX - rect.left) / rect.width - 1, -2 * (event.clientY - rect.top) / rect.height + 1);
      raycaster.setFromCamera(mouse, camera);
      const target = raycaster.intersectObjects(objects, false).find(hit => hit.object.visible && hit.distance < 2.6);
      if (target && target.object.userData.interact!=='inkstone') act(target.object.userData.interact);
    }
    drag = null;
  });
  const endDrag=e=>{if(drag?.id===e.pointerId)drag=null};
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  document.addEventListener('pointerlockchange',()=>{drag=null});
  canvas.addEventListener('dblclick', () => {
    if (!mobile && active && !writing?.active && !ui.panel.open && canvas.requestPointerLock) {
      try { canvas.requestPointerLock()?.catch(() => {}); } catch {}
    }
  });
}

function appendText(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  ui.inner.append(element);
  return element;
}

function openPanel(tag) {
  if (document.pointerLockElement) document.exitPointerLock();
  drag = null;
  keys.clear();
  ui.inner.replaceChildren();
  ui.inner.scrollTop = 0;
  ui.panel.dataset.kind = tag;
  if (tag === 'help' && !document.body.classList.contains('classic')) {
    openBook(ui.panel, ui.inner, mobile);
    ui.panel.showModal();
    return;
  }
  if (tag === 'profile') {
    openPortfolio(ui.panel, ui.inner, profile);
    ui.panel.showModal();
    return;
  }
  appendText('h2', '在庭院里走走').id = 'panel-title';
  appendText('p', '电脑用 WASD 或方向键移动，拖动鼠标环顾。双击场景可锁定鼠标，Esc 退出。朝向物品按 E，或直接点道具。点笔筒提笔，点手卷展卷。点烛台可点烛或吹熄。');
  appendText('p', 'V 对比原版界面，H 隐藏或恢复界面。坐定后界面会自动淡出，移动鼠标或轻触即可唤回。');
  appendText('p', '右上角可选择天气和时段。风会随天气转向，雷雨时有闪电，开启环境声能听见远雷。选择昼夜循环后，两分钟轮转一昼夜。选择任一固定时段即可停留。');
  appendText('p', '手机按住左下的方向键移动，拖动视野环顾。池水、种植区和园子外缘会挡住脚步。');
  if (!ui.panel.open) ui.panel.showModal();
}

async function act(tag) {
  const intent=++deskIntent;
  if(previewReady && !completed.has('desk') && ['brush','candle','qin'].includes(tag)){
    if(params.has('hold'))return showNotice('静览模式仅展示初景');
    showNotice('正在铺纸理弦…',4500);
    const ok=await startSection('desk');
    if(!ok || intent!==deskIntent || !active || !seated || ui.panel.open)return;
  }
  if (gardenViews[tag]) return startWatching(tag);
  if (tag === 'candle') {
    if (completed.has('desk')) showNotice(candle.toggle() ? '烛已点亮' : '烛已吹熄', 1250);
    return;
  }
  if (tag === 'chair') return toggleSeat();
  if (tag === 'scroll') return openPanel('profile');
  if (tag === 'brush') {
    if(!writing||writing.active||changing||qin.active||ui.panel.open)return;
    if(document.pointerLockElement)document.exitPointerLock();
    drag=null;
    keys.clear();
    overBrush=false;
    renderer.domElement.style.cursor='';
    if (!seated) {
      sitNow();
      heading=Math.PI+.084;
      pitch=-.45;
    }
    writing.begin();
    return;
  }
  if (tag === 'qin') {
    if(writing?.active)return qin.toggleMusic();
    if(document.pointerLockElement)document.exitPointerLock();
    keys.clear();
    drag=null;
    if(!completed.has('desk')) await loadPack('desk');
    qin.open();
  }
}

const keyMap = {
  KeyW: 'KeyW', ArrowUp: 'KeyW', KeyS: 'KeyS', ArrowDown: 'KeyS',
  KeyA: 'KeyA', ArrowLeft: 'KeyA', KeyD: 'KeyD', ArrowRight: 'KeyD',
};
window.addEventListener('keydown', event => {
  if (qin.active || event.defaultPrevented || ui.hud.classList.contains('choose')) return;
  if (event.target === periodControl && event.code.startsWith('Arrow')) return;
  if (!active || ui.panel.open || event.metaKey || event.ctrlKey || event.altKey) return;
  if (viewing && !event.repeat && (event.code === 'KeyE' || event.code === 'Escape')) {
    leaveView();
    setLocation();
    return;
  }
  if (keyMap[event.code]) {
    keys.add(keyMap[event.code]);
    event.preventDefault();
  } else if (event.code === 'KeyE' && hover && !event.repeat) {
    act(hover);
  }
});
window.addEventListener('keyup', event => keys.delete(keyMap[event.code]));
window.addEventListener('blur', () => { keys.clear(); drag=null; if(walking)stopWalking(); });
document.addEventListener('visibilitychange', () => { keys.clear(); drag=null; if(walking)stopWalking(); lastFrame = performance.now(); audio.syncVolume(); });
for (const button of document.querySelectorAll('[data-key]')) {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keys.add(button.dataset.key);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(name, () => keys.delete(button.dataset.key));
  }
}
for (const button of document.querySelectorAll('[data-weather]')) {
  button.addEventListener('click', () => {
    if (weather === button.dataset.weather) return;
    weather = button.dataset.weather;
    applyClimate();
  });
}
periodControl.addEventListener('change', () => {
  if (periodControl.value === 'auto') {
    cycleElapsed = 26;
    syncClimate(period);
    showNotice('昼夜循环已开启 · 两分钟一轮');
  } else {
    period = periodControl.value;
    applyClimate(1800);
  }
});
ui.enter.addEventListener('click', () => enter('walk'));
ui.goSeat.addEventListener('click', () => enter('seat'));
ui.seat.addEventListener('click', toggleSeat);
$('#help').addEventListener('click', () => openPanel('help'));
$('#welcome-profile').addEventListener('click', () => openPanel('profile'));
$('#return-home').addEventListener('click', () => {
  if (document.pointerLockElement) document.exitPointerLock();
  deskIntent++;
  active = false;
  cancelAnimationFrame(frameRequest);
  frameRequest = 0;
  keys.clear();
  qin.stop();
  setAmbience(false);
  ui.hud.hidden = true;
  ui.welcome.hidden = false;
  ui.entryActions.hidden = false;
  ui.status.textContent = '';
  ui.enter.focus();
});
// Autoplay may leave resume() pending until a gesture. Keep the switch
// responsive and honour a mute even if an earlier resume finishes later.
let ambienceWanted = false;
function setAmbience(on) {
  ambienceWanted = on;
  ui.mute.setAttribute('aria-pressed', String(on));
  if (on) return void startAmbience();
  audio.enabled = false;
  audio.syncVolume();
}

async function startAmbience() {
  try {
    const running = await audio.wake();
    if (!ambienceWanted || audio.enabled) return;
    if (!running) return setAmbience(false);
    if (!audio.ambience) audio.createAmbience();
    audio.enabled = true;
    audio.syncVolume();
  } catch (error) {
    if (error.name === 'NotAllowedError' || !ambienceWanted || audio.enabled) return;
    setAmbience(false);
    showNotice('环境声暂时无法播放');
  }
}

ui.mute.addEventListener('click', () => setAmbience(!ambienceWanted));
function resumeAmbience(event) {
  if (!ambienceWanted || audio.context?.state === 'running') return;
  if (event.target.closest?.('#mute, #ambient')) return;
  void startAmbience();
}
for (const gesture of ['pointerdown', 'pointerup', 'keydown', 'click']) {
  window.addEventListener(gesture, resumeAmbience, { capture: true, passive: true });
}

void enter(params.get('view') === 'seat' ? 'seat' : 'walk').then(() => {
  const sheet = params.get('sheet');
  if (active && sheet === 'qin') act('qin');
  if (active && ['help','profile'].includes(sheet)) openPanel(sheet);
});
