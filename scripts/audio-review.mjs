import {appendFileSync,statSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const run=(tool,args)=>execFileSync(tool,args,{windowsHide:true,maxBuffer:96*1024*1024});
const ffmpeg=(...args)=>run('ffmpeg',['-v','error','-xerror','-nostdin',...args]);
export async function savePCM(p,file){
  const {at,codec,size}=await p.evaluate(()=>window.audioEnd());
  assert.ok(size>0);
  const chunk=1024*1024;
  writeFileSync(file,Buffer.alloc(0));
  for(let offset=0;offset<size;offset+=chunk){
    const data=await p.evaluate(range=>window.audioChunk(range),[offset,offset+chunk]);
    appendFileSync(file,Buffer.from(data,'base64'));
  }
  assert.equal(statSync(file).size,size);
  // 校验实际流，不能只看浏览器声明的 MIME 类型。
  const {streams}=JSON.parse(run('ffprobe',['-v','error','-select_streams','a',
    '-show_entries','stream=codec_name,sample_rate,channels','-of','json',file]));
  assert.equal(streams.length,1);
  assert.match(streams[0].codec_name,/^pcm_/);
  assert.equal(streams[0].channels,2);
  return {at,codec,size,...streams[0]};
}
export function mux(info,out,count){
  const raw=out+'/capture';
  const {name,delayMs,scenes,windows}=info;
  const file=out+'/'+name+'.mp4',base=raw+'/'+name;
  const duration=info.duration;
  assert.ok(delayMs>0&&delayMs<duration*1000);
  ffmpeg('-y','-i',base+'.mp4','-i',base+'.webm','-map','0:v','-map','1:a','-map_chapters','0',
    '-af','aresample=48000:async=1:first_pts=0,adelay='+delayMs+':all=1,apad','-t',duration.toFixed(4),
    '-c:v','copy','-c:a','aac','-b:a','192k','-metadata','artist=pub.kk','-movflags','+faststart',file);
  const meta=JSON.parse(run('ffprobe',['-v','error','-show_entries',
    'format=duration:format_tags=artist:stream=width,height,codec_name,codec_type,channels,sample_rate,start_time,duration,avg_frame_rate,nb_frames:chapter=start_time,end_time:chapter_tags=title','-of','json',file]));
  info.media=meta;
  assert.equal(meta.format.tags.artist,'pub.kk');
  assert.equal(scenes.length,count);
  const v=meta.streams.find(s=>s.codec_type==='video'),a=meta.streams.find(s=>s.codec_type==='audio');
  assert.ok(v.codec_name==='h264'&&a.codec_name==='aac'&&a.channels===2&&+a.sample_rate===48000);
  assert.ok(Math.abs(+a.start_time-Number(v.start_time))<.025);
  assert.ok(Math.abs(+v.duration-duration)<.06&&Math.abs(+a.duration-duration)<.06);
  assert.deepEqual(meta.chapters.map(ch=>ch.tags.title),scenes.map(s=>s.title));
  // 对最终文件解码，检查首帧静音、每曲的左右声道以及末尾静音。
  const data=ffmpeg('-i',file,'-map','0:a:0','-f','f32le','-ar','48000','-ac','2','pipe:1');
  function meter(from,to){
    const first=Math.floor(48000*from),last=Math.min(data.length/8,Math.floor(48000*to));
    assert.ok(last>first);
    let peak=0,left=0,right=0;
    for(let i=first;i<last;i++){
      const l=data.readFloatLE(8*i),r=data.readFloatLE(8*i+4);
      peak=Math.max(peak,Math.abs(l),Math.abs(r));left+=l*l;right+=r*r;
    }
    return {from,to,peak,rms:[left,right].map(sum=>Math.sqrt(sum/(last-first)))};
  }
  info.levels={before:meter(0,delayMs/1000-.1),after:meter(duration-.5,duration-.1),
    tracks:windows.map(({title,start,end})=>({title,...meter(start+.12,end-.12)}))};
  console.log(name,'成片音量',JSON.stringify(info.levels));
  assert.ok(info.levels.before.peak<.0001&&info.levels.after.peak<.001);
  assert.equal(info.levels.tracks.length,3);
  for(const {rms,peak} of info.levels.tracks)assert.ok(rms.every(x=>x>.001)&&peak<1);
}
