import assert from 'node:assert/strict';
export const sides={
  east:['青龙','东','角亢氐房心尾箕',[.913,.552],[.936,.41]],
  south:['朱雀','南','井鬼柳星张翼轸',[.366,.775],[.51,.758]],
  west:['白虎','西','奎娄胃昴毕觜参',[.078,.77],[.067,.403]],
  north:['玄武','北','斗牛女虚危室壁',[.533,.156],[.52,.245]]
};
export async function ready(page,id){
  await page.waitForFunction(id=>{
    const seal=document.querySelector('#summon-'+id);
    return seal.classList.contains('lit')&&Number(getComputedStyle(seal).opacity)>.98;
  },id,{timeout:4500}).catch(async e=>{
    console.error(await page.evaluate(()=>[document.querySelector('main').dataset,document.querySelector('#directions .lit')?.id,document.activeElement.id]));
    throw e;
  });
  // 静态模式没有淡入，落款变亮后还需等画布收到下一帧。
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
}
export function controller(page,phone){
  const {width,height}=page.viewportSize();
  const point=id=>{
    const [u,v]=sides[id][phone?4:3];
    return [Math.round(u*width),Math.round(v*height)];
  };
  async function press(x,y){
    if(phone)return page.touchscreen.tap(x,y);
    await page.mouse.click(x,y);
  }
  return {
    async summon(id){
      console.log(phone?'touch':'pointer',id);
      const [x,y]=point(id);
      if(phone)await press(x,y);
      // 首次从浏览器默认 (0,0) 直接进入东侧，避免测试路径先经过西、北两方。
      else await page.mouse.move(x,y,{steps:id==='east'?1:12});
      await ready(page,id);
    },
    async card(id,byName=false){
      if(byName)await this.click('#summon-'+id);
      else await press(...point(id));
      await page.waitForSelector('#bestiary[open]',{timeout:4000});
      const size=await page.locator('#beast-art img').evaluate(async im=>{
        await im.decode();return [im.naturalWidth,im.naturalHeight,getComputedStyle(im).objectFit];
      });
      assert.ok(size[0]>=800&&size[1]>=1200&&size[2]==='contain');
      assert.ok((await page.locator('#beast-art img').getAttribute('src')).endsWith('/'+id+'-full.webp'));
      const [name,side,stars]=sides[id];
      assert.equal(await page.locator('#beast-name').textContent(),side+'方·'+name);
      assert.equal(await page.locator('#beast-side').textContent(),'七宿');
      assert.equal((await page.locator('#beast-stars').textContent()).replace(/\s/g,''),stars);
    },
    async close(){
      if(phone)await this.click('#beast-close');
      else await page.keyboard.press('Escape');
      await page.waitForSelector('#bestiary',{state:'hidden'});
    },
    async click(selector){
      const box=await page.locator(selector).boundingBox();
      assert.ok(box,selector);
      const x=box.x+box.width/2,y=box.y+box.height/2;
      if(!phone)await page.mouse.move(x,y,{steps:12});
      await press(x,y);
    },
    async water(){
      const x=width*.609,y=height*.853;
      if(!phone)await page.mouse.move(x,y,{steps:11});
      if(phone||await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches))await press(x,y);
      await page.waitForTimeout(160);
    },
    async visit(id){
      await this.click('.label[data-id='+id+']');
      await page.waitForSelector('#stage[data-arrived='+id+']',{timeout:7000});
    },
    async back(){
      await this.click('#back');await page.waitForSelector('#stage:not([data-world])');
    }
  };
}
