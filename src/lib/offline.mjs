import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

// 在所有指纹文件落盘后生成。只预存星图所需静态文件。全文、配图、报幕与四象大图按访问保存。
export function offlineBuild({dir}){
  const root=fileURLToPath(dir);
  const files=readdirSync(root,{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile())
    .map(entry=>relative(root,join(entry.parentPath,entry.name)).replaceAll('\\','/')).sort();
  const shell=files.filter(n=>/^(index\.html|manifest\.webmanifest|favicon\..+|seal\.svg|(icons|fonts|sky)\/.+\.[^/]+|art\/(?!guardians\/).+\.webp|_astro\/.+\.(js|css))$/.test(n));
  const worker=readFileSync(new URL('./worker.js',import.meta.url),'utf8');
  const hash=createHash('sha256').update(worker);
  for(const name of files)if(name!=='sw.js')hash.update(name).update(readFileSync(join(root,name)));
  const config={version:hash.digest('hex').slice(0,20),shell:shell.map(n=>n==='index.html'?'./':n)};
  writeFileSync(join(root,'sw.js'),'const release='+JSON.stringify(config)+';\n'+worker);
}
