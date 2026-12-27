// Natural voice: Kokoro, an open neural voice that runs on this computer. Fetched once into ./voice.
import { fork, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import path from 'node:path';

const ENGINE = '1.13.8', NAME = 'kokoro-multi-lang-v1_0', SHA = '554078e536e7f426be00f3bda601307dbc26b3baa3607af962abe61fe167c25c';
const URL_ = `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${NAME}.tar.bz2`;
export const VOICES = { heart: 3, bella: 2, sarah: 9, michael: 16, fenrir: 14, puck: 18, alpha: 31, beta: 32, omega: 33, psi: 34 };
const USUAL = { 'US-Female': 'heart', 'US-Male': 'michael', 'India-Female': 'alpha', 'India-Male': 'omega' };
export const voice = { state: 'off', pct: 0 };
let kid, seq = 0; const waiting = new Map(), cache = new Map();
const run = (cmd, args, cwd) => new Promise((ok, no) => { const p = spawn(cmd, args, { cwd, shell: process.platform === 'win32', stdio: ['ignore', 'ignore', 'pipe'] }); let e = ''; p.stderr.on('data', d => e += d); p.on('error', no); p.on('close', c => c ? no(new Error(e.slice(-300) || cmd + ' failed')) : ok()); });

export async function startVoice(root) {
  const dir = path.join(root, 'voice'), lib = path.join(dir, 'node_modules', `sherpa-onnx-${process.platform === 'win32' ? 'win' : process.platform}-${process.arch}`);
  try {
    if (!existsSync(lib) || !existsSync(path.join(dir, NAME))) {
      voice.state = 'getting'; console.log('Getting the natural voice, about 350 MB. This happens once. You can use the app meanwhile.');
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, 'package.json'), JSON.stringify({ private: true, dependencies: { 'sherpa-onnx-node': ENGINE } }));
      if (!existsSync(lib)) await run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund'], dir);
      if (!existsSync(path.join(dir, NAME))) {
        const tmp = path.join(dir, 'part'); await rm(tmp, { recursive: true, force: true }); await mkdir(tmp);
        const r = await fetch(URL_); if (!r.ok) throw new Error('download gave ' + r.status);
        const total = +r.headers.get('content-length') || 35e7, file = createWriteStream(path.join(tmp, 'v.tar.bz2')), hash = createHash('sha256'); let got = 0, told = 0;
        for await (const c of r.body) { hash.update(c); got += c.length; voice.pct = Math.min(99, Math.floor(got / total * 100)); if (voice.pct >= told + 20) console.log(`Natural voice ${told = voice.pct}%`); if (!file.write(c)) await once(file, 'drain'); }
        file.end(); await once(file, 'finish'); if (hash.digest('hex') !== SHA) throw new Error('the download was damaged');
        await run('tar', ['-xjf', 'v.tar.bz2'], tmp); await rename(path.join(tmp, NAME), path.join(dir, NAME)); await rm(tmp, { recursive: true, force: true });
      }
    }
    voice.state = 'loading';
    const add = k => [lib, process.env[k]].filter(Boolean).join(path.delimiter);
    kid = fork(path.join(root, 'voice-worker.cjs'), [dir], { serialization: 'advanced', env: { ...process.env, DYLD_LIBRARY_PATH: add('DYLD_LIBRARY_PATH'), LD_LIBRARY_PATH: add('LD_LIBRARY_PATH') } });
    kid.on('message', m => { if (m.ready) { voice.state = 'ready'; console.log('Natural voice is ready.'); return; } const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w?.no(new Error(m.error)) : w?.ok(Buffer.from(m.wav)); });
    const gone = () => { if (voice.state !== 'off') console.error('The natural voice stopped, so the built-in voice takes over. Restart the app to try again.'); voice.state = 'off'; for (const w of waiting.values()) w.no(new Error('voice stopped')); waiting.clear(); };
    kid.on('exit', gone); kid.on('error', gone);
  } catch (e) { voice.state = 'off'; console.error(`The natural voice isn’t available (${e.message}). Using this computer’s built-in voice. Restart the app to try again.`); }
}
/* spell out what the voice would otherwise trip on */
const spoken = t => t.replace(/[“”"]/g, '').replace(/\b(?:hm+|mm+|mhm)\b/gi, m => m[0] === m[0].toUpperCase() ? 'Hmm' : 'hmm').replace(/\bA\/B\b/g, 'A B').replace(/\bairbnb\b/gi, 'Air B and B').replace(/\bSaaS\b/g, 'sass')
  .replace(/(\d)k\b/gi, '$1 thousand').replace(/\$(\d[\d,.]*\d|\d)(\s*(?:thousand|million|billion))?/g, '$1$2 dollars').replace(/(\w)\/(\w)/g, '$1 or $2');
/* same line twice comes from memory, which is how the next sentence gets made ahead of time */
export function natural(text, { nat, gender, name, speed }) {
  const sid = VOICES[Object.hasOwn(VOICES, name) ? name : USUAL[`${nat}-${gender}`]];
  const said = spoken(text).replace(/[‘’]/g, "'").replace(/\s*[—–]\s*(?=\D)/g, ', ').replace(/…|\.{3}/g, ', ').trim(), key = [sid, speed, said].join('|');
  if (cache.has(key)) return cache.get(key);
  const p = new Promise((ok, no) => { const id = ++seq; waiting.set(id, { ok, no }); kid.send({ id, text: said, sid, speed }); });
  p.catch(() => cache.delete(key)); cache.set(key, p); if (cache.size > 30) cache.delete(cache.keys().next().value); return p;
}
