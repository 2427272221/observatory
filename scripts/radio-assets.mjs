// 把项目已有的离线合成结果缓存成音频。只复用 music.ts，不改动音符、节拍或曲长。
import {chromium} from 'playwright';
import {readFileSync,mkdirSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
import {tracks} from '../src/components/starmap/music.ts';
const code=stripTypeScriptTypes(readFileSync('src/components/starmap/music.ts','utf8'));
const browser=await chromium.launch({channel:'chrome'});
mkdirSync('public/radio',{recursive:true});
try{
  const page=await browser.newPage();
  await page.addScriptTag({content:code.replaceAll('export ','')});
  for(const [i,{title,seconds}] of tracks.entries()){
    const meta=await page.evaluate(async index=>{
      const buffer=await synthesize(index);
      const data=window.mix=new Float32Array(buffer.length*2);
      for(let k=0;k<2;k++){
        const samples=buffer.getChannelData(k);
        for(let j=0;j<buffer.length;j++)data[2*j+k]=samples[j];
      }
      return {rate:buffer.sampleRate,bytes:data.byteLength,seconds:buffer.duration};
    },i);
    assert.equal(meta.seconds,seconds);
    const parts=[];
    for(let j=0;j<meta.bytes;j+=1048576){
      const blob=await page.evaluate(j=>new Promise(done=>{
        const reader=new FileReader();
        reader.onload=()=>done(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob([mix.buffer.slice(j,j+1048576)]));
      }),j);
      parts.push(Buffer.from(blob,'base64'));
    }
    const file='public/radio/track-'+i+'.flac';
    const options={windowsHide:true,input:Buffer.concat(parts)};
    execFileSync('ffmpeg',['-nostdin','-v','error','-y','-f','f32le','-ar',String(meta.rate),'-ac','2','-i','pipe:0','-c:a','flac','-sample_fmt','s16','-compression_level','8','-metadata','artist=pub.kk','-metadata','title='+title,file],options);
    const pcm=execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-i',file,'-f','f32le','pipe:1'],{maxBuffer:32*1024*1024,windowsHide:true});
    assert.equal(pcm.length,meta.bytes);
    let error=0;
    for(let k=0;k<pcm.length;k+=4)error=Math.max(error,Math.abs(pcm.readFloatLE(k)-options.input.readFloatLE(k)));
    assert.ok(error<=1/32768);
    console.log(title,seconds,statSync(file).size,'最大采样误差',error);
  }
}finally{await browser.close()}
