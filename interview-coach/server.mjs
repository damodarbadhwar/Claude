// Runs Interview coach on this computer: node server.mjs
// Serves the page on 127.0.0.1 only, and answers its questions with your Claude Code login.
import http from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ears, listen, natural, startVoice, voice } from './voice.mjs';
import { readPage } from './page-reader.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url)), PORT = +process.env.PORT || 4321, WIN = process.platform === 'win32';
const FILES = { '/': 'index.html', ...Object.fromEntries(['index.html', 'style.css', 'app.js', 'avatar.js', 'prompts.js', 'pdf.min.js', 'pdf.worker.min.js', 'nora.jpg', 'ben.jpg', 'ananya.jpg', 'arjun.jpg'].map(f => ['/' + f, f])) };
const TYPE = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg' };
const MODEL = { quick: 'haiku', default: 'sonnet', complex: 'opus' };
const cli = spawnSync('claude', ['--version'], { shell: WIN }).status === 0;
const ORIGINS = [`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`];

/* starting Claude Code takes a moment, so while an interview is on, two are kept running and waiting for their question */
const spare = []; let liveUntil = 0;
function launch(tier) {
  const none = WIN ? '""' : '';
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--include-partial-messages', '--verbose', '--model', MODEL[tier] || MODEL.default, '--tools', none, '--setting-sources', none, '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence',
    '--system-prompt', WIN ? '"Follow the instructions in the message exactly."' : 'Follow the instructions in the message exactly.'];
  const p = spawn('claude', args, { cwd: tmpdir(), shell: WIN, env: { ...process.env, ...(tier === 'complex' ? {} : { MAX_THINKING_TOKENS: '0' }) } }); /* live replies skip long thinking */
  p.on('error', () => {}); p.stdin.on('error', () => {}); p.on('exit', () => { const i = spare.indexOf(p); if (i >= 0) spare.splice(i, 1); }); return p;
}
function warm() { if (!cli) return; liveUntil = Date.now() + 10 * 60000; while (spare.length < 2) spare.push(launch()); }
setInterval(() => { if (spare.length && Date.now() > liveUntil) spare.splice(0).forEach(p => p.kill()); }, 30000).unref();

function askClaude({ input, images = [], tier }, signal, heard) {
  const turns = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
  const text = turns.length === 1 ? turns[0].content
    : turns[0].content + '\n\n<conversation>\n' + turns.slice(1).map(t => `${t.role === 'assistant' ? 'You' : 'Them'}: ${t.content}`).join('\n\n') + '\n</conversation>\n\nWrite only your next line, without a name in front.';
  const msg = { type: 'user', message: { role: 'user', content: [...images.map(data => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })), { type: 'text', text }] } };
  return new Promise((ok, no) => {
    const live = !MODEL[tier] || tier === 'default', p = (live && spare.shift()) || launch(tier); if (live && Date.now() < liveUntil) setTimeout(warm, 50);
    let left = '', res, err = ''; const line = l => { let x; try { x = JSON.parse(l); } catch { return; } if (x.type === 'result') res = x; else if (x.type === 'stream_event' && x.event?.delta?.type === 'text_delta') heard?.(x.event.delta.text); };
    p.stdout.setEncoding('utf8'); p.stdout.on('data', d => { const a = (left + d).split('\n'); left = a.pop(); a.forEach(line); if (res) end(); }); p.stderr.on('data', d => err += d); p.on('error', no);
    let over = false; const end = () => {
      if (over) return; over = true; if (res && !res.is_error && res.result) return ok(res.result); if (signal.aborted) return no(new Error('stopped'));
      const why = String(res?.result || err || 'Claude Code gave no answer').slice(0, 400); console.error('Claude:', why);
      no(Object.assign(new Error(why), { code: /log ?in|auth|api key/i.test(why) ? 'login' : /limit/i.test(why) ? 'rate_limited' : 'upstream_error' }));
    };
    p.on('close', () => { if (left) line(left); end(); }); signal.addEventListener('abort', () => p.kill());
    p.stdin.end(JSON.stringify(msg) + '\n');
  });
}

