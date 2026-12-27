import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { patterns } from '../src/components/starmap/catalog.ts';

const [, , group, ...words] = process.argv;
const constellation = patterns.find(p => group === p.id || group === p.name);
const title = words.join(' ').trim();
const slug = title.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
if (!constellation || !slug) {
  console.error('用法  npm run new -- <星座> <标题>\n' + patterns.map(p => p.name + ' / ' + p.id).join('　'));
  process.exit(1);
}

const now = new Date();
const date = [now.getFullYear(), now.getMonth()+1, now.getDate()].map(n => String(n).padStart(2,'0')).join('-');
const folder = join('src', 'content', constellation.id);
const path = join(folder, date + '-' + [...slug].slice(0,60).join('') + '.md');
const draft = [
  '---', 'title: ' + JSON.stringify(title), 'constellation: ' + constellation.id, 'type: article',
  'date: ' + date, 'brightness: 3', 'tags: []', 'summary: ""', 'cover: ""',
  'visibility: private', '---', '', ''
].join('\n');

await mkdir(folder, { recursive:true });
try {
  await writeFile(path, draft, { flag:'wx' });
  console.log('已新建私密草稿  ' + path);
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.error('同名文件已存在，已保留原文  ' + path);
  process.exitCode = 1;
}
