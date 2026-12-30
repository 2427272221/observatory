// 从已有图鉴原画生成缩略图。卷面之外不请求大图。
import sharp from 'sharp';
import {mkdirSync,readFileSync} from 'node:fs';
const beasts=JSON.parse(readFileSync('src/components/starmap/beasts.json'));
mkdirSync('public/art/atlas',{recursive:true});
for(const {card} of Object.values(beasts)){
 if(!card)continue;
 await sharp('public/art/guardians/'+card).resize({width:480}).webp({quality:86}).toFile('public/art/atlas/'+card.replace('-full',''));
}
