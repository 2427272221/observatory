// 3B 本地双端录屏。使用 Chrome Page.screencast，避免下载额外录屏组件。
import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {controller,sides} from './3b-scenes.mjs';
import { once } from 'node:events';
import { preview } from './serve.mjs';

import {observeOpening} from './3b-opening.mjs';

const out = 'artifacts/3b-b';
mkdirSync(out, { recursive: true });
const server = preview(0);
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/observatory/`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const report = { url, clips: [], errors: [] };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function summarizeRaf(timestamps, start, end) {
  const frames = timestamps.filter(t => t >= start && t <= end);
  const duration = frames.length > 1 ? frames.at(-1) - frames[0] : 0;
  return {
    frames: Math.max(0, frames.length - 1),
    duration: +((duration || 0) / 1000).toFixed(3),
    fps: duration ? +(1000 * (frames.length - 1) / duration).toFixed(2) : 0,
  };
}

function encodeCapture({ name, frameDir, frames, elapsed, outFile }) {
  if (!frames.length) throw new Error(`录屏没有采集到帧 ${name}`);
  const metadataValues = frames.map(frame => frame.timestamp);
  const useMetadata = metadataValues.every(Number.isFinite) && metadataValues.every((value, i) => i === 0 || value >= metadataValues[i - 1]);
  const values = useMetadata ? metadataValues : frames.map(frame => frame.receivedAt);
  const usableTimestamps = values.every(Number.isFinite) && values.every((value, i) => i === 0 || value >= values[i - 1]);
  const relative = usableTimestamps ? values.map(value => value - values[0]) : frames.map((_, i) => elapsed * i / frames.length);
  const durations = relative.map((value, i) => {
    const next = i + 1 < relative.length ? relative[i + 1] : elapsed;
    return Math.max(1 / 240, next - value);
  });
  const durationTotal = durations.reduce((sum, duration) => sum + duration, 0);
  for (let i = 0; i < durations.length; i += 1) durations[i] *= elapsed / durationTotal;
  const list = join('.cache', `3b-${name}.concat.txt`);
  const files = frames.map(frame => resolve(frameDir, frame.file).replaceAll('\\', '/'));
  const lines = [];
  for (let i = 0; i < files.length; i += 1) {
    lines.push(`file '${files[i].replaceAll("'", "'\\''")}'`);
    lines.push('option framerate 120', `duration ${durations[i].toFixed(6)}`);
  }
  // 重复末帧并按采集时长限定总帧数，避免丢失最后一帧的时长。
  lines.push(`file '${files.at(-1).replaceAll("'", "'\\''")}'`);
  lines.push('option framerate 120');
  writeFileSync(list, `${lines.join('\n')}\n`);
  const encoder = spawn('ffmpeg', [
    '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list,
    '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16',
    '-r', '60', '-fps_mode', 'cfr', '-frames:v', String(Math.ceil(elapsed * 60)), '-movflags', '+faststart', outFile,
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'] });
  return once(encoder, 'exit').then(([code]) => {
    rmSync(list, { force: true });
    if (code !== 0) throw new Error(`ffmpeg 录屏编码失败 ${name}`);
    const probe = JSON.parse(execFileSync('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', outFile,
    ], { encoding: 'utf8', windowsHide: true }));
    return {
      timestampSeconds: +elapsed.toFixed(3),
      encodedSeconds: +Number(probe.format.duration).toFixed(3),
      timestamped: usableTimestamps,
      timestampSource: useMetadata ? 'cdp-metadata' : 'capture-receive',
    };
  });
}

// 从交付视频中取整帧，不裁掉 UI，也不改变颜色。
async function stills(mp4,name,times){
  const shots={};
  for(const [id,seconds] of Object.entries(times)){
    const file=name+'-'+id+'.png';
    execFileSync('ffmpeg',['-v','error','-y','-ss',String(seconds),'-i',mp4,'-frames:v','1',join(out,file)],{windowsHide:true});
    const {width,height}=await sharp(join(out,file)).metadata();
    shots[id]={file,seconds,width,height};
  }
  return shots;
}

async function record({ name, phone }) {
  const width = phone ? 390 : 1280;
  const height = phone ? 844 : 800;
  const page = await browser.newPage({ viewport: { width, height }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.addInitScript(() => {
    const telemetry = { frames: [], marks: {} };
    window.__3bRaf = telemetry;
    window.__mark3b = label => { telemetry.marks[label] = performance.now(); };
    const tick = now => { telemetry.frames.push(now); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await page.addInitScript(observeOpening);
  await page.goto(url, { timeout: 90000 });
  await page.waitForSelector('#stage[data-ready]');
  const session = await page.context().newCDPSession(page);
  mkdirSync('.cache', { recursive: true });
  const frameDir = mkdtempSync(resolve('.cache', name + '-frames-'));
  const frames = [];
  const captureFrame = ({ sessionId, data, metadata }) => {
    session.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const timestamp = Number(metadata?.timestamp);
    frames.push({ data: Buffer.from(data, 'base64'), timestamp: Number.isFinite(timestamp) ? timestamp : undefined, receivedAt: performance.now() / 1000 });
  };
  session.on('Page.screencastFrame', captureFrame);
  await page.waitForFunction(() => document.querySelector('#seed')?.hidden === true);
  await page.evaluate(() => window.__mark3b('opening-start'));
  await session.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
  const started = Date.now();
  const times = {};
  const startClock=await page.evaluate(()=>performance.now());
  const mark = id => { times[id] = (Date.now() - started) / 1000; };
  const c=controller(page,phone);
  await page.waitForSelector('main[data-mode=explore]');
  await page.evaluate(()=>{window.__mark3b('opening-end');window.__mark3b('journey-start')});
  const flashes=await page.evaluate(()=>window.flashes);
  assert.deepEqual(Object.keys(flashes),Object.keys(sides));
  for(const [id,{ms}] of Object.entries(flashes))times['opening-'+id]=(ms-startClock)/1000;
  await sleep(600);mark('idle');await sleep(500);
  for(const id of Object.keys(sides)){
    await c.summon(id);
    await sleep(550);mark(id);await sleep(950);
    await c.card(id,id==='south'||id==='north');
    await sleep(850);mark('card-'+id);await sleep(1420);
    await c.close();await sleep(470);
  }
  await c.visit('life');await sleep(880);
  await c.water();await sleep(900);mark('life');await sleep(1780);
  await c.back();await sleep(630);
  await c.visit('visual');
  await sleep(1450);
  mark('visual');await sleep(2450);
  await page.evaluate(() => window.__mark3b('journey-end'));
  await page.evaluate(() => window.__mark3b('stable-start'));
  await sleep(700);
  await page.evaluate(() => window.__mark3b('stable-end'));
  const ended = Date.now();
  await session.send('Page.stopScreencast');
  await sleep(100);
  // 关闭页面前可能还有在途的 CDP 帧，文件清单生成后不能继续向数组追加。
  session.off('Page.screencastFrame', captureFrame);
  const elapsed = (ended - started) / 1000;
  frames.forEach((frame, index) => {
    frame.file = `frame-${String(index).padStart(6, '0')}.jpg`;
    writeFileSync(join(frameDir, frame.file), frame.data);
    delete frame.data;
  });
  const telemetry = await page.evaluate(() => window.__3bRaf).catch(() => ({ frames: [], marks: {} }));
  await page.close();
  const mp4 = `${out}/${name}.mp4`;
  const encoding = await encodeCapture({ name, frameDir, frames, elapsed, outFile: mp4 });
  assert.equal(dirname(frameDir), resolve('.cache'));
  rmSync(frameDir, { recursive: true, force: true });
  assert.deepEqual(errors, []);
  assert.ok(Math.abs(encoding.encodedSeconds - elapsed) < .1);
  const shots = await stills(mp4, name, times);
  const marks = telemetry.marks ?? {};
  const rafFps = {
    opening: summarizeRaf(telemetry.frames ?? [], marks['opening-start'], marks['opening-end']),
    journey: summarizeRaf(telemetry.frames ?? [], marks['journey-start'], marks['journey-end']),
    stable: summarizeRaf(telemetry.frames ?? [], marks['stable-start'], marks['stable-end']),
  };
  const clip = {
    name, phone, width, height, duration: +elapsed.toFixed(3), frames: frames.length,
    captureFps: +(frames.length / elapsed).toFixed(2), captureChannelFps: +(frames.length / elapsed).toFixed(2),
    captureSeconds: +elapsed.toFixed(3), ...encoding, rafFps,
    flashes, reveal: phone?'tap':'pointer', navigation: phone ? 'touch' : 'mouse', shots, errors,
  };
  report.clips.push(clip); report.errors.push(...errors);
  console.log(name, clip);
}

try {
  await record({ name: '3b-desktop', phone: false });
  await record({ name: '3b-mobile', phone: true });
  writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
  console.log('3B recordings PASS', JSON.stringify(report));
} finally {
  await browser.close();
  server.close();
}