/* ---------- Nora in Google Meet ---------- */
const EXT = 'chrome-extension://klgpimhknopmgljiidcgpcainlfmlajc';
const run = (cmd, args, input, env) => new Promise((ok, no) => { const p = spawn(cmd, args, { env: { ...process.env, ...env } }); let o = '', e = ''; p.stdout.on('data', d => o += d); p.stderr.on('data', d => e += d); p.stdin.on('error', () => {}); p.on('error', no); p.on('close', c => c ? no(new Error(e.slice(0, 300) || cmd + ' failed')) : ok(o)); p.stdin.end(input || ''); });
const macVoices = {};
/* the best installed voice: right gender first, then accent, then quality */
const VOICES = { 'US-Female': /^(Ava|Zoe|Allison|Samantha|Susan|Joelle|Noelle)\b/, 'US-Male': /^(Evan|Nathan|Tom|Alex|Aaron|Reed|Eddy)\b/, 'India-Female': /^(Isha|Veena|Sangeeta)\b/, 'India-Male': /^Rishi\b/ };
const macVoice = (nat, gender) => macVoices[nat + gender] ??= (async () => {
  const all = (await run('say', ['-v', '?'])).split('\n').map(l => l.match(/^(.+?)\s+(en[_-]\w+)\s/)?.[1]).filter(Boolean), other = nat === 'US' ? 'India' : 'US';
  const best = v => (/Premium/.test(v) ? 2 : /Enhanced/.test(v) ? 1 : 0);
  for (const n of [nat, other]) { const v = all.filter(x => VOICES[n + '-' + gender].test(x)).sort((a, b) => best(b) - best(a)); if (v.length) return v[0]; }
})();
const speech = b => { const text = String(b.text).slice(0, 2500), rate = Math.min(1.5, Math.max(.7, +b.rate || 1)), nat = b.nat === 'India' ? 'India' : 'US', gender = b.gender === 'Male' ? 'Male' : 'Female';
  return voice.state === 'ready' ? natural(text, { nat, gender, name: String(b.voice), speed: rate }).catch(() => voiceFile(text, rate, nat, gender)) : voiceFile(text, rate, nat, gender); };
