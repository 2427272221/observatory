// 用同源的第二个标签页模拟旧版星灯、撤回和存储故障。只写临时浏览器上下文。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {preview} from './serve.mjs';
import {out,visit} from './garden-visit.mjs';

const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const reports=[];
const key='observatory:lamps:v1:life';
async function check(phone){
  const {p,name,url,errors,hit,ready,post,text}=await visit(browser,server,phone,'wall');
  const record={name,errors,checks:[]};reports.push(record);
  const pass=line=>{record.checks.push(line);console.log('PASS',name,line)};
  const windowText='窗边私藏';
  const line='一盏 <灯> & 云';
  const waitCount=n=>p.waitForFunction(n=>document.querySelectorAll('.paper-lamp').length===n,n);
  async function card(){
    await hit('#share-world');await p.waitForSelector('#save-png[href]');
    assert.equal(await p.locator('#share-url').inputValue(),url+'?world=life');
    const image=await p.locator('#postcard').evaluate(el=>el.toDataURL());
    await hit('#share-close');await p.locator('#save-png[href]').waitFor({state:'detached'});
    return image;
  }
  try{
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.goto(url+'?world=life');await ready();
    const plain=await card();
    await post(windowText,false);await post(line,true);
    await waitCount(1);
    assert.ok(plain===await card(),'点灯前后分享卡应逐字节一致');
    const storage=await p.evaluate(line=>Object.keys(localStorage).filter(k=>localStorage.getItem(k).includes(line)),windowText);
    assert.deepEqual(storage,[key]);
    assert.ok(!(await text('#wish-rack')).includes(windowText));
    pass('点灯前后分享图与链接一致，私藏只存于所属星灯列表');
    const writer=await p.context().newPage();
    await writer.goto(url+'now/');
    const change=rows=>writer.evaluate(({key,rows})=>localStorage.setItem(key,JSON.stringify(rows)),{key,rows});
    const date=Date.now();
    const legacy=[{date,line:windowText},{date,line:'旧灯',wall:'true'},{date,line:'旧灯',wall:1}];
    const lamps=Array.from({length:6},(_,i)=>({date:date-i,line:i?'第'+(i+1)+'盏':line,wall:true}));
    await change([...legacy,...lamps]);await waitCount(5);
    await p.locator('#wish-rack').evaluate(el=>el.scrollIntoView({block:'center'}));
    await hit('#older-wish');await waitCount(1);
    await hit('.paper-lamp');assert.equal(await text('#wall-letter p'),'第6盏');
    await hit('#wall-letter button');await hit('#newer-wish');await waitCount(5);
    await hit('.paper-lamp >> nth=0');
    assert.equal(await text('#wall-letter p'),line);
    assert.equal(await p.locator('#wall-letter p *').count(),0);
    pass('只接纳布尔真值，旧灯私藏，翻页重读按纯文本显示');
    await change(legacy);await waitCount(0);
    await p.waitForFunction(()=>!document.querySelector('#wall-letter').open&&!document.querySelector('#wall-letter p').textContent);
    await writer.close();
    pass('另一个标签页取下星灯时同步关闭读信窗并清空正文');
    await p.locator('.wish-star').first().scrollIntoViewIfNeeded();
    await hit('.wish-star:first-child');
    await p.evaluate(()=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k.startsWith('observatory:lamps:'))throw new DOMException('full','QuotaExceededError');
        return write.call(this,k,v);
      };
    });
    await hit('.wall-toggle input >> nth=0');
    assert.equal(await p.locator('.wall-toggle input').first().isChecked(),false);
    assert.ok((await text('#wish-error')).includes('未能保存'));
    assert.equal(await p.locator('.paper-lamp').count(),0);
    assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),legacy);
    assert.deepEqual(errors,[]);
    pass('存储空间不足时勾选回滚，无新增上墙内容和非预期请求');
  }finally{
    writeFileSync(out+'/acceptance/wall.json',JSON.stringify(reports,null,2));
    await p.context().close();
  }
}
try{await check(false);await check(true)}finally{await browser.close();server.close()}
