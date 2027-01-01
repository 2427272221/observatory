// 在独立 Astro 项目中验收。只复制代码与站点美术，不读取用户的 Markdown。
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { position } from '../src/lib/stars.ts';

export function fixture() {
  mkdirSync('.cache', { recursive:true });
  const root = mkdtempSync(resolve('.cache/reading-'));
  const dist = join(root, 'dist');
  for (const item of ['src','public','astro.config.mjs','tsconfig.json','package.json']) {
    cpSync(item, join(root, item), {recursive:true, filter: file=>resolve(file)!==resolve('src/content')});
  }
  const node = (script,...args) => execFileSync(process.execPath, [resolve(script),...args], {
    cwd:root, encoding:'utf8', windowsHide:true, env:{...process.env,ASTRO_TELEMETRY_DISABLED:'1'}, stdio:'pipe'
  });
  const create = (...args) => node('scripts/new-content.mjs', ...args);
  const build = () => {
    try { console.log(node('node_modules/astro/bin/astro.mjs','build')); }
    catch (error) { console.error(error.stdout,error.stderr); throw error; }
  };
  const dir = join(root, 'src/content/visual');
  create('视觉', '静态验收');
  const path = join(dir,readdirSync(dir)[0]);
  const draft = readFileSync(path,'utf8');
  assert.match(draft,/visibility: private/);
  assert.throws(()=>create('visual','静态验收'),/同名文件/);
  assert.equal(readFileSync(path,'utf8'),draft);
  assert.throws(()=>create('../other','test'),/用法/);

  // 私密条目独用的图片也不得被复制到构建目录。
  cpSync('public/art/hills.jpg',join(dir,'private-only.jpg'));
  writeFileSync(path,draft.replace('cover: ""','cover: ./private-only.jpg')+
    'DO-NOT-PUBLISH-2A\n\n![私密测试](./private-only.jpg)\n');

  const date = new Date('2026-12-27');
  const point = (tags, d=date) => position({ data:{date:d, tags} });
  assert.deepEqual(point(['甲','乙']),point(['乙','甲']));
  assert.notDeepEqual(point(['甲']),point(['乙']));
  assert.notDeepEqual(point(['甲']),point(['甲'],new Date('2026-12-26')));

  // 这份排版样张从草稿生成。只在隔离副本中给测试样张分配可导航的路由。
  const sample = draft.replace('静态验收','山间月色 · 排版测试')
    .replace(/date: .+/, 'date: 2026-12-27')
    .replace('tags: []','tags: [图集, 测试]')
    .replace('summary: ""','summary: "仅用于验收内容页与图片放大。"')
    .replace('type: article','type: gallery') +
    '这是内容页的排版样张。下图取自观星台的山景，用来检查横幅在桌面与手机上的显示。\n\n' +
    '![观星台的远山与夜空](/observatory/art/hills.jpg)\n\n' +
    '## 图与文字\n\n点开图片，可以单独看山脊的轮廓。合上大图，继续往下读，页尾可回到星图。\n';
  const entry = (name, title, day, visibility='public',cover='') => {
    const group = name.split('/')[0];
    const file = join(root,'src/content',name+'.md');
    mkdirSync(join(root,'src/content',group),{recursive:true});
    writeFileSync(file, sample.replace('visibility: private','visibility: '+visibility)
      .replace('山间月色 · 排版测试',title).replace('constellation: visual','constellation: '+group)
      .replace('cover: ""','cover: "'+cover+'"')
      .replace('date: 2026-12-27','date: 2026-12-'+day));
  };
  entry('visual/sample','山间月色 · 排版测试',27);
  entry('visual/second','第二灯位 · 链接测试',25);
  entry('visual/direct','仅链接可见测试',26,'unlisted');
  entry('text/pin','时间线测试',26);
  for(const id of ['make','research','image','sound','life','far']){
    entry(id+'/pin','星位测试 '+id,18,'public',id==='image'?'/observatory/art/hills.jpg':'');
  }
  // 日期和标签故意相同，检查碰撞分配和第六张照片的翻页。
  for(let i=1;i<=5;i++)entry('image/slot-'+i,'翻页测试 '+i,18,'public','/observatory/art/hills.jpg');
  entry('image/direct','影像仅链接测试',17,'unlisted','/observatory/art/hills.jpg');
  entry('make/draft','造物私密测试',16,'private');
  build();
  const files = readdirSync(dist,{recursive:true});
  const pages = files.filter(n=>n.endsWith('.html'));
  assert.ok(pages.includes('404.html'));
  assert.equal(pages.filter(p=>p!=='404.html').length,17,JSON.stringify(pages));
  const html = pages.map(p=>readFileSync(join(dist,p),'utf8')).join('');
  assert.doesNotMatch(html,/DO-NOT-PUBLISH-2A|静态验收|private-only|造物私密测试/);
  assert.ok(!files.some(n=>n.includes('private-only')), '私密图片进入了构建目录');
  for(const file of ['rss.xml','atom.xml','sw.js']){
    assert.doesNotMatch(readFileSync(join(dist,file),'utf8'),/DO-NOT-PUBLISH-2A|静态验收|private-only|造物私密测试|仅链接|visual\/direct|image\/direct/);
  }
  console.log('隔离构建',root);
  return {root,dist};
}
