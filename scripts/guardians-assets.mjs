// 只生成图鉴原画。三张本地画保留全幅，玄武沿用去题字的边界。
import sharp from 'sharp';
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const dir='public/art/guardians';
const config=JSON.parse(await readFile('src/components/starmap/beasts.json','utf8'));
const originals=process.argv[2]||process.env.GUARDIAN_ART;
if(!originals)throw Error('请指定原画目录，可选第二个参数为玄武原图');
const names=(await readdir(originals)).filter(f=>/\.jpg$/i.test(f)).sort();
const art={};
await mkdir(dir,{recursive:true});
for(const [id,{name,number,sha256,card,cardBox,url}] of Object.entries(config)){
  if(!card)continue;
  const path=number?join(originals,names[number-1]):process.argv[3];
  const input=path?await readFile(path):await (async()=>{
    const response=await fetch(url);
    if(!response.ok)throw Error(url+' '+response.status);
    return Buffer.from(await response.arrayBuffer());
  })();
  if(createHash('sha256').update(input).digest('hex')!==sha256)throw Error(id+' 源文件校验失败');
  const picture=sharp(input);
  if(cardBox){
    const {width:w,height:h}=await picture.metadata(),[x,y,a,b]=cardBox;
    picture.extract({left:Math.floor(w*x),top:Math.floor(h*y),width:Math.floor(w*a),height:Math.floor(h*b)});
  }
  const {width,height}=await picture.webp({quality:91,effort:5}).toFile(join(dir,card));
  art[id]={name,number,source:url??'No.'+number,sha256,card,width,height};
  console.log(name,card,width,height);
}
await writeFile(join(dir,'manifest.json'),JSON.stringify(art,null,2)+'\n');
