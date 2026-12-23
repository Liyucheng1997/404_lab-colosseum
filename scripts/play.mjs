// 自动试玩：连接已启动的开发服务器，按场景打开游戏、定时截图、记录帧率与报错
// 用法：node scripts/play.mjs "名称|查询串|秒,秒,秒|可选页面脚本" ... （各场景并行；--port 5174）
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const args = process.argv.slice(2), pi = args.indexOf('--port'), port = pi >= 0 ? args.splice(pi, 2)[1] : 5174;
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p)); fs.mkdirSync('shots/play', { recursive: true });
const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--window-size=1600,900', '--mute-audio', '--autoplay-policy=no-user-gesture-required'], protocolTimeout: 120000 });
const run = async (spec) => {
  const [name, query, times = '4', js] = spec.split('|'), ctx = await browser.createBrowserContext(), page = await ctx.newPage(), errs = new Set(); await page.setViewport({ width: 1600, height: 900 });
  page.on('console', (m) => { if (m.type() === 'error' || /not valid/.test(m.text())) errs.add(m.text().slice(0, 900)); }); page.on('pageerror', (e) => errs.add('PAGEERR ' + (e.stack || e.message).slice(0, 500)));
  await page.goto(`http://localhost:${port}/?${query}`, { waitUntil: 'domcontentloaded' }); try { await page.waitForFunction('window.__ready===true', { timeout: 60000, polling: 100 }); } catch { errs.add('READY TIMEOUT'); } const t0 = Date.now(); let i = 0;
  for (const t of times.split(',').map(Number)) { const w = t * 1000 - (Date.now() - t0); if (w > 0) await new Promise((r) => setTimeout(r, w)); if (js && i === 0) { const r = await page.evaluate(js).catch((e) => 'EVAL ' + e.message); if (r !== undefined && r !== null) console.log(`[${name}] eval`, JSON.stringify(r).slice(0, 1500)); if (/shot after/.test(js)) await new Promise((r2) => setTimeout(r2, 700)); } await page.screenshot({ path: `shots/play/${name}_${i}.jpg`, type: 'jpeg', quality: 88 }); const s = await page.evaluate(() => { const g = window.__game, p = g?.player; return { fps: Math.round(window.__fps), calls: window.__drawCalls, mtris: +(window.__frameTris / 1e6).toFixed(1), st: g?.state?.(), hp: p && Math.round(p.hp), foes: g?.battle?.list.filter((e) => e.team === 1).map((e) => `${e.kind}:${Math.round(e.hp)}${e.dead ? 'x' : ''}`).join(','), fav: g && Math.round(g.battle.favor) }; }); console.log(`[${name}] t=${t}`, JSON.stringify(s)); i++; }
  if (errs.size) console.log(`[${name}] ERRORS\n` + [...errs].slice(0, 6).join('\n---\n')); await ctx.close();
};
await Promise.all(args.map(run)); await browser.close();
