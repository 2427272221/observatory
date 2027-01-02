import type {Weather} from './weather';

type WorldId='life'|'make'|'research'|'visual'|'image'|'sound'|'text'|'far';

type Voice={
  oscillator:OscillatorNode;
  filter:BiquadFilterNode;
  gain:GainNode;
  frequency:number;
  bell:number;
};

const profiles:Record<WorldId,{wave:OscillatorType;frequency:number;noise: BiquadFilterType;cutoff:number;bell:number}>= {
  life:{wave:'sine',frequency:112,noise:'bandpass',cutoff:1800,bell:1.08},
  far:{wave:'sine',frequency:57,noise:'bandpass',cutoff:460,bell:.72},
  sound:{wave:'triangle',frequency:76,noise:'lowpass',cutoff:1450,bell:.9},
  text:{wave:'sine',frequency:132,noise:'highpass',cutoff:1050,bell:.66},
  visual:{wave:'sine',frequency:83,noise:'lowpass',cutoff:700,bell:.62},
  image:{wave:'triangle',frequency:59,noise:'highpass',cutoff:3300,bell:.58},
  research:{wave:'sine',frequency:148,noise:'bandpass',cutoff:780,bell:.82},
  make:{wave:'sawtooth',frequency:52,noise:'bandpass',cutoff:2100,bell:.72},
};

// 只在用户点击后创建 AudioContext。环境音由 Web Audio 实时合成，电台也通过这个总线播放。
export class Soundscape{
  private context?:AudioContext;
  private master?:GainNode;
  private garden?:GainNode;
  private ducked=false;
  private touring=false;
  onMute?:()=>void;
  get on(){return this.enabled}
  duck(active:boolean){
    if(active===this.ducked)return;
    this.ducked=active;
    if(!this.garden||!this.context)return;
    this.garden.gain.setTargetAtTime(active&&!this.touring?.14:1,this.context.currentTime,active?.055:.32);
  }
  private voices=new Map<WorldId,Voice>();
  private noise?:AudioBufferSourceNode;
  private noiseGains=new Map<WorldId,GainNode>();
  private enabled=false;
  private world:WorldId|null=null;
  private weather:Weather='clear';
  private air?:BiquadFilterNode;
  private airGain?:GainNode;
  private lastTick=0;
  private riseTone?:{tone:OscillatorNode;volume:GainNode};
  rise(){
    if(!this.enabled||!this.context||!this.garden)return;
    const ctx=this.context,t=ctx.currentTime,tone=ctx.createOscillator(),volume=ctx.createGain();
    tone.frequency.setValueAtTime(118,t);tone.frequency.exponentialRampToValueAtTime(586,t+1.85);
    volume.gain.setValueAtTime(0,t);volume.gain.linearRampToValueAtTime(.042,t+.85);
    volume.gain.setTargetAtTime(.013,t+1.92,.54);
    tone.connect(volume).connect(this.garden);tone.start(t);this.riseTone={tone,volume};
  }
  release(){
    if(!this.riseTone||!this.context)return;
    const {tone,volume}=this.riseTone,t=this.context.currentTime;
    if(volume.gain.cancelAndHoldAtTime)volume.gain.cancelAndHoldAtTime(t);
    else volume.gain.cancelScheduledValues(t);
    volume.gain.setTargetAtTime(0,t,.032);tone.stop(t+.19);this.riseTone=undefined;
  }

  private createNoise(context:AudioContext){
    const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.34;
    const source=context.createBufferSource();source.buffer=buffer;source.loop=true;
    this.noise=source;
    return source;
  }

  private ensure(){
    if(this.context)return;
    const context=new AudioContext();
    const master=context.createGain();master.gain.value=0;master.connect(context.destination);
    this.context=context;this.master=master;
    const garden=this.garden=context.createGain();
    garden.connect(master);
    for(const [id,profile] of Object.entries(profiles) as [WorldId,(typeof profiles)[WorldId]][]){
      const oscillator=context.createOscillator();oscillator.type=profile.wave;oscillator.frequency.value=profile.frequency;
      const filter=context.createBiquadFilter();filter.type=profile.noise;filter.frequency.value=profile.cutoff;filter.Q.value=.6;
      const gain=context.createGain();gain.gain.value=0;
      oscillator.connect(filter).connect(gain).connect(garden);oscillator.start();
      this.voices.set(id,{oscillator,filter,gain,frequency:profile.frequency,bell:profile.bell});
      const noiseGain=context.createGain();noiseGain.gain.value=0;noiseGain.connect(garden);this.noiseGains.set(id,noiseGain);
    }
    const source=this.createNoise(context);
    for(const [id,profile] of Object.entries(profiles) as [WorldId,(typeof profiles)[WorldId]][]){
      const filter=context.createBiquadFilter();filter.type=profile.noise;filter.frequency.value=profile.cutoff;
      source.connect(filter).connect(this.noiseGains.get(id)!);
    }
    this.air=context.createBiquadFilter();this.air.type='bandpass';this.air.Q.value=.56;
    this.airGain=context.createGain();this.airGain.gain.value=0;
    source.connect(this.air).connect(this.airGain).connect(garden);
    source.start();
    window.setInterval(()=>this.bell(),1700);
    window.setInterval(()=>this.hour(),500);
  }

