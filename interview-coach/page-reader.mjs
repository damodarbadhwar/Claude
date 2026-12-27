// Opens a case study link in a hidden, signed-out Chrome on this computer and returns its text and pictures of it.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PLACES = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', path.join(process.env.HOME || '', 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  ...['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'].filter(k => process.env[k]).map(k => path.join(process.env[k], 'Google/Chrome/Application/chrome.exe')), '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const wait = ms => new Promise(r => setTimeout(r, ms)), fail = code => Object.assign(new Error(code), { code });

export function pageUrl(raw) {
  let u; try { u = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw.trim()) ? raw.trim() : 'https://' + raw.trim()); } catch { throw fail('bad_url'); }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || /^(127|10|0|169\.254|192\.168|172\.(1[6-9]|2\d|3[01]))\.|\.local$/.test(u.hostname)) throw fail('bad_url');
  return u.href;
}
export async function readPage(raw) {
  const url = pageUrl(raw), exe = PLACES.find(p => existsSync(p)); if (!exe) throw fail('no_chrome');
  const dir = await mkdtemp(path.join(tmpdir(), 'case-')), extra = (process.env.CHROME_ARGS || '').split(' ').filter(Boolean);
  const kid = spawn(exe, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', ...extra], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let id = 0, buf = Buffer.alloc(0), loaded, stop; const open = new Map(), done = new Promise(r => loaded = r), dead = new Promise((_, no) => stop = no); dead.catch(() => {});
  kid.on('error', () => stop(fail('no_chrome'))); kid.on('exit', () => stop(fail('page_failed'))); kid.stdio[3].on('error', () => {});
  kid.stdio[4].on('data', d => { buf = Buffer.concat([buf, d]); let i; while ((i = buf.indexOf(0)) >= 0) { const m = JSON.parse(buf.subarray(0, i)); buf = buf.subarray(i + 1); if (m.method === 'Page.loadEventFired') loaded(); const o = open.get(m.id); if (o) { open.delete(m.id); m.error ? o.no(fail('page_failed')) : o.ok(m.result); } } });
  const cmd = (method, params = {}, sessionId) => Promise.race([dead, new Promise((ok, no) => { open.set(++id, { ok, no }); kid.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); })]);
  const timer = setTimeout(() => stop(fail('page_slow')), 75000);
  try {
    const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await cmd('Target.attachToTarget', { targetId, flatten: true });
    const run = async expression => (await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s)).result?.value;
    await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, s); await cmd('Page.enable', {}, s);
    if ((await cmd('Page.navigate', { url }, s)).errorText) throw fail('page_failed');
    await Promise.race([done, wait(20000), dead]); await wait(2000);
    /* scroll through once so lazy pictures load */
    await run(`(async()=>{for(let y=0,n=0;y<document.documentElement.scrollHeight&&n<45;y+=700,n++){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,160))}scrollTo({top:0,behavior:'instant'});await new Promise(r=>setTimeout(r,500))})()`);
    const { title, text, height, code } = await run(`({code:performance.getEntriesByType('navigation')[0]?.responseStatus||0,title:document.title,text:document.body.innerText,height:Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)})`);
    if (code >= 400 || /^(just a moment|attention required|access denied|verify(ing)? you are human)/i.test(title)) throw fail(code === 404 ? 'page_missing' : 'page_blocked');
    const shots = [], H = 1500; for (let i = 0; i < Math.min(12, Math.ceil(height / H)); i++) shots.push((await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 78, captureBeyondViewport: true, clip: { x: 0, y: i * H, width: 1280, height: Math.min(H, height - i * H), scale: .85 } }, s)).data);
    return { url, title: String(title).slice(0, 200), text: String(text).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 30000), shots };
  } finally { clearTimeout(timer); kid.removeAllListeners('exit'); kid.kill(); await wait(150); await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {}); }
}
