import {lodges} from './catalog';
export const directions=['east','south','west','north'] as const;
export type Direction=typeof directions[number];
// 与天象面板、浑天仪刻字共用同一份宿名和顺序。
export const order:Direction[]=['north','east','south','west'];
export const seventh=(i:number)=>order[Math.floor(i/7)];
export function mansionNames(id:Direction){
  const start=order.indexOf(id)*7;
  return lodges.slice(start,start+7);
}
export function isDirection(s:string|null|undefined):s is Direction{
  return directions.some(d=>d===s);
}
