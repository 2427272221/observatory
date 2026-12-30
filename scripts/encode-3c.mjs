import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname,join,resolve} from 'node:path';
import assert from 'node:assert/strict';

// 按 Chrome 的合成时间戳编码。弹窗静止时不一定有新帧，必须保留静止帧的实际时长。
export function encode(out,name,frames,end,scenes=[]){
  assert.ok(frames.length>100);
  const temp=mkdtempSync(resolve('.cache','3c-'+name+'-'));
  const mp4=join(out,name+'.mp4'),list=join(temp,'frames.txt');
  const items=[];
  let previous=0;
  for(const [i,{data}] of frames.entries()){
    const file=i+'.jpg';
    writeFileSync(join(temp,file),data);
    const next=frames[i+1]?.time??end;
    const stop=Math.max(previous+1,Math.round((next-frames[0].time)*1000));
    items.push("file '"+file+"'","option framerate 1000","duration "+((stop-previous)/1000).toFixed(3));
    previous=stop;
  }
  items.push("file '"+(frames.length-1)+".jpg'","option framerate 1000");
  writeFileSync(list,items.join('\n')+'\n');
  const length=Math.round((end-frames[0].time)*60);
  // 离开本地验收页也能在支持章节的播放器里按标题跳转。
  const chapters=[];
  if(scenes.length){
    const meta=join(temp,'chapters.txt');
    const entries=scenes.map(({title,seconds},i)=>{
      const start=Math.round(seconds*1000);
      const stop=Math.round((scenes[i+1]?.seconds??length/60)*1000);
      assert.ok(start>=0&&stop>start);
      const label=title.replace(/[\\=;#\n]/g,'\\$&');
      return `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${start}\nEND=${stop}\ntitle=${label}`;
    });
    writeFileSync(meta,[';FFMETADATA1',...entries].join('\n')+'\n');
    chapters.push('-f','ffmetadata','-i',meta,'-map','0:v:0','-map_chapters','1');
  }
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',list,
    ...chapters,
    '-vf','fps=60,format=yuv420p,tpad=stop_mode=clone:stop_duration=1','-frames:v',String(length),
    '-c:v','libx264','-preset','veryfast','-threads','4','-crf','15','-movflags','+faststart',mp4],{windowsHide:true});
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v','-show_entries','format=duration:stream=width,height,codec_name,avg_frame_rate,nb_frames:chapter=start_time,end_time:chapter_tags=title','-of','json',mp4],{windowsHide:true,encoding:'utf8'}));
  assert.deepEqual(info.chapters.map(c=>c.tags.title),scenes.map(s=>s.title));
  for(const [i,c] of info.chapters.entries())assert.ok(Math.abs(+c.start_time-scenes[i].seconds)<.02);
  assert.equal(info.streams.length,1);
  assert.equal(info.streams[0].avg_frame_rate,'60/1');
  assert.equal(Number(info.streams[0].nb_frames),length);
  assert.ok(Math.abs(+info.format.duration-(end-frames[0].time))<.1);
  assert.equal(dirname(temp),resolve('.cache'));
  rmSync(temp,{recursive:true,force:true});
  return info;
}
