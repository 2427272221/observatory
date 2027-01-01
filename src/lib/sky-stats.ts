import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

// 仅构建时解包。星等取未作 1/24 等量化的 names.bin，折线交点在各宿内按星表下标去重。
export function skyStats(){
  const read=(name:string)=>gunzipSync(readFileSync('public/sky/'+name+'.bin'));
  const data=read('hyg4'),count=data.readUInt16LE(4);
  const stars:[string,number][]=JSON.parse(read('names').toString());
  const paths:Record<string,number[][]>=JSON.parse(data.toString('utf8',6+6*count));
  if(data.toString('ascii',0,4)!=='HYG4'||stars.length!==count||Object.keys(paths).length!==28)throw Error('星表版本不匹配');
  const mags=stars.map(row=>row[1]);
  const start=Math.floor(Math.min(...mags)),end=Math.floor(Math.max(...mags))+1;
  const bins=Array.from({length:end-start},(_,i)=>({from:start+i,count:0}));
  for(const mag of mags)bins[Math.floor(mag)-start].count++;
  const groups=Object.entries(paths).map(([name,lines])=>{
    const ids=new Set(lines.flat());
    if([...ids].some(i=>!stars[i]))throw Error('星表下标缺失');
    return {name,count:ids.size};
  });
  return {bins,groups,count};
}
