// 诊断独立运行，CDP 观测改变开销，不能替代正式验收窗口。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
const dest=process.argv[2];
mkdirSync(dest,{recursive:true});
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const host=()=>cpus().reduce(([a,b],{times})=>[a+times.idle,b+Object.values(times).reduce((x,y)=>x+y,0)],[0,0]);
const report=[];
try{
for(const phone of [false,true]){
  const {p,name,ready,wait,url,enter,play,hit,back,festival,inspect,lodge,descend,errors}=await visit(browser,server,phone,'measure');
  const cd=await p.context().newCDPSession(p);
  let layers=[];
  cd.on('LayerTree.layerTreeDidChange',e=>layers=e.layers||[]);
  await cd.send('LayerTree.enable');await cd.send('Performance.enable');
  const metrics=async()=>Object.fromEntries((await cd.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  async function sample(scene){
    await wait(2600);
    await cd.send('LayerTree.disable');await cd.send('LayerTree.enable');await wait(400);
    const doc=await cd.send('DOM.getDocument',{depth:-1});
    const ids=new Map();
    function collect(n){
      const a=n.attributes||[];
      const get=k=>a.includes(k)?a[a.indexOf(k)+1]:'';
      ids.set(n.backendNodeId,get('id')?'#'+get('id'):n.nodeName+'.'+get('class'));
      n.children?.forEach(collect);
    }
    collect(doc.root);
    if(!layers.length)throw Error('没有取得合成层树');
    const tree=layers.filter(l=>l.drawsContent).map(l=>({node:ids.get(l.backendNodeId)||'root',w:l.width,h:l.height,paint:l.paintCount,layerId:l.layerId}));
    for(const l of tree)l.reasons=(await cd.send('LayerTree.compositingReasons',{layerId:l.layerId}).catch(()=>({}))).compositingReasonIds;
    const animations=await p.evaluate(()=>Object.fromEntries(document.getAnimations().filter(a=>a.playState==='running').map(a=>[a.animationName,[a.effect.target.id||a.effect.target.getAttribute('class'),Object.keys(a.effect.getKeyframes()[0]||{}).slice(4)]])));
    const styles=await p.evaluate(()=>{
      const writes={};
      const observer=new MutationObserver(records=>{
        for(const {target:t,attributeName:k} of records){
          const id=(t.id?'#'+t.id:t.tagName+'.'+t.getAttribute('class'))+':'+k;
          writes[id]=(writes[id]||0)+1;
        }
      });
      observer.observe(document.body,{attributes:true,subtree:true});
      return new Promise(resolve=>{
        let start;
        requestAnimationFrame(function tick(t){
          start??=t;
          if(t-start<1200)return requestAnimationFrame(tick);
          observer.disconnect();
          resolve({writes,translucent:[...document.querySelectorAll('body *')].flatMap(e=>{
            const s=getComputedStyle(e),r=e.getBoundingClientRect();
            if(r.width*r.height<innerWidth*innerHeight*.28||r.top>=innerHeight||r.bottom<=0||s.visibility==='hidden'||s.opacity==='0')return [];
            if(s.opacity==='1'&&s.filter==='none'&&s.mixBlendMode==='normal'&&!['IMG','CANVAS'].includes(e.tagName)&&s.backgroundImage==='none')return [];
            return [[e.id||e.className||e.tagName,s.opacity,s.filter,s.mixBlendMode,Math.round(r.width),Math.round(r.height)]];
          })});
        });
      });
    });
    const a=await metrics(),[i0,t0]=host();
    const fps=await p.evaluate(()=>new Promise(resolve=>{
      let first,n=0;
      requestAnimationFrame(function tick(t){
        first??=t;
        if(t-first<3000){n++;requestAnimationFrame(tick)}else resolve(1000*n/(t-first));
      });
    }));
    const [i,t]=host(),b=await metrics();
    const result={name,scene,fps:+fps.toFixed(2),busy:+(100*(1-(i-i0)/(t-t0))).toFixed(1),layers:tree.length,MP:+(tree.reduce((s,l)=>s+l.w*l.h,0)/1e6).toFixed(2),
      ...Object.fromEntries(['TaskDuration','ScriptDuration','RecalcStyleDuration','LayoutDuration','RecalcStyleCount','LayoutCount'].map(k=>[k,+((b[k]-a[k])*(k.endsWith('Duration')?1000/(fps*3):1)).toFixed(3)]))};
    console.log(JSON.stringify(result),JSON.stringify(styles.writes));
    report.push({...result,...styles,tree,animations});
    writeFileSync(dest+'/profile.json',JSON.stringify(report,null,2));
    await p.screenshot({path:dest+'/'+name+'-'+scene+'.png'});
  }
  await p.goto(url+'#stage');await ready();await sample('map');
  await enter('sound');await play('#play-disc');await sample('track');
  await hit('#soundscape');await back();await festival('中秋');await sample('festival');
  await festival('off');await inspect();await lodge('角');await sample('scope');
  await hit('#close-sky');await festival('跨年');await descend();await sample('river');
  if(errors.length)throw Error(errors.join(','));
  await p.close();
}
}finally{await browser.close();server.close()}
