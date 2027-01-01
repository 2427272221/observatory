import {calendar} from './local-calendar.mjs';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
export const out=process.env.GARDEN_CAPTURE||'artifacts/batch2';
mkdirSync(out+'/acceptance',{recursive:true});

// 只在本地验收页观测总线，录屏时同时采集真实的立体声输出。
function audioProbe(record){
  const connect=AudioNode.prototype.connect,start=OscillatorNode.prototype.start;
  const probe=window.probe={bells:0,contexts:0};
  OscillatorNode.prototype.start=function(...args){
    if(this.frequency.value===174)probe.bells++;
    return start.apply(this,args);
  };
  let master;
  AudioNode.prototype.connect=function(to,...args){
    if(!(this.context instanceof AudioContext))return connect.call(this,to,...args);
    if(to===this.context.destination){
      probe.contexts++;master=this;
      const meter=this.context.createAnalyser();
      connect.call(this,meter);
      probe.level=()=>{
        const buf=new Float32Array(2048);meter.getFloatTimeDomainData(buf);
        return Math.max(...buf.map(Math.abs));
      };
      if(record){
        const bus=this.context.createMediaStreamDestination();
        connect.call(this,bus);
        // 录屏只收无损 PCM。若浏览器无法录制，明确报错，避免有损音轨二次转码。
        const mimeType='audio/webm;codecs=pcm';
        if(!MediaRecorder.isTypeSupported(mimeType))throw new Error('录屏需要支持 '+mimeType+' 的 Chrome');
        const media=new MediaRecorder(bus.stream,{mimeType});
        const pieces=[];
        media.ondataavailable=e=>pieces.push(e.data);
        let at,audio;
        window.audioStart=()=>{
          at=(performance.timeOrigin+performance.now())/1000;
          media.start();
        };
        window.audioEnd=()=>new Promise((resolve,reject)=>{
          media.onerror=e=>reject(e.error);
          media.onstop=()=>{
            audio=new Blob(pieces);
            resolve({at,codec:media.mimeType,size:audio.size});
          };
          media.stop();
        });
        // 分块回传，避免整段 PCM 在页面、调试协议和 Node 中同时展开为长字符串。
        window.audioChunk=([from,to])=>new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onerror=()=>reject(reader.error);
          reader.onload=()=>resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(audio.slice(from,to));
        });
      }
    }else if(to===master&&this instanceof GainNode)probe.mix=()=>this.gain.value;
    else if(to===master&&this instanceof AnalyserNode)probe.music=()=>{
      const data=new Float32Array(this.fftSize);this.getFloatTimeDomainData(data);
      return Math.max(...data.map(Math.abs));
    };
    return connect.call(this,to,...args);
  };
}
export async function visit(browser,server,phone,mode='verify'){
  const name=phone?'mobile':'desktop',viewport=phone?{width:390,height:844}:{width:1440,height:900};
  const url='http://127.0.0.1:'+server.address().port+'/observatory/';
  const options={viewport,isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,timezoneId:'Asia/Shanghai'};
  // 星语墙需要同一浏览器存储下的第二个标签页。
  const p=mode==='wall'||mode==='record'?await (await browser.newContext(options)).newPage():await browser.newPage(options);
  p.setDefaultTimeout(60000);
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.stack);console.error(e.message)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  p.on('request',r=>{if(!r.url().startsWith(url)||r.method()!=='GET'||r.postData())errors.push('外发请求 '+r.url())});
  const set=await calendar(p,'2026-09-23T20:16:00+08:00');
  if(mode!=='measure')await p.addInitScript(audioProbe,mode==='record');
  const wait=ms=>p.waitForTimeout(ms);
  const hit=q=>phone?p.locator(q).tap():p.locator(q).click();
  const text=q=>p.locator(q).textContent();
  const attr=(q,a)=>p.locator(q).getAttribute(a);
  const shot=id=>p.screenshot({path:out+'/'+name+'-'+id+'.png'});
  const ready=async()=>{
    await p.waitForFunction(()=>document.querySelector('#seed').hidden,null,{timeout:90000});
    assert.equal(await attr('#soundscape','aria-pressed'),'false');
    assert.equal(await text('#signature'),'pub.kk');
    assert.equal(await attr('#stage','data-renderer'),'webgl2');
  };
  const enter=async id=>{
    await hit('#index');await hit('[data-target="'+id+'"]');await p.waitForSelector('main[data-arrived='+id+']');
  };
  const back=async()=>{await hit('#back');await p.waitForSelector('main:not([data-world])')};
  const period=async id=>{
    await hit('#day-toggle');await hit('#day-options [data-period='+id+']');
    await p.waitForSelector('main:not([data-fading])');
  };
  const festival=async id=>{await hit('#festival-toggle');await hit('[data-feast='+id+']')};
  const play=async q=>{
    await hit(q);
    await p.waitForSelector('#turntable[data-playing=true]',{timeout:mode==='record'?180000:60000});
  };
  const post=async(line,on=true)=>{
    const box=await p.locator('#light-lamp').boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    if(phone){
      const cd=await p.context().newCDPSession(p);
      await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await p.waitForSelector('#wish[open]');
      await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cd.detach();
    }else{
      await p.mouse.move(x,y);await p.mouse.down();await p.waitForSelector('#wish[open]');await p.mouse.up();
    }
    assert.equal(await p.locator('#wish-wall').isChecked(),false);
    if(mode==='record')await p.locator('#wish-line').pressSequentially(line,{delay:105});
    else await p.locator('#wish-line').fill(line);
    if(on)await hit('#wish-wall');
    if(mode==='record')await wait(750);
    await hit('#wish-send');await p.waitForSelector('#wish:not([open])',{state:'attached'});
  };
  const descend=async()=>{await hit('#guide');await p.waitForFunction(()=>scrollY>=innerHeight-1)};
  const ascend=async()=>{await hit('.to-map');await p.waitForFunction(()=>scrollY===0)};
  const inspect=async()=>{
    await hit('#inspect-sky');await hit('#scope-toggle');
    await p.waitForFunction(()=>!document.querySelector('#scope-name').textContent.includes('查找'));
  };
  const lodge=async s=>{await hit('#mansions [aria-label="'+s+'宿"]')};
  const pick=async()=>{
    const r=await p.locator('#eyepiece').boundingBox();
    if(phone)await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
    else await p.mouse.click(r.x+r.width/2,r.y+r.height/2);
  };
  return {p,phone,name,viewport,url,errors,set,wait,hit,text,attr,shot,ready,enter,back,period,festival,play,post,descend,ascend,inspect,lodge,pick};
}
