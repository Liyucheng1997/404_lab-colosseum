// 离线烘焙：node scripts/bake/bake.mjs [human|beasts|all] [部件名,部件名…]
// 每个部件一个工作线程；输出 public/models/<组>.bin
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { bakePart, pack } from './sdf.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.resolve(HERE, '../../public/models'), CACHE = path.resolve(HERE, '../../node_modules/.cache/bake');
if (!isMainThread) {
  const P = (await import(`./${workerData.group}.mjs`)).default, t = Date.now();
  const m = bakePart(P[workerData.part]); m.meta = P[workerData.part].meta;
  parentPort.postMessage({ m, ms: Date.now() - t });
} else {
  const [grp = 'all', only] = process.argv.slice(2);
  fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(CACHE, { recursive: true });
  for (const group of grp === 'all' ? ['human', 'beasts', 'props'] : [grp]) {
    const names = Object.keys((await import(`./${group}.mjs`)).default), pick = only ? only.split(',') : names;
    const cf = path.join(CACHE, group + '.json'); const parts = {};
    const store = (n) => path.join(CACHE, `${group}.${n}.v8`);
    const v8 = await import('node:v8');
    const todo = names.filter((n) => pick.includes(n) || !fs.existsSync(store(n)));
    await Promise.all(Array.from({ length: Math.max(4, os.cpus().length - 6) }, async () => {
      while (todo.length) {
        const part = todo.shift();
        await new Promise((res) => {
          const w = new Worker(fileURLToPath(import.meta.url), { workerData: { group, part }, resourceLimits: { maxOldGenerationSizeMb: 8192 } });
          w.on('message', ({ m, ms }) => { fs.writeFileSync(store(part), v8.serialize(m)); console.log(`${group}/${part}: raw ${m.raw} → ${m.I.length / 3} tris, ${m.P.length / 3} verts, ${(ms / 1000).toFixed(1)}s`); });
          w.on('error', (e) => { console.log('FAILED', part, e.message); process.exitCode = 1; }); w.on('exit', res);
        });
      }
    }));
    for (const n of names) if (fs.existsSync(store(n))) parts[n] = v8.deserialize(fs.readFileSync(store(n)));
    const buf = pack(parts); fs.writeFileSync(path.join(OUT, group + '.bin'), buf);
    console.log(group, (buf.length / 1e6).toFixed(2), 'MB'); void cf;
  }
}
