// 仅供 --sync --acceptance。逐帧录制慢于实时，音频与定时器也按成片时钟推进。
// 页面点击仍创建原有 Soundscape 的完整节点图，直接从 Web Audio 输出单声道 PCM。
export function captureSound({duration,rate}){
  const interval=window.setInterval.bind(window);
  const timers=[];
  let context,rendered,now=0,start=0;
  window.AudioContext=class extends OfflineAudioContext{
    constructor(){
      start=Math.round(now*rate);
      super(1,Math.round(duration*rate)-start,rate);
      context=this;
    }
    // 等到首个按下事件完成再开始离线渲染，后续由帧时钟显式推进。
    async resume(){}
  };
  window.setInterval=(fn,delay,...args)=>{
    if(!context||delay>duration*1000)return interval(fn,delay,...args);
    timers.push({fn:()=>fn(...args),period:delay/1000,next:now+delay/1000});
    return -timers.length;
  };
  window.audioFrame=async t=>{
    now=t;
    if(!context)return;
    const pause=context.suspend(t-start/rate);
    if(!rendered)rendered=context.startRendering();
    else await OfflineAudioContext.prototype.resume.call(context);
    await pause;
    for(const timer of timers)if(t+1e-6>=timer.next){
      timer.fn();timer.next+=timer.period;
    }
  };
  window.finishAudio=async()=>{
    if(!rendered)throw Error('声景未启动');
    await OfflineAudioContext.prototype.resume.call(context);
    const buffer=await rendered;
    const pcm=new Float32Array(start+buffer.length);
    pcm.set(buffer.getChannelData(0),start);
    const reader=new FileReader();
    const result=new Promise((resolve,reject)=>{
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.onerror=()=>reject(reader.error);
    });
    reader.readAsDataURL(new Blob([pcm]));
    return result;
  };
}

// 读取实际提交给星尘着色器的引力输入，避免只录到指针标记。
export function watchGravity(){
  const gl=WebGL2RenderingContext.prototype;
  const locate=gl.getUniformLocation,set=gl.uniform4f;
  let gravity;
  gl.getUniformLocation=function(program,name){
    const location=locate.call(this,program,name);
    if(name==='gravity'&&this.canvas.id==='sky')gravity=location;
    return location;
  };
  gl.uniform4f=function(location,...values){
    if(gravity&&gravity===location)window.gravity=values;
    set.call(this,location,...values);
  };
}

// 手机用真实触控事件。先横向往返划动，再按当帧标签与返回按钮的位置点击。
export function phoneControls(session,center,lead,leg,duration){
  const events=[
    [.72,'#soundscape'],[.9,null],
    [1.3,[194,420]],[2.95,null],
    [lead+1.85,'[data-id=life]'],[lead+2,null],
    [lead+6.61,'#back'],[lead+6.76,null],
    [lead+leg+1.85,'[data-id=far]'],[lead+leg+2,null],
    [lead+leg+6.61,'#back'],[lead+leg+6.76,null],
    [duration-1.12,'#soundscape'],[duration-.94,null]
  ];
  const send=(type,point)=>session.send('Input.dispatchTouchEvent',{
    type,touchPoints:point?[{x:point[0],y:point[1]}]:[]
  });
  return async t=>{
    if(events.length&&t>=events[0][0]){
      const [,q]=events.shift();
      if(!q)await send('touchEnd');
      else await send('touchStart',typeof q==='string'?await center(q):q);
    }else if(t>1.3&&t<=2.7){
      await send('touchMove',[194+39*(1-Math.cos(2*Math.PI*(t-1.3)/1.4)),420]);
    }
  };
}
