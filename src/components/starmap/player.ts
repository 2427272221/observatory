import {tracks,synthesize} from './music';
import type {Soundscape} from './soundscape';

const stamp=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s)%60).padStart(2,'0');
const announcements=['下一首，松风入弦。请听，风从第七根弦上走过。','下一首，檐下夜航。雨声替你翻页。','下一首，星潮。把灯留在岸上，我们去听海。'];
type Track={music:AudioBuffer;line:AudioBuffer|null};
type Slot={index:number;source:AudioBufferSourceNode;voice?:AudioBufferSourceNode;gain:GainNode;begin:number;end:number};
const buffers=new Map<number,Promise<Track>>();
function load(context:AudioContext,i:number){
  if(!buffers.has(i)){
    const voice=fetch(import.meta.env.BASE_URL.replace(/\/?$/,'/')+'radio/voice-'+i+'.mp3')
      .then(r=>r.arrayBuffer()).then(data=>context.decodeAudioData(data)).catch(()=>null);
    const music=fetch(import.meta.env.BASE_URL.replace(/\/?$/,'/')+'radio/track-'+i+'.flac')
      .then(r=>r.arrayBuffer()).then(data=>context.decodeAudioData(data))
      .catch(()=>synthesize(i));
    const ready=Promise.all([music,voice]).then(([music,line])=>({music,line}));
    buffers.set(i,ready);
    void ready.catch(()=>buffers.delete(i));
  }
  return buffers.get(i)!;
}

// 提前把下一首和报幕提交给音频时钟。即使主线程忙于进境，曲尾也无需等待 DOM 回调。
export function turntable(sound:Soundscape){
  const el=(id:string)=>document.getElementById(id)!;
  const root=el('turntable'),button=el('play-track'),meter=el('elapsed'),disc=el('play-disc');
  const choices=[...root.querySelectorAll<HTMLButtonElement>('[data-track]')];
  const mini=el('radio-play'),caption=el('broadcast');
  let current:Slot|undefined,next:Slot|undefined,analyser:AnalyserNode|undefined;
  let choice=0,offset=0,job=0,loading=false,used=false,captionTimer=0;
  const wave=new Float32Array(1024);
  const elapsed=()=>current?Math.min(tracks[choice].seconds,Math.max(0,current.source.context.currentTime-current.begin)):offset;
  const rings=root.querySelectorAll<SVGCircleElement>('.needle');
  let lastProgress='';
  function display(){
    const total=tracks[choice].seconds,value=elapsed(),text=stamp(value)+' / '+stamp(total);
    if(meter.textContent!==text)meter.textContent=text;
    // 量化到每圈 4000 个位置，最大唱片上每格仍不足半个 CSS 像素。
    const progress=String(100-Math.round(value/total*4000)/40);
    if(progress===lastProgress)return;
    lastProgress=progress;
    for(const ring of rings)ring.style.strokeDashoffset=progress;
  }
  function update(){
    const active=!!current||loading;
    const action=loading?'取消准备':active?'暂停':'播放';
    for(const target of [button,disc]){
      target.setAttribute('aria-label',action+' · '+tracks[choice].name);
      target.title=action;target.setAttribute('aria-pressed',String(active));
    }
    mini.setAttribute('aria-label',action+'电台 · '+tracks[choice].title);
    mini.setAttribute('aria-pressed',String(active));
    el('radio-title').textContent=loading?'调弦中…':tracks[choice].title;
    root.dataset.playing=String(!!current);
    root.setAttribute('aria-busy',String(loading));
    el('track-title').textContent=loading?'调弦中…':tracks[choice].title;
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===choice)));
    display();syncClock();
  }
  function pause(reset=false){
    job++;loading=false;
    clearTimeout(captionTimer);caption.hidden=true;
    offset=reset?0:elapsed();
    for(const slot of [current,next]){
      if(!slot)continue;
      const {source,voice,gain}=slot,t=source.context.currentTime;
      source.onended=null;voice?.stop();
      gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.012);
      source.stop(t+.075);
    }
    current=next=undefined;
    sound.duck(false);update();
  }
  function schedule(context:AudioContext,index:number,track:Track,start:number,from=0):Slot{
    const {music,line}=track;
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=music;gain.gain.value=0;
    source.connect(gain).connect(analyser!);
    let voice:AudioBufferSourceNode|undefined;
    const cue=from===0&&line;
    const at=Math.max(start,context.currentTime);
    gain.gain.setTargetAtTime(cue ? .26 : 1,at,.012);
    if(cue){
      voice=context.createBufferSource();voice.buffer=cue;
      voice.connect(analyser!);voice.start(at+.12);
      gain.gain.setTargetAtTime(1,at+cue.duration,.32);
    }
    source.start(at,from);
    return {index,source,voice,gain,begin:at-from,end:at+music.duration-from};
  }
  function present(context:AudioContext,slot:Slot,seq:number,announce:boolean){
    current=slot;next=undefined;choice=slot.index;loading=false;offset=0;
    sound.duck(true);update();
    clearTimeout(captionTimer);
    if(announce){
      caption.hidden=false;caption.textContent='守夜人　'+announcements[choice];
      captionTimer=window.setTimeout(()=>caption.hidden=true,1000*(slot.voice?.buffer?.duration??6));
    }
    const following=(choice+1)%tracks.length;
    void load(context,following).then(track=>{
      if(seq===job&&slot===current)next=schedule(context,following,track,slot.end);
    }).catch(()=>{/* 预取失败时在本曲结束后重新加载。 */});
    slot.source.onended=()=>{
      if(seq!==job||slot!==current)return;
      if(next)present(context,next,seq,true);
      else{current=undefined;choice=following;void play()}
    };
  }
  async function play(){
    const seq=++job;
    loading=true;used=true;update();
    try{
      const {context,output}=await sound.listen();
      if(seq!==job||!sound.on)return;
      const track=await load(context,choice);
      if(seq!==job||!sound.on)return;
      if(!analyser){
        analyser=context.createAnalyser();analyser.fftSize=wave.length;analyser.connect(output);
      }
      present(context,schedule(context,choice,track,context.currentTime,offset),seq,offset===0);
    }catch{
      if(seq!==job)return;
      buffers.delete(choice);pause(true);
      el('radio-title').textContent='重试播放';el('track-title').textContent='播放失败，请再试一次';
    }
  }
  el('radio-next').onclick=()=>{pause(true);choice=(choice+1)%tracks.length;void play()};
  mini.onclick=disc.onclick=button.onclick=()=>current||loading?pause():void play();
  choices.forEach((b,i)=>b.onclick=()=>{
    if(choice===i){button.click();return}
    pause(true);choice=i;void play();
  });
  sound.onMute=()=>pause();
  // 声波仍逐帧取样。进度表读音频时钟，离开声音境不再改写 SVG。
  let clock=0;
  function syncClock(){
    clearInterval(clock);
    if(!current||document.hidden||stage.dataset.arrived!=='sound')return;
    display();clock=window.setInterval(display,50);
  }
  const stage=el('stage');
  new MutationObserver(syncClock).observe(stage,{attributes:true,attributeFilter:['data-arrived']});
  document.addEventListener('visibilitychange',syncClock);
  update();
  return function sample(still:boolean){
    if(!used)return;
    if(current&&!still){
      analyser!.getFloatTimeDomainData(wave);
    }
    return {wave,time:still?0:elapsed(),active:!!current&&!still};
  };
}
export type Playback=ReturnType<ReturnType<typeof turntable>>;
