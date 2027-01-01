// 只在回环地址提供静态构建，按实际请求选择 gzip，避免在预览时暴露源文件。
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {extname,join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const types={'.flac':'audio/flac','.mp3':'audio/mpeg','.bin':'application/octet-stream','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
Object.assign(types,{'.json':'application/json','.webmanifest':'application/manifest+json','.xml':'application/xml; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.avif':'image/avif','.gif':'image/gif'});
function payload(path,dist){
  const file=join(dist,path);
  const data=readFileSync(file);
  const zipped=/\.(html|css|js|svg)$/.test(path)?gzipSync(data):null;
  return {data,zipped,mtime:Date.now()};
}
export function preview(port=4321,dist=root){
  const server=createServer((req,res)=>{
    const missing=()=>{
      try{
        const page=readFileSync(join(dist,'404.html'));
        res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'}).end(req.method==='HEAD'?undefined:page);
      }catch{res.writeHead(404).end()}
    };
    const url=(req.url||'/').split('?')[0];
    let path;
    try{path=decodeURIComponent(url.slice(1))}catch{res.writeHead(400).end();return}
    // Pages 将 dist 根挂在仓库名下。兼容旧录制入口，资源与内容页按真实前缀解析。
    if(path.startsWith('observatory/'))path=path.slice('observatory/'.length);
    if(!path||path.endsWith('/'))path+='index.html';
    const type=types[extname(path)];
    if(!type||!/^([\p{L}\p{N}_-]+\/)*[\p{L}\p{N}_.-]+$/u.test(path)||path.split('/').includes('..')){
      missing();return;
    }
    try{
      const {data,zipped}=payload(path,dist);
      const zip=zipped&&/\bgzip\b/.test(req.headers['accept-encoding']||'');
      const bytes=zip?zipped:data;
      res.writeHead(200,{'Content-Type':type,'Vary':'Accept-Encoding','Cache-Control':'no-cache',
        'Content-Length':bytes.length,...(zip?{'Content-Encoding':'gzip'}:{})});
      res.end(req.method==='HEAD'?undefined:bytes);
    }catch{missing()}
  });
  return server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
}
if(process.argv[1]===fileURLToPath(import.meta.url))preview(Number(process.argv[2])||4321);
