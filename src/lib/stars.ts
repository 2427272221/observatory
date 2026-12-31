import type { CollectionEntry } from 'astro:content';
import { patterns, type Id } from '../components/starmap/catalog.ts';

export type Star = CollectionEntry<'stars'>;
export type Page = CollectionEntry<'pages'>;
export const types = {
  article: '文章', gallery: '图集', project: '项目', fragment: '片段', playlist: '歌单', place: '地点'
};
export const patternFor = (id: Id) => patterns.find(p => p.id === id)!;
export const dateOf = (star: Star) => star.data.date.toISOString().slice(0, 10);
// 直接由 Node 回归脚本加载时没有 Vite 注入的 import.meta.env，使用站点默认基路径。
const base = (import.meta.env?.BASE_URL ?? '/observatory/').replace(/\/$/, '');
export const hrefFor = (entry: Star | Page) => base + '/' + entry.id.split('/').map(encodeURIComponent).join('/') + '/';

// 排序和坐标都与加载顺序无关。改标题、改星等或重排标签不会挪动星位。
export function byDate(a: Star, b: Star) {
  return b.data.date.getTime() - a.data.date.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
export function published(stars: Star[]) {
  return stars.filter(s => s.data.visibility === 'public').sort(byDate);
}
export function position(star: Star) {
  const tags = [...new Set(star.data.tags.map(t => t.normalize('NFC')))].sort();
  const key = JSON.stringify([dateOf(star), tags]);
  function hash(axis: string) {
    let value = 2166136261;
    for (const c of axis + key) value = Math.imul(value ^ c.codePointAt(0)!, 16777619);
    return (value >>> 0) / 4294967296;
  }
  return { x: hash('x'), y: hash('y') };
}
export function neighbours(star: Star, stars: Star[]) {
  const siblings = published(stars).filter(s => s.data.constellation === star.data.constellation);
  return {
    previous: siblings.find(s => byDate(s, star) > 0),
    next: siblings.filter(s => byDate(s, star) < 0).at(-1)
  };
}
