// Runs Interview coach on this computer: node server.mjs
// Serves the page on 127.0.0.1 only, and answers its questions with your Claude Code login.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url)), PORT = +process.env.PORT || 4321, WIN = process.platform === 'win32';
const FILES = { '/': 'index.html', ...Object.fromEntries(['index.html', 'style.css', 'app.js', 'avatar.js', 'prompts.js', 'pdf.min.js', 'pdf.worker.min.js', 'nora.jpg'].map(f => ['/' + f, f])) };
const TYPE = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg' };
const MODEL = { quick: 'haiku', default: 'sonnet', complex: 'opus' };
const cli = spawnSync('claude', ['--version'], { shell: WIN }).status === 0;
const ORIGINS = [`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`];

function askClaude({ input, images = [], tier }, signal) {
  const turns = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
  const text = turns.length === 1 ? turns[0].content
    : turns[0].content + '\n\n<conversation>\n' + turns.slice(1).map(t => `${t.role === 'assistant' ? 'You' : 'Them'}: ${t.content}`).join('\n\n') + '\n</conversation>\n\nWrite only your next line, without a name in front.';
  const msg = { type: 'user', message: { role: 'user', content: [...images.map(data => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })), { type: 'text', text }] } };
  const none = WIN ? '""' : '';
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--model', MODEL[tier] || MODEL.default, '--tools', none, '--setting-sources', none, '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence',
    '--system-prompt', WIN ? '"Follow the instructions in the message exactly."' : 'Follow the instructions in the message exactly.'];
  return new Promise((ok, no) => {
    const p = spawn('claude', args, { cwd: tmpdir(), shell: WIN, signal }); let out = '', err = '';
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d); p.on('error', no); p.stdin.on('error', () => {});
    p.on('close', () => {
      const res = out.split('\n').map(l => { try { return JSON.parse(l); } catch { return null; } }).find(x => x?.type === 'result');
      if (res && !res.is_error && res.result) return ok(res.result);
      const why = String(res?.result || err || 'Claude Code gave no answer').slice(0, 400); console.error('Claude:', why);
      no(Object.assign(new Error(why), { code: /log ?in|auth|api key/i.test(why) ? 'login' : /limit/i.test(why) ? 'rate_limited' : 'upstream_error' }));
    });
    p.stdin.end(JSON.stringify(msg) + '\n');
  });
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
      send(200, { text: await askClaude(JSON.parse(Buffer.concat(parts)), ctl.signal) }); }
    catch (e) { if (!ctl.signal.aborted) send(500, { code: ['login', 'rate_limited'].includes(e.code) ? e.code : 'upstream_error' }); }
    return;
  }
  const f = Object.hasOwn(FILES, url) && FILES[url]; if (q.method !== 'GET' || !f) return send(404, { code: 'not_found' });
  try { send(200, await readFile(path.join(DIR, f)), TYPE[f.split('.').pop()]); } catch { send(404, { code: 'not_found' }); }
}).on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Interview coach may already be open at ${ORIGINS[0]}` : e.message); process.exit(1); })
  .listen(PORT, '127.0.0.1', () => {
    console.log(`Interview coach is running at ${ORIGINS[0]}\nUse Chrome or Edge for voice. Ctrl+C stops it.`);
    if (!cli) console.log('\nClaude Code was not found. Install it with:  npm install -g @anthropic-ai/claude-code\nThen run  claude  once to sign in, and start this again.');
    if (!process.env.NO_OPEN) { const [c, a] = process.platform === 'darwin' ? ['open', [ORIGINS[0]]] : WIN ? ['cmd', ['/c', 'start', ORIGINS[0]]] : ['xdg-open', [ORIGINS[0]]]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); }
  });
