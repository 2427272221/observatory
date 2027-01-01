import {getCollection} from 'astro:content';
import {published,hrefFor} from './stars';
import {plainText} from './text';

const escape=(text:string)=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
export async function feed(site:URL,atom:boolean){
  const home=new URL(import.meta.env.BASE_URL.replace(/\/?$/,'/'),site).href;
  const self=home+(atom?'atom':'rss')+'.xml';
  const entries=[
    ...published(await getCollection('stars')).map(entry=>({entry,date:entry.data.date})),
    ...(await getCollection('pages',p=>p.id==='now'&&p.data.visibility==='public')).map(entry=>({entry,date:entry.data.updated}))
  ].sort((a,b)=>Number(b.date??0)-Number(a.date??0));
  const updated=entries[0]?.date??new Date(0);
  const name='观星台 · pub.kk';
  const items=entries.map(({entry,date})=>{
    const link=escape(new URL(hrefFor(entry),site).href);
    const title=escape([entry.data.title,entry.data.notice].filter(Boolean).join(' · '));
    const content=escape([entry.data.notice,plainText(entry.body)||entry.data.summary].filter(Boolean).join('　'));
    const stamp=date??updated;
    // Now 的 Atom id 保持稳定，RSS 按修订日期发新条目。
    const guid=entry.id==='now'?link+'#'+stamp.toISOString().slice(0,10):link;
    return atom?`<entry><title>${title}</title><link href="${link}"/><id>${link}</id><updated>${stamp.toISOString()}</updated><content type="text">${content}</content></entry>`:
      `<item><title>${title}</title><link>${link}</link><guid isPermaLink="false">${guid}</guid><pubDate>${stamp.toUTCString()}</pubDate><description>${content}</description></item>`;
  }).join('\n');
  const xml=atom?`<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="zh-CN">
<title>${name}</title><id>${home}</id><updated>${updated.toISOString()}</updated><author><name>pub.kk</name></author>
<link href="${home}"/><link rel="self" href="${self}"/>${items}</feed>`:
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${name}</title><link>${home}</link><description>pub.kk 的八境与 Now</description><language>zh-cn</language>
<atom:link href="${self}" rel="self" type="application/rss+xml"/><lastBuildDate>${updated.toUTCString()}</lastBuildDate>
${items}</channel></rss>`;
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n'+xml,{headers:{'Content-Type':'application/'+(atom?'atom':'rss')+'+xml; charset=utf-8'}});
}
