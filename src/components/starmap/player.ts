import {tracks,synthesize} from './music';
import type {Soundscape} from './soundscape';

const stamp=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s)%60).padStart(2,'0');
const buffers=new Map<number,Promise<AudioBuffer>>();
// Web Audio 的采样时钟同时决定唱针、进度和唱片角度。动画暂停时音频仍可独立收听。
export function turntable(sound:Soundscape){
  const el=(id:string)=>document.getElementById(id)!;
  const root=el('turntable'),button=el('play-track'),meter=el('elapsed'),disc=el('play-disc');
  const choices=[...root.querySelectorAll<HTMLButtonElement>('[data-track]')];
  let source:AudioBufferSourceNode|undefined,amp:GainNode|undefined,analyser:AnalyserNode|undefined;
  let choice=0,offset=0,begin=0,job=0,loading=false,used=false;
  const wave=new Float32Array(1024);
  const elapsed=()=>source?Math.min(tracks[choice].seconds,Math.max(0,source.context.currentTime-begin)):offset;
  function display(){
    const total=tracks[choice].seconds,value=elapsed(),text=stamp(value)+' / '+stamp(total);
    if(meter.textContent!==text)meter.textContent=text;
    const progress=String(100-value/total*100);
    for(const ring of root.querySelectorAll<SVGCircleElement>('.needle'))ring.style.strokeDashoffset=progress;
  }
  function update(){
    const active=!!source||loading;
    const action=loading?'取消准备':active?'暂停':'播放';
    for(const target of [button,disc]){
      target.setAttribute('aria-label',action+' · '+tracks[choice].name);
      target.title=action;target.setAttribute('aria-pressed',String(active));
    }
    root.dataset.playing=String(!!source);
    root.setAttribute('aria-busy',String(loading));
    el('track-title').textContent=loading?'调弦中…':tracks[choice].title;
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===choice)));
    display();
  }
  function pause(reset=false){
    job++;loading=false;
    offset=reset?0:elapsed();
    if(source&&amp){
      const t=source.context.currentTime;
      source.onended=null;
      amp.gain.cancelScheduledValues(t);amp.gain.setTargetAtTime(0,t,.012);
      source.stop(t+.075);source=undefined;
    }
    sound.duck(false);
    update();
  }
  async function play(){
    const seq=++job;
    loading=true;used=true;update();
    try{
      const ready=sound.listen();
      if(!buffers.has(choice))buffers.set(choice,synthesize(choice));
      const [{context,output},buffer]=await Promise.all([ready,buffers.get(choice)!]);
      if(seq!==job||!sound.on)return;
      analyser??=context.createAnalyser();analyser.fftSize=wave.length;
      source=context.createBufferSource();source.buffer=buffer;
      amp=context.createGain();amp.gain.value=0;
      const now=context.currentTime;
      amp.gain.setTargetAtTime(1,now,.012);
      source.connect(amp).connect(analyser);
      analyser.disconnect();analyser.connect(output);
      source.onended=()=>{if(seq===job){source=undefined;pause(true)}};
      begin=now-offset;
      source.start(now,offset);
      sound.duck(true);
      loading=false;update();
    }catch{
      if(seq!==job)return;
      buffers.delete(choice);pause(true);
      el('track-title').textContent='播放失败，请再试一次';
    }
  }
  disc.onclick=button.onclick=()=>source||loading?pause():void play();
  choices.forEach((b,i)=>b.onclick=()=>{
    if(choice===i){button.click();return}
    pause(true);choice=i;void play();
  });
  sound.onMute=()=>pause();
  // 减弱动态、离境或页面动画暂停时，仅更新读数和进度。
  window.setInterval(()=>{if(source&&document.getElementById('stage')!.dataset.arrived==='sound')display()},200);
  update();
  return function sample(still:boolean){
    if(!used)return;
    if(source&&!still){
      analyser!.getFloatTimeDomainData(wave);
      display();
    }
    return {wave,time:still?0:elapsed(),active:!!source&&!still};
  };
}
export type Playback=ReturnType<ReturnType<typeof turntable>>;