async function voiceFile(text, rate, nat, gender) {
  const dir = await mkdtemp(path.join(tmpdir(), 'nora-')), out = path.join(dir, 'a.wav');
  try {
    if (process.platform === 'darwin') {
      const v = await macVoice(nat, gender); await run('say', [...(v ? ['-v', v] : []), '-r', String(Math.round(180 * rate)), '--file-format=WAVE', '--data-format=LEI16@24000', '-o', out, '-f', '-'], text);
    } else if (WIN) {
      await run('powershell', ['-NoProfile', '-Command', "[Console]::InputEncoding=[Text.Encoding]::UTF8;Add-Type -AssemblyName System.Speech;$s=New-Object System.Speech.Synthesis.SpeechSynthesizer;try{$s.SelectVoiceByHints($env:NORA_SEX,'NotSet',0,[Globalization.CultureInfo]$env:NORA_LANG)}catch{$s.SelectVoiceByHints($env:NORA_SEX)};$s.Rate=[int]$env:NORA_RATE;$s.SetOutputToWaveFile($env:NORA_OUT);$s.Speak([Console]::In.ReadToEnd());$s.Dispose()"], text, { NORA_SEX: gender, NORA_LANG: nat === 'India' ? 'en-IN' : 'en-US', NORA_OUT: out, NORA_RATE: String(Math.round((rate - 1) * 10)) });
    } else await run('espeak-ng', ['-v', gender === 'Male' ? 'en-us+m3' : 'en-us+f3', '-s', String(Math.round(165 * rate)), '-w', out, '--stdin'], text);
    return await readFile(out);
  } finally { rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
const note = (what, text = '') => console.log(`${new Date().toTimeString().slice(0, 8)}  ${what}${text ? ': ' + String(text).replace(/\s+/g, ' ').slice(0, 160) : ''}`);
const meet = { scene: null, q: [], wait: null, seen: 0, n: 0, done: new Map() };
const push = m => { meet.q.push(m); meet.wait?.(); };
const here = () => !!meet.wait || Date.now() - meet.seen < 4000;
async function meetApi(url, q, r, body) {
  const ext = q.headers.origin === EXT, app = ORIGINS.includes(q.headers.origin);
  if (url === '/api/meet/poll' && q.method === 'GET') { /* only the extension can read this: browsers block other sites from reading it */
    if ((q.headers.origin && !ext) || q.headers['sec-fetch-site'] === 'cross-site') return [403, {}];
    if (q.url.includes('hello')) { meet.inCall = false; note('Interviewer’s Meet window connected'); meet.q = meet.scene ? [meet.scene] : []; for (const f of meet.done.values()) f({ ok: false, ms: 0 }); }
    meet.wait?.(); if (!meet.q.length) await new Promise(ok => { const t = setTimeout(ok, 20000), end = () => { clearTimeout(t); ok(); }; meet.wait = end; r.on('close', end); });
    meet.wait = null; meet.seen = Date.now(); return r.destroyed ? null : [200, meet.q.splice(0)];
  }
  if (url === '/api/meet/status' && q.method === 'GET') return [200, { here: here(), inCall: here() && meet.inCall }];
  if (q.method !== 'POST') return [404, {}];
  if (url === '/api/meet/done') { if (!ext) return [403, {}]; if (!body.ok) note('Voice didn’t play in Meet', body.why); meet.done.get(body.id)?.(body); return [200, {}]; }
  if (url === '/api/meet/state') { if (!ext) return [403, {}]; if (meet.inCall !== !!body.inCall) note(body.inCall ? 'Interviewer is in the call' : 'Interviewer is waiting to be let in'); meet.inCall = !!body.inCall; return [200, {}]; }
  if (!app) return [403, {}];
  if (url === '/api/meet/scene') { meet.scene = { type: 'scene', image: String(body.image), pts: body.pts, mood: body.mood }; if (here()) push(meet.scene); return [200, {}]; }
  if (url === '/api/meet/mode') { if (here()) push({ type: 'mode', mode: String(body.mode) }); return [200, {}]; }
  if (url === '/api/meet/stop') { push({ type: 'stop' }); return [200, {}]; }
  if (url === '/api/meet/say') {
    if (!here()) return [409, { code: 'away' }];
    let wav; try { wav = await speech(body); } catch (e) { console.error('Voice:', e.message); return [500, { code: 'voice' }]; }
    const id = ++meet.n; let fin; const p = new Promise(ok => fin = ok); meet.done.set(id, fin); p.then(() => setTimeout(() => meet.done.delete(id), 60000)); meet['p' + id] = p;
    note('Saying', body.text); push({ type: 'say', id, text: String(body.text), wav: wav.toString('base64') }); return [200, { id, ms: Math.round((wav.length - 44) / Math.max(1, wav.readUInt32LE(28)) * 1000) }];
  }
  if (url === '/api/meet/wait') { const p = meet['p' + body.id]; if (!p) return [404, {}]; const d = await Promise.race([p, new Promise(ok => setTimeout(() => ok({ ok: false, ms: 0 }), (+body.ms || 0) + 8000))]); delete meet['p' + body.id]; return [200, { ok: !!d.ok, ms: d.ms }]; }
  return [404, {}];
}

http.createServer(async (q, r) => {
  const send = (code, body, type = 'application/json') => { if (!r.destroyed) r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(type === 'application/json' ? JSON.stringify(body) : body); };
  if (!ORIGINS.includes('http://' + q.headers.host)) return send(403, { code: 'forbidden' });
  const url = q.url.split('?')[0];
  if (q.method === 'GET' && url === '/api/info') return send(200, { ok: cli });
  if (q.method === 'POST' && url === '/api/ask') {
    if (!ORIGINS.includes(q.headers.origin)) return send(403, { code: 'forbidden' });
    const ctl = new AbortController(); r.on('close', () => r.writableEnded || ctl.abort());
    try { const parts = []; let n = 0; for await (const c of q) { if ((n += c.length) > 40e6) return send(413, { code: 'prompt_too_large' }); parts.push(c); }
      const b = JSON.parse(Buffer.concat(parts)), t0 = Date.now(), secs = () => ((Date.now() - t0) / 1000).toFixed(1) + 's'; let first;
      if (b.stream) { r.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); r.flushHeaders(); q.socket.setNoDelay(true); }
      const text = await askClaude(b, ctl.signal, t => { first ??= secs(); if (b.stream) r.write(JSON.stringify({ t }) + '\n'); });
      note(`Claude replied in ${secs()}${b.stream ? `, first words in ${first}` : ''}`); if (b.stream) r.end(JSON.stringify({ text }) + '\n'); else send(200, { text }); }
    catch (e) { if (ctl.signal.aborted) return; note('Claude didn’t answer', e.code || e.message); const code = ['login', 'rate_limited'].includes(e.code) ? e.code : 'upstream_error'; if (r.headersSent) r.end(JSON.stringify({ code }) + '\n'); else send(500, { code }); }
    return;
  }
  if (q.method === 'POST' && url === '/api/warm') { if (!ORIGINS.includes(q.headers.origin)) return send(403, {}); warm(); return send(200, {}); }
  if (q.method === 'GET' && url === '/api/voice') return send(200, { ...voice, ears });
  if (q.method === 'POST' && url === '/api/hear') { /* raw 16-bit, 16 kHz mic audio in, words out */
    if (!ORIGINS.includes(q.headers.origin)) return send(403, {});
    try { const parts = []; let n = 0; for await (const c of q) { if ((n += c.length) > 4e6) return send(413, {}); parts.push(c); } const all = Buffer.concat(parts), a = await listen(new Uint8Array(all), q.url.includes('reset'), q.url.includes('flush')); for (const l of a.lines) note('Heard', l); send(200, { talking: a.talking, lines: a.lines }); }
    catch (e) { console.error('Listening:', e.message); send(503, {}); } return;
  }
  if (q.method === 'POST' && url === '/api/page') { /* read a case study link */
    if (!ORIGINS.includes(q.headers.origin)) return send(403, {}); let t = ''; for await (const c of q) if ((t += c).length > 3000) return send(413, {});
    note('Reading your case study page'); try { const p = await readPage(t); note(`Read ${p.text.split(/\s+/).length} words and ${p.shots.length} screens`); send(200, p); } catch (e) { note('Couldn’t read the page', e.code || e.message); send(422, { code: e.code || 'page_failed' }); } return;
  }
  if (q.method === 'POST' && url === '/api/note') { if (!ORIGINS.includes(q.headers.origin)) return send(403, {}); let t = ''; for await (const c of q) if ((t += c).length > 400) return send(413, {}); note(t.replace(/[^\p{L}\p{N} .,’'-]/gu, '')); return send(200, {}); }
  if (q.method === 'POST' && url === '/api/voice') {
    if (!ORIGINS.includes(q.headers.origin)) return send(403, {});
    try { const parts = []; let n = 0; for await (const c of q) { if ((n += c.length) > 2e4) return send(413, {}); parts.push(c); } const b = JSON.parse(Buffer.concat(parts));
      if (voice.state !== 'ready') return send(409, {}); const wav = await speech(b); b.prep ? send(200, {}) : send(200, wav, 'audio/wav'); } catch (e) { console.error('Voice:', e.message); send(500, {}); }
    return;
  }
  if (url.startsWith('/api/meet/')) {
    try { let body; if (q.method === 'POST') { if (![...ORIGINS, EXT].includes(q.headers.origin)) return send(403, {}); const parts = []; let n = 0; for await (const c of q) { if ((n += c.length) > 40e6) return send(413, {}); parts.push(c); } body = JSON.parse(Buffer.concat(parts) || '{}'); }
      const a = await meetApi(url, q, r, body); if (a) send(...a); } catch { send(400, {}); }
    return;
  }
  const f = Object.hasOwn(FILES, url) && FILES[url]; if (q.method !== 'GET' || !f) return send(404, { code: 'not_found' });
  try { send(200, await readFile(path.join(DIR, f)), TYPE[f.split('.').pop()]); } catch { send(404, { code: 'not_found' }); }
}).on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Interview coach may already be open at ${ORIGINS[0]}` : e.message); process.exit(1); })
  .listen(PORT, '127.0.0.1', () => {
    console.log(`Interview coach is running at ${ORIGINS[0]}\nUse Chrome or Edge for voice. Ctrl+C stops it.`); if (!process.env.NO_VOICE) startVoice(DIR);
    if (!cli) console.log('\nClaude Code was not found. Install it with:  npm install -g @anthropic-ai/claude-code\nThen run  claude  once to sign in, and start this again.');
    if (!process.env.NO_OPEN) { const [c, a] = process.platform === 'darwin' ? ['open', [ORIGINS[0]]] : WIN ? ['cmd', ['/c', 'start', ORIGINS[0]]] : ['xdg-open', [ORIGINS[0]]]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); }
  });
