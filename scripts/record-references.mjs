import sharp from 'sharp';
import assert from 'node:assert/strict';

export function referencesFor({referenceSession,frames,scenes,wait}){
  const thumb=data=>sharp(data).resize(160,160,{fit:'fill'}).removeAlpha().raw().toBuffer();
  const references=[];
  async function still(delay=660,after=570){
    await wait(delay);
    const scene=scenes.at(-1);
    // 取独立的合成面参照，避免每章在主录制期间等待字体、压缩整幅 PNG。
    const {data}=await referenceSession.send('Page.captureScreenshot',{format:'jpeg',quality:95,fromSurface:true});
    const reference=Buffer.from(data,'base64');
    references.push({scene,reference,end:frames.length});
    await wait(after);
  }
  // 先收完合成帧和音轨，再解码比对。避免在滚动和报幕期间与页面争抢 CPU。
  async function matchFrame({scene,reference,end}){
    const target=await thumb(reference);
    let best=Infinity,match=-1;
    for(let i=Math.min(frames.length-1,end+3);i>=Math.max(end-14,0);i--){
      const at=frames[i].time-frames[0].time;
      if(at<scene.seconds)break;
      if(at>=(scenes[scenes.indexOf(scene)+1]?.seconds??Infinity))continue;
      const image=await thumb(frames[i].data);
      const difference=image.reduce((s,p,j)=>s+Math.abs(p-target[j]),0)/target.length;
      if(difference<best){match=i;best=difference}
      if(best<.8)break;
    }
    scene.error=+best.toFixed(3);
    assert.ok(best<5&&match>=0,'合成帧与视口偏差 '+JSON.stringify(scene));
    scene.frame=match;
  }
  return {still,match:async()=>{for(const ref of references)await matchFrame(ref)}};
}
