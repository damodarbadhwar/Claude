// Speaking and hearing on this computer: Kokoro for the voice, Parakeet for listening. Fetched once into ./voice.
import { fork, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import path from 'node:path';

const ENGINE = '1.13.8', BASE = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/';
const TTS = { name: 'kokoro-multi-lang-v1_0', from: 'tts-models/kokoro-multi-lang-v1_0.tar.bz2', sha: '554078e536e7f426be00f3bda601307dbc26b3baa3607af962abe61fe167c25c', size: 35e7 };
const ASR = { name: 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8', from: 'asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2', sha: '32138e576b4f074155bb3c51f3a7c242c741948b5fce2c6e670cfbf43ccd4775', size: 48e7 };
const VAD = { name: 'silero_vad.onnx', from: 'asr-models/silero_vad.onnx', sha: '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6', size: 65e4 };
export const VOICES = { heart: 3, bella: 2, sarah: 9, michael: 16, fenrir: 14, puck: 18, alpha: 31, beta: 32, omega: 33, psi: 34 };
const USUAL = { 'US-Female': 'heart', 'US-Male': 'michael', 'India-Female': 'alpha', 'India-Male': 'omega' };
export const voice = { state: 'off', pct: 0 }, ears = { state: 'off', pct: 0 };
const cache = new Map();
const run = (cmd, args, cwd) => new Promise((ok, no) => { const p = spawn(cmd, args, { cwd, shell: process.platform === 'win32', stdio: ['ignore', 'ignore', 'pipe'] }); let e = ''; p.stderr.on('data', d => e += d); p.on('error', no); p.on('close', c => c ? no(new Error(e.slice(-300) || cmd + ' failed')) : ok()); });

async function get(dir, f, part, label) {
  if (existsSync(path.join(dir, f.name))) return;
  const tmp = path.join(dir, 'part'), pack = f.from.endsWith('.bz2'), to = path.join(tmp, pack ? 'x.tar.bz2' : f.name); await rm(tmp, { recursive: true, force: true }); await mkdir(tmp);
  const r = await fetch(BASE + f.from); if (!r.ok) throw new Error('download gave ' + r.status);
  const total = +r.headers.get('content-length') || f.size, file = createWriteStream(to), hash = createHash('sha256'); let got = 0, told = 0;
  for await (const c of r.body) { hash.update(c); got += c.length; part.pct = Math.min(99, Math.floor(got / total * 100)); if (pack && part.pct >= told + 20) console.log(`${label} ${told = part.pct}%`); if (!file.write(c)) await once(file, 'drain'); }
  file.end(); await once(file, 'finish'); if (hash.digest('hex') !== f.sha) throw new Error('the download was damaged');
  if (pack) await run('tar', ['-xjf', 'x.tar.bz2'], tmp); await rename(path.join(tmp, f.name), path.join(dir, f.name)); await rm(tmp, { recursive: true, force: true });
}
/* a helper process that answers one message at a time */
function helper(root, dir, lib, script, args, part, label) {
  let seq = 0; const waiting = new Map(), add = k => [lib, process.env[k]].filter(Boolean).join(path.delimiter);
  const kid = fork(path.join(root, script), [dir, ...args], { serialization: 'advanced', env: { ...process.env, DYLD_LIBRARY_PATH: add('DYLD_LIBRARY_PATH'), LD_LIBRARY_PATH: add('LD_LIBRARY_PATH') } });
  part.state = 'loading';
  kid.on('message', m => { if (m.ready) { part.state = 'ready'; console.log(`${label} is ready.`); return; } const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w?.no(new Error(m.error)) : w?.ok(m); });
  const gone = () => { if (part.state !== 'off') console.error(`${label} stopped. Restart the app to try again.`); part.state = 'off'; for (const w of waiting.values()) w.no(new Error('stopped')); waiting.clear(); };
  kid.on('exit', gone); kid.on('error', gone);
  return q => new Promise((ok, no) => { if (part.state !== 'ready') return no(new Error('not ready')); const id = ++seq; waiting.set(id, { ok, no }); kid.send({ ...q, id }); });
}
let sayIt, hearIt;
export async function startVoice(root) {
  const dir = path.join(root, 'voice'), lib = path.join(dir, 'node_modules', `sherpa-onnx-${process.platform === 'win32' ? 'win' : process.platform}-${process.arch}`);
  const needs = [TTS, ASR].filter(f => !existsSync(path.join(dir, f.name)));
  if (needs.length) console.log(`Getting ${needs.map(f => f === TTS ? 'the natural voice' : 'the listening model').join(' and ')}, about ${Math.round(needs.reduce((a, f) => a + f.size, 0) / 1e6)} MB. This happens once.`);
  const step = async (part, label, files, script, args) => {
    try {
      if (!existsSync(lib) || files.some(f => !existsSync(path.join(dir, f.name)))) part.state = 'getting';
      if (!existsSync(lib)) { await mkdir(dir, { recursive: true }); await writeFile(path.join(dir, 'package.json'), JSON.stringify({ private: true, dependencies: { 'sherpa-onnx-node': ENGINE } })); await run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund'], dir); }
      for (const f of files) await get(dir, f, part, label);
      return helper(root, dir, lib, script, args, part, label);
    } catch (e) { part.state = 'off'; console.error(`${label} isn’t available (${e.message}). Restart the app to try again.`); }
  };
  ears.state = 'getting';
  sayIt = await step(voice, 'Natural voice', [TTS], 'voice-worker.cjs', []);
  hearIt = await step(ears, 'Listening', [VAD, ASR], 'ear-worker.cjs', [ASR.name]);
}
export const listen = (pcm, reset, flush) => hearIt ? hearIt({ pcm, reset, flush }) : Promise.reject(new Error('not ready'));
/* spell out what the voice would otherwise trip on */
const spoken = t => t.replace(/[“”"]/g, '').replace(/\b(?:hm+|mm+|mhm)\b/gi, m => m[0] === m[0].toUpperCase() ? 'Hmm' : 'hmm').replace(/\bA\/B\b/g, 'A B').replace(/\bairbnb\b/gi, 'Air B and B').replace(/\bSaaS\b/g, 'sass')
  .replace(/(\d)k\b/gi, '$1 thousand').replace(/\$(\d[\d,.]*\d|\d)(\s*(?:thousand|million|billion))?/g, '$1$2 dollars').replace(/(\w)\/(\w)/g, '$1 or $2');
/* same line twice comes from memory, which is how the next sentence gets made ahead of time */
export function natural(text, { nat, gender, name, speed }) {
  const sid = VOICES[Object.hasOwn(VOICES, name) ? name : USUAL[`${nat}-${gender}`]];
  const said = spoken(text).replace(/[‘’]/g, "'").replace(/\s*[—–]\s*(?=\D)/g, ', ').replace(/…|\.{3}/g, ', ').trim(), key = [sid, speed, said].join('|');
  if (cache.has(key)) return cache.get(key);
  const p = sayIt({ text: said, sid, speed }).then(m => Buffer.from(m.wav));
  p.catch(() => cache.delete(key)); cache.set(key, p); if (cache.size > 30) cache.delete(cache.keys().next().value); return p;
}
