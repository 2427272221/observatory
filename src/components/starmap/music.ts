// 三首原创短曲。音高、节拍、力度和音色均在本页计算，不依赖媒体文件。
export const tracks=[
  {name:'古琴泛音',title:'松风入弦',seconds:36},
  {name:'雨夜钢琴',title:'檐下夜航',seconds:40},
  {name:'星空合成器',title:'星潮',seconds:44}
];

export async function synthesize(index:number){
  const duration=tracks[index].seconds,rate=32000;
  const audio=new OfflineAudioContext(2,rate*duration,rate);
  const mix=audio.createGain(),echo=audio.createDelay(),feedback=audio.createGain();
  const damp=audio.createBiquadFilter();
  damp.frequency.value=2300;
  echo.delayTime.value=[.383,.267,.529][index];
  feedback.gain.value=[.26,.17,.33][index];
  mix.connect(audio.destination);
  mix.connect(echo).connect(damp).connect(feedback);
  feedback.connect(echo);feedback.connect(audio.destination);
  mix.gain.setValueAtTime(.78,0);
  mix.gain.setValueAtTime(.78,duration-3);
  mix.gain.linearRampToValueAtTime(0,duration-.1);
  const beat=(duration-3)/48;
  const noise=audio.createBuffer(1,rate*2,rate);
  const samples=noise.getChannelData(0);
  let seed=721;
  for(let i=0;i<samples.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    samples[i]=seed/2147483648-1;
  }
  function brush(t:number,level:number,hz:number,length:number,loop=false){
    const hiss=audio.createBufferSource(),band=audio.createBiquadFilter(),amp=audio.createGain();
    hiss.buffer=noise;hiss.loop=loop;
    band.type='bandpass';band.Q.value=loop?.48:1.4;band.frequency.value=hz;
    amp.gain.setValueAtTime(level,t);
    if(!loop)amp.gain.exponentialRampToValueAtTime(.00001,t+length);
    hiss.connect(band).connect(amp).connect(mix);
    hiss.start(t);hiss.stop(t+length);
  }
  // 分音分别衰减。琴弦先触弦再出泛音，钢琴高音略有非谐性，星空用左右轻微失谐的慢起音。
  function note(at:number,midi:number,level:number,length:number,pan:number,harmonic=false){
    const t=.025+at*beat,hz=440*2**((midi-69)/12);
    const partials=index===0?(harmonic?[[1,.17],[2,1],[4,.27],[6,.075]]:[[1,1],[2,.44],[3,.21],[5,.11]])
      :index===1?[[1,.86],[1.0017,.3],[2.001,.37],[3.003,.16],[4.009,.096],[6.02,.042]]
      :[[.997,1],[1.003,.8],[2.002,.34],[3.001,.115]];
    const attack=index===2?.36:index===1?.009:.004;
    if(!index)brush(t,level*.42,1850,.105);
    if(index===1)brush(t,level*.26,840,.062);
    for(const [ratio,strength] of partials){
      const osc=audio.createOscillator(),amp=audio.createGain(),position=audio.createStereoPanner();
      const end=t+attack+length/(1+.18*(ratio-1));
      const peak=level*strength;
      position.pan.value=pan+(index===2?(ratio>1?.23:-.23):0);
      osc.frequency.setValueAtTime(hz*ratio*(index===0?1.006:1),t);
      osc.frequency.exponentialRampToValueAtTime(hz*ratio,t+.054);
      amp.gain.setValueAtTime(0,t);
      amp.gain.linearRampToValueAtTime(peak,t+attack);
      amp.gain.exponentialRampToValueAtTime(peak*.23,t+attack+(end-t-attack)*.36);
      amp.gain.exponentialRampToValueAtTime(.00001,end);
      osc.connect(amp).connect(position).connect(mix);
      osc.start(t);osc.stop(end+.01);
    }
  }
  if(index===0){
    const phrases=[
      [50,57,62,64,69,62],[47,54,59,62,66,57],[45,52,57,64,62,59],
      [43,50,59,62,57,54],[50,57,64,69,71,66],[47,54,62,66,64,59],
      [45,52,64,62,57,52],[38,50,57,64,62,50]
    ];
    phrases.forEach((group,b)=>group.forEach((pitch,j)=>{
      const pulse=b%2?[0,.72,1.45,2.86,3.15,4.27]:[0,1.28,1.61,2.54,3.82,4.62];
      note(b*6+pulse[j],pitch,[.19,.105,.137,.091,.13,.08][j],j===0?4.2:2.95,(j%3-1)*.32,j===2||j===4);
    }));
  }else if(index===1){
    brush(0,.022,2400,duration,true);
    const harmony=[[38,45,53,60],[34,41,50,57],[41,48,55,64],[36,43,52,58],
      [31,38,46,53],[33,40,49,55],[34,41,53,57],[38,45,52,60]];
    const melody=[[69,72,65],[64,62,69],[67,76,74],[72,67,64],[65,69,72],[73,67,64],[62,65,69],[64,65,62]];
    harmony.forEach((chord,b)=>{
      [0,1,2,3,2,1].forEach((n,j)=>note(b*6+j*.93,chord[n],j?.072:.129,4.6,-.28+n*.11));
      melody[b].forEach((n,j)=>note(b*6+[.13,2.38,3.92][j],n,.127-j*.014,3.6,.26));
    });
  }else{
    [[40,47,54,59],[36,43,52,59],[43,50,57,62],[38,45,52,61],
     [33,40,55,60],[36,43,50,64],[35,42,57,62],[40,47,54,59]].forEach((chord,b)=>{
      chord.forEach((n,j)=>note(b*6+j*.14,n,j?.045:.074,6.8,(j-1.5)*.32));
      [2,1,3,2,0,3,1].forEach((n,j)=>note(b*6+.2+j*.76,chord[n]+(j%3?12:24),.05,1.86,Math.sin(j*2+b)*.55));
    });
  }
  return audio.startRendering();
}
