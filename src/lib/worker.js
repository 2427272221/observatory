// 每个发布版本独占星图缓存，工作区与同源的其他 Pages 站点隔离。
const scope=self.registration.scope;
const prefix='observatory:'+scope+':';
const key=prefix+release.version;
const absolute=path=>new URL(path,scope).href;
const core=new Set(release.shell.map(absolute));
const visited=prefix+'visited';
const page=url=>new URL(url).origin+new URL(url).pathname;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(key);
    await cache.addAll([...core].map(url=>new Request(url,{cache:'reload'})));
    // 首次从阅读页进入也要离线可用，注册前已经完成的请求无法由 fetch 监听。
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const routes=new Set(tabs.filter(c=>c.url.startsWith(scope)).map(c=>page(c.url)));
    // 更新时一并更新已访正文，避免旧 HTML 指向已被新版本替换的 JS/CSS。
    if(self.registration.active){
      const cache=await caches.open(visited);
      for(const req of await cache.keys())if(req.url.endsWith('/'))routes.add(req.url);
    }
    await Promise.all([...routes].map(remember));
  })());
});
async function remember(url){
  const href=page(url);
  if(!href.startsWith(scope)||href===scope||!href.endsWith('/'))return;
  const cache=await caches.open(visited);
  try{
    const res=await fetch(href);
    if(res.status===404||res.status===410)await cache.delete(href);
    if(res.ok&&!res.redirected){
      const html=await res.clone().text();
      if(!html.includes('name="robots" content="noindex')){
        await cache.put(href,res);
        const imgs=[...html.matchAll(/<img\s[^>]*?src="([^"]+)"/g)].map(m=>new URL(m[1],href).href);
        await Promise.all(imgs.filter(src=>src.startsWith(scope)&&!core.has(src)).map(src=>cache.add(src).catch(()=>{})));
      }else await cache.delete(href);
    }
  }catch{/* 缓存被禁用或网络中断时保留已访版本。 */}
}
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==key&&n!==visited).map(n=>caches.delete(n)));
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  if(event.data==='activate')event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(scope)||req.headers.has('range'))return;
  const href=page(req.url);
  if(core.has(href)||href===scope+'index.html'){
    event.respondWith((async()=>{
      const cache=await caches.open(key);
      return await cache.match(href===scope+'index.html'?scope:href)||fetch(req);
    })());
    return;
  }
  if(req.mode!=='navigate'&&!['image','audio','font','style','script'].includes(req.destination)
    &&!(/\.(?:flac|mp3|webp)$/.test(href)))return;
  event.respondWith((async()=>{
    const cache=await caches.open(visited);
    try{
      const res=await fetch(req);
      if(res.ok&&!res.redirected){
        const copy=res.clone();
        if(req.mode!=='navigate'||!(await res.clone().text()).includes('name="robots" content="noindex')){
          await cache.put(href,copy).catch(()=>{});
        }else await cache.delete(href);
      }else if(res.status===404||res.status===410)await cache.delete(href);
      else if(res.status>=500)return await cache.match(href)||res;
      return res;
    }catch{
      const old=await cache.match(href);
      if(old)return old;
      if(req.mode!=='navigate')return Response.error();
      return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>离线 · 观星台</title><body style="background:#071020;color:#ffe1a3;text-align:center;padding:20vh 1rem"><main><img width="96" alt="" src="${scope}icons/ring-96.png"><h1>此页尚未收藏</h1><p>正在离线观星，联网访问后即可留存。</p><a style="color:inherit" href="${scope}#stage">回到星图 · pub.kk</a></main></body></html>`,{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
    }
  })());
});
