// 对成片解码，逐帧核对显示时间戳和亮度变化，同时从日志检查交互顺序。
import {execFileSync,spawn} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const dir=process.env.CAPTURE_DIR||'artifacts/phase1-v2';
const report=[];
const complete=process.argv.includes('--all-worlds');
const tour=complete||process.argv.includes('--worlds');
for(const [name,n] of complete?[['04-tour',4440]]:tour?[['05-worlds',2220]]:[['01-opening',675],['02-visual',870],['03-mobile',675]]){
  const file=dir+'/'+name+'.mp4';
  const record=JSON.parse(readFileSync('.cache/review/'+name+'.json'));
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_entries','stream=codec_name,width,height,nb_frames,avg_frame_rate,duration','-of','json',file]));
  const stream=probe.streams[0];
  assert.equal(probe.streams.length,1);
  assert.equal(stream.codec_name,'h264');
  assert.equal(stream.avg_frame_rate,'60/1');
  assert.equal(Number(stream.nb_frames),n);
  const pts=execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','frame=best_effort_timestamp_time','-of','csv=p=0',file],{encoding:'utf8'}).trim().split(/\r?\n/).filter(x=>x.trim()).map(x=>parseFloat(x));
  assert.equal(n,pts.length);
  assert.ok(record.sync&&pts.every((x,i)=>Math.abs(x-record.times[i])<1e-6));
  const phone=name.startsWith('03'),w=phone?195:360,h=phone?422:225;
  const decoder=spawn('ffmpeg',['-v','error','-xerror','-threads','3','-i',file,'-filter_threads','2','-vf','scale='+w+':'+h+':flags=area,format=gray','-pix_fmt','gray','-f','rawvideo','-'],{windowsHide:true,stdio:['ignore','pipe','inherit']});
  const done=once(decoder,'close');
  // 原始灰度流可能跨块切帧，只保留前后两帧。
  const size=w*h,samples=[];
  let frame=Buffer.alloc(size),previous=Buffer.alloc(size),offset=0,run=0,maxRepeat=0;
  for await(const chunk of decoder.stdout){
    for(let pos=0;pos<chunk.length;){
      const count=chunk.copy(frame,offset,pos,pos+size-offset);
      offset+=count;pos+=count;
      if(offset<size)continue;
      const i=samples.length;
      let sum=0,peak=0,delta=0;
      for(let k=0;k<size;k++){
        const a=frame[k];sum+=a;peak=Math.max(a,peak);
        if(i)delta+=Math.abs(a-previous[k]);
      }
      if(i&&!delta)maxRepeat=Math.max(maxRepeat,++run);else run=0;
      samples.push({t:+(i/60).toFixed(4),mean:+(sum/size).toFixed(2),peak,delta:+(delta/size).toFixed(3)});
      [frame,previous]=[previous,frame];offset=0;
    }
  }
  assert.equal((await done)[0],0);
  assert.equal(offset,0);
  assert.equal(samples.length,n);
  const {marks}=record;
  const first=samples[0],last=samples.at(-1);
  const minPeak=Math.min(...samples.map(s=>s.peak));
  const changes=samples.toSorted((a,b)=>b.delta-a.delta).slice(0,6);
  const summary={name,...stream,minPeak,maxRepeat,first,last,changes};
  console.log(summary);
  assert.ok(maxRepeat<4);
  assert.ok(minPeak>90);
  assert.equal(marks.at(-1).mode,'explore');
  assert.equal(marks.at(-1).world,undefined);
  if(tour){
    const order=complete?['life','make','research','visual','image','sound','text','far']:['make','research','image','sound'];
    assert.deepEqual(marks.filter((m,i)=>m.arrived&&!marks[i-1]?.arrived).map(m=>m.arrived),order);
    summary.returns=marks.filter((m,i)=>!m.world&&marks[i-1]?.world).map(m=>m.t);
    assert.equal(summary.returns.length,order.length);
    assert.equal(marks.at(-1).empty,undefined);
    assert.ok(marks.filter(m=>m.arrived).every(m=>m.verse==='此星未亮'&&m.empty!==undefined));
    summary.arrivals=marks.filter((m,i)=>m.arrived&&!marks[i-1]?.arrived).map(m=>[m.arrived,m.t]);
  }else if(!name.includes('visual')){
    assert.ok(first.mean<last.mean*.6);
    assert.ok(marks.some(m=>m.mode==='opening'&&m.t>=9));
    assert.ok(marks.find(m=>m.t===9.5).seal==='1');
    assert.ok(samples.slice(222,270).some(s=>s.mean>last.mean*1.1));
  }else{
    assert.ok(marks.some(m=>!m.world&&m.hover==='visual'));
    assert.ok(marks.some(m=>m.world==='visual'&&m.ranges==='1'));
    assert.ok(marks.some(m=>m.t>10.5&&!m.world&&m.mode==='explore'));
  }
  report.push(summary);
  writeFileSync('.cache/review/'+name+'-decoded.json',JSON.stringify(samples,null,2));
}
writeFileSync(dir+'/decoded.json',JSON.stringify(report,null,2));