  setWeather(weather:Weather){
    this.weather=weather;
    if(!this.context||!this.air||!this.airGain)return;
    const now=this.context.currentTime;
    const [cutoff,level]={clear:[680,0],rain:[3350,.092],snow:[930,.048],fog:[270,.071]}[weather];
    this.air.frequency.setTargetAtTime(cutoff,now,.24);
    this.airGain.gain.setTargetAtTime(this.enabled&&!this.world?level:0,now,.35);
  }

  // 只有跨过本地整点且页面仍在前台才敲一次，不补敲后台或静音期间错过的钟。
  private hour(){
    const wall=new Date(),previous=this.lastTick;
    this.lastTick=+wall;
    if(!this.enabled||document.hidden||!this.context||!this.master||!previous||
      +wall-previous>2500||+wall<=previous||wall.getMinutes()!==0||wall.getSeconds()>1||
      new Date(previous).getHours()===wall.getHours())return;
    this.chime();
  }

  chime(){
    if(!this.enabled||!this.context||!this.garden)return;
    const t=this.context.currentTime;
    for(const [pitch,level,decay] of [[174,.042,5.2],[350.1,.023,3.6],[461,.013,2.7],[706,.008,1.6],[1024,.004,.68]]){
      const tone=this.context.createOscillator(),gain=this.context.createGain();
      tone.frequency.value=pitch;
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(level,t+.012);
      gain.gain.exponentialRampToValueAtTime(.00001,t+decay);
      tone.connect(gain).connect(this.garden);
      tone.start(t);tone.stop(t+decay+.02);
    }
  }

  private bell(){
    const context=this.context,master=this.garden;
    if(!context||!master||!this.enabled)return;
    const now=context.currentTime;
    const profile=this.world?profiles[this.world]:{bell:.6,frequency:92};
    const scale=[1,1.125,1.25,1.5,1.667];
    const frequency=(profile.frequency??92)*scale[Math.floor(Math.random()*scale.length)];
    const oscillator=context.createOscillator();
    const gain=context.createGain();
    oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,now);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.018*(profile.bell??.6),now+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,now+1.35);
    oscillator.connect(gain).connect(master);oscillator.start(now);oscillator.stop(now+1.4);
  }

  blend(a:WorldId,b:WorldId,t:number){
    if(!this.enabled||!this.context||!this.garden)return;
    const now=this.context.currentTime;
    if(!this.touring){
      this.touring=true;
      this.garden.gain.setTargetAtTime(1,now,.15);
    }
    this.world=t<.5?a:b;
    this.setWeather(this.weather);
    for(const [key,voice] of this.voices){
      const weight=key===a?Math.cos(t*Math.PI/2):key===b?Math.sin(t*Math.PI/2):0;
      voice.gain.gain.setTargetAtTime(.032*weight,now,.09);
      this.noiseGains.get(key)!.gain.setTargetAtTime(.013*weight,now,.09);
    }
  }
  finishMix(id:string|null){
    this.touring=false;
    if(this.garden&&this.context)this.garden.gain.setTargetAtTime(this.ducked?.14:1,this.context.currentTime,.13);
    this.setWorld(id);
  }

  setWorld(id:string|null){
    this.world=id&&id in profiles?id as WorldId:null;
    this.setWeather(this.weather);
    const context=this.context,now=context?.currentTime;
    if(!context||now===undefined)return;
    for(const [key,voice] of this.voices){
      const active=this.enabled&&((this.world===null&&key==='visual')||key===this.world);
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setTargetAtTime(active?.012:0,now,.34);
      const noise=this.noiseGains.get(key)!;
      noise.gain.cancelScheduledValues(now);noise.gain.setTargetAtTime(active?.0028:0,now,.34);
    }
  }

  async listen(){
    this.ensure();
    if(!this.enabled)this.setEnabled(true);
    await this.context!.resume();
    return {context:this.context!,output:this.master!};
  }
  async toggle(){
    if(this.enabled){this.setEnabled(false);return}
    try{await this.listen()}catch{
      if(this.master)this.setEnabled(false);
      document.getElementById('status')!.textContent='无法开启声景，请检查浏览器音频权限。';
    }
  }
  private setEnabled(value:boolean){
    this.enabled=value;this.lastTick=Date.now();
    if(!value){this.release();this.onMute?.()}
    const now=this.context!.currentTime;
    this.master!.gain.cancelScheduledValues(now);
    this.master!.gain.setTargetAtTime(this.enabled?.72:0,now,.18);
    const button=document.getElementById('soundscape');
    button?.setAttribute('aria-pressed',String(this.enabled));
    if(button){button.title=this.enabled?'静音声景':'开启声景';button.dataset.on=this.enabled?'':'false';}
    const opening=document.getElementById('opening-sound')!;
    opening.setAttribute('aria-pressed',String(value));
    opening.textContent='声景 · '+(value?'开':'关');
    this.setWorld(this.world);
  }
}
