import { makeRainSounds } from './rain-sound.mjs?storm=1';

export class GardenSound {
  constructor(settings) {
    this.settings = settings;
    this.enabled = false;
    this.weather = 'sun';
  }

  async wake() {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return false;
    this.context ||= new AudioEngine();
    if (this.context.state !== 'running') await this.context.resume();
    return this.context.state === 'running';
  }

  async toggleAmbience() {
    if (!await this.wake()) return false;
    this.enabled = !this.enabled;
    if (!this.ambience) this.createAmbience();
    this.changeWeather(this.weather);
    return this.enabled;
  }

  createAmbience() {
    const context = this.context;
    this.ambience=context.createGain();
    this.ambience.gain.value=0;
    // Leave normal levels unchanged and round off coincident thunder peaks.
    const ceiling=context.createWaveShaper();
    ceiling.curve=Float32Array.from({length:4097},(_,i)=>{
      const x=i/2048-1;
      return Math.abs(x)<=.7?x:Math.sign(x)*(.7+.2*Math.tanh((Math.abs(x)-.7)/.2));
    });
    this.ambience.connect(ceiling).connect(context.destination);
    this.layers=makeRainSounds(context,this.ambience);
  }

  syncVolume(){
    if(!this.ambience)return;
    const active=this.enabled && !document.hidden;
    const now=this.context.currentTime;
    this.ambience.gain.setTargetAtTime(active?1:0,now,active?.12:.015);
    if(!active)this.layers.clear();
    if(active && this.weather==='storm')this.layers.prepareThunder();
    if((!active || this.weather!=='storm') && this.rumble){
      this.rumble.gain.cancelScheduledValues(now);
      this.rumble.gain.setTargetAtTime(0,now,.06);
    }
  }

  changeWeather(weather) {
    this.weather=weather;
    this.syncVolume();
  }

  listen(position,heading,air){
    if(!this.enabled)return;
    this.heading=heading;
    this.layers.listen(position,heading,air);
    if(this.weather==='storm')this.layers.prepareThunder();
  }

  thunder(proximity,azimuth) {
    if(!this.enabled || this.weather!=='storm' || this.context?.state!=='running')return;
    this.rumble=this.layers.thunder(proximity,Math.cos(azimuth-this.heading));
  }
}
