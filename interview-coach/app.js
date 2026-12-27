{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const words = t => (t.match(/[\p{L}\p{N}'’-]+/gu) || []).length;
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const day = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const app = $('#app'), stage = $('#stage'), dlg = $('#dlg');
let toastT; const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 6500); };
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem('ic.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('ic.' + k) : localStorage.setItem('ic.' + k, JSON.stringify(v)); } catch {} } };

/* ---------- capabilities ---------- */
const use = async n => { try { return window.claude?.use ? await window.claude.use(n) : null; } catch { return null; } };
let A = agent();
let sample = null, tts = null, dict = null, imgLimit = 0, sampleP;
const errText = e => ({
  not_granted: 'Claude access is off for this page. Turn it on in the page’s Permissions menu, then try again.',
  sampling_disabled: 'Claude isn’t available on this account.', session_expired: 'You’ve been signed out. Sign in and try again.',
  rate_limited: 'You’ve hit a usage limit. Wait a little, then try again.', no_claude: `${A.name} can’t reach Claude Code. Check it’s installed, then restart the app.`, login: 'Claude Code isn’t signed in. Run “claude” in a terminal, sign in, then try again.',
}[e?.code] || 'Something went wrong reaching Claude. Try again.');
async function ask(input, opts = {}, json) {
  await sampleP; if (!sample) throw { code: 'no_claude' };
  return json ? sample.json(input, { cache: false, ...opts }) : (await sample(input, { cache: false, ...opts })).text;
}

/* ---------- storage: private db when signed in, this browser otherwise ---------- */
const DEF = { slot: 'c1', style: 'After I finish', nat: 'US', gender: 'Female', mood: 'Calm', judge: 'Relaxed', len: 20, role: 'Lead UX designer', jd: '', voice: 'airy', rate: '1', mute: false, view: 'video' };
const set = { ...DEF, ...ls.get('set', {}) };
if (set.mood === 'Roast') set.mood = 'Calm';
const saveSet = () => ls.set('set', set);
let col = null, docs = ls.get('docs', {});
async function openStore() {
  const [db, user] = await Promise.all([use('db'), use('user')]);
  if (!db || !user) return;
  try {
    const id = await user.id(); if (!id) return;
    const c = db.collection('data/users/' + id), snap = await c.get();
    const got = {}; snap.docs.forEach(d => got[d.id] = d.data());
    for (const [k, v] of Object.entries(docs)) if (!got[k] && v._local) { const { _local, ...x } = v; await c.doc(k).set(x); got[k] = x; }
    docs = got; col = c; ls.set('docs', docs);
  } catch (e) { console.warn('store', e); }
}
async function put(id, v) {
  docs[id] = col ? v : { ...v, _local: true }; ls.set('docs', docs);
  if (col) try { await col.doc(id).set(v); } catch { docs[id] = { ...v, _local: true }; ls.set('docs', docs); toast('Saved in this browser only. It will sync next time you open the page.'); }
}
async function drop(id) { delete docs[id]; ls.set('docs', docs); if (col) try { await col.doc(id).delete(); } catch { toast('Couldn’t delete it from your account. Try again.'); } }
const plan = () => set.roast ? { ...set, mood: 'Roast', judge: 'Critical', style: 'Interrupts', len: 5 } : set;
const manner = o => o.mood === 'Roast' ? `${agent(o).name}, roast mode` :  o.mood ? `${agent(o).name}, ${o.mood === 'Pressure' ? 'high pressure' : o.mood.toLowerCase()} and ${(o.judge || 'relaxed').toLowerCase()}` : `${agent(o).name}, ${String(o.tone || 'neutral').toLowerCase()}`;
const caseOf = id => docs[id] || { title: '', notes: '', deck: '' };
const caseText = c => [c.notes, c.page && `From the case study page ${c.url}\n${c.page}`, c.deck && `From the slides\n${c.deck}`].filter(Boolean).join('\n\n');
const caseName = id => caseOf(id).title || (id === 'c1' ? 'Case study 1' : 'Case study 2');
const sessions = () => Object.entries(docs).filter(([, d]) => d.kind === 'session' && d.report).map(([id, d]) => ({ id, ...d })).sort((a, b) => a.at - b.at);

/* PDF decks and a custom portrait stay in this browser */
const idb = (mode, fn) => new Promise((ok, no) => { const r = indexedDB.open('ic', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onerror = () => no(r.error);
  r.onsuccess = () => { const q = fn(r.result.transaction('f', mode).objectStore('f')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }; });
const fget = k => idb('readonly', s => s.get(k)).catch(() => null), fput = (k, v) => idb('readwrite', s => s.put(v, k)).catch(() => toast('This browser won’t keep the file. You’ll need to add it again next time.')), fdel = k => idb('readwrite', s => s.delete(k)).catch(() => {});

/* ---------- Google Meet: Nora's window is a puppet, this page is the brain ---------- */
const EXT = 'klgpimhknopmgljiidcgpcainlfmlajc'; let meetOn = false, pulse;
const post = async (u, b) => { const r = await fetch(u, { method: 'POST', body: JSON.stringify(b) }); if (!r.ok) throw { status: r.status }; return r.json(); };
const ext = m => new Promise(ok => { try { if (!window.chrome?.runtime?.sendMessage) return ok(null); chrome.runtime.sendMessage(EXT, m, a => { void chrome.runtime.lastError; ok(a || null); }); } catch { ok(null); } });
const DONE = /\b(that(?:['’]s| is) (?:it|the end|all|everything|my (?:case study|presentation))|i(?:['’]m| am) (?:done|finished)|end of (?:my|the) (?:presentation|case study)|(?:happy to take|do you have|any) (?:any )?questions)\b[^\p{L}]*(?:\p{L}+[^\p{L}]*){0,4}$/iu;
/* what the interviewer is asked to say next */
function stepOf(s) {
  const lastSaid = s.turns.at(-1)?.text || '', late = s.used > s.len * 60000 * 1.1;
  if (s.phase === 'close') return s.mood === 'Roast' || (s.asks || 0) >= 3 || (words(lastSaid) < 14 && !/\?/.test(lastSaid) && /\b(no|nope|nothing|all good|i(?:['’]m| am) (?:good|fine)|that(?:['’]s| is) (?:all|it)|not really|thank)/i.test(lastSaid)) ? 'bye' : 'askback';
  return s.q >= s.maxQ || (late && s.q > 1) ? 'close' : s.q === 0 ? 'first' : s.q + 1;
}
const askFor = (s, step, hum) => [{ role: 'user', content: Prompts.persona(s) }, ...s.turns.map(t => ({ role: t.who === 'nora' ? 'assistant' : 'user', content: t.text })), { role: 'user', content: Prompts.turn(s, step) + (hum ? ` [You already said "${hum}" out loud, so do not open with an acknowledgement.]` : ' [Open with a short spoken reaction of 2 to 6 words as its own sentence, about the specific thing they just said. Word it differently each time and never repeat an opener.]') }];
/* a reply that can be spoken sentence by sentence while Claude is still writing it */
const canStream = () => !!sample?.stream && !meetOn && !set.mute && !tts && nat.state === 'ready';
const tidyLine = t => t.replace(/[*_#`]/g, '');
function streamed(msgs) {
  const f = { key: JSON.stringify(msgs), ctl: new AbortController(), text: '', done: false, err: null, wake: [] }, poke = () => f.wake.splice(0).forEach(w => w());
  f.at = async i => { for (;;) { const p = lines(tidyLine(f.text).trim(), 5); if (f.done) return p[i]; if (p.length > i + 1) return p[i]; await new Promise(r => f.wake.push(r)); } };
  sample.stream(msgs, { signal: f.ctl.signal }, t => { f.text += t; poke(); }).then(t => { f.text = t; }, e => { f.err = e; }).finally(() => { f.done = true; poke(); }); return f;
}
const sayAs = () => ({ rate: pace(), nat: A.nat, gender: A.gender, voice: myVoice() });
let ahead = null, tries = 0;
function getAhead(said) {
  if (!canStream() || ahead?.said === said || tries > 7) return; ahead?.ctl.abort(); tries++;
  const s = { ...S, phase: S.phase === 'present' ? 'qa' : S.phase, turns: [...S.turns, { who: 'you', text: said }] }, f = ahead = streamed(askFor(s, stepOf(s), '')); f.said = said;
  f.at(0).then(t => { if (t && ahead === f && !f.err) fetch('/api/voice', { method: 'POST', body: JSON.stringify({ text: t, ...sayAs(), prep: 1 }) }).catch(() => {}); });
}
/* did they just speak to the interviewer? */
const ASKED = t => { const last = t.trim().split(/(?<=[.!?])\s+/).slice(-2).join(' '); return words(t) < 8 && /\b(hi|hello|hey|hear me|there|good (?:morning|afternoon|evening))\b/i.test(t) || new RegExp(`\\b${A.name}\\b`, 'i').test(last) || /\b(can|could|do|did|are|is|would|should|shall|may|what|how|why|which|where|when|does|have)\b[^.!?]*\b(you|your|i|we start|that make sense|that clear)\b[^.!]*\??$/i.test(last) && (/\?\s*$/.test(last) || !/[.!]\s*$/.test(last)); };
/* hands-free turns: she answers when you pause, and notices when you ask her something */
function listenTurns() {
  if (!free() || view !== 'call' || !S || !mic.on || mic.talking || thinking || checking || mic.turning) return;
  const gap = performance.now() - mic.last, said = (mic.buf + ' ' + mic.part).trim(), n = words(said); if (!n) return;
  const act = async f => { mic.turning = true; try { await f(); } finally { mic.turning = false; } };
  /* start on the answer as soon as they pause; if they carry on it is thrown away */
  const over = S.phase !== 'present' || DONE.test(said); if (over && gap > 200 && n > 2) getAhead(said);
  if (S.phase !== 'present') { if (gap > moodOf(S).gap * (/[.!?]["”’)]?$/.test(said) ? .6 : 1)) act(toggleMic); return; } /* a finished sentence needs a shorter wait */
  if (gap > 800 && DONE.test(said)) return act(donePresenting);
  if (n !== mic.weighed && (gap > 4500 || (gap > 700 && ASKED(said.slice(-400))))) return weigh(said, n);
  if (gap > 14000 && n !== S.nudged) { S.nudged = n; act(() => chime('Take your time. Say “I’m done” when you want my questions.')); }
}
/* say something while they keep the floor */
async function chime(text) { await mic.stop(); const { text: said, ms } = mic.take(); mic.weighed = 0; addYou(said, ms); S.turns.push({ who: 'nora', phase: S.phase, text }); saveDraft(); paint(); await speak(text); floor(); }
async function weigh(said, n) {
  const me = S; checking = true; mic.weighed = n; status('thinking');
  try {
    const r = await ask(Prompts.floor(S, script(S.turns), said), {}, true);
    if (S !== me || view !== 'call' || !mic.on) return;
    if (mic.talking || words((mic.buf + ' ' + mic.part).trim()) !== n) { mic.weighed = 0; return; } /* they carried on, so listen */
    if (r?.do === 'questions') { mic.turning = true; await donePresenting(); }
    else if (r?.do === 'answer' && r.say) { mic.turning = true; await chime(String(r.say).replace(/[*_#`]/g, '').slice(0, 500)); }
  } catch (e) { if (['no_claude', 'login', 'rate_limited'].includes(e.code)) toast(errText(e)); } finally { checking = false; mic.turning = false; if (S === me && mic.on) status('listening'); }
}
/* a quick human noise while she thinks, so you know she heard you */
const MURMUR = { Calm: ['Okay.', 'Right, okay.', 'Got it.'], Joyful: ['Oh, nice.', 'Ooh, okay.'], Impatient: ['Okay.', 'Right.'], Rude: ['Hmm.', 'Right.'], Pressure: ['Okay.', 'Hold on.'], Roast: ['Oh boy.', 'Wow. Okay.'] };
const floor = () => { paint(); if (free() && !held && view === 'call' && S && !thinking && !mic.on) mic.start(); };
let held = false; /* they muted themselves on purpose */
function beat() { if (!pulse) { pulse = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)']))); pulse.onmessage = listenTurns; } }
async function shareFace() { const p = await fget(picKey()), blob = p?.blob || await (await fetch(A.src)).blob();
  const image = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(blob); }); await post('/api/meet/scene', { image, pts: p?.pts || A.pts, mood: moodOf(plan()).face }); }
function leaveMeet() { meetOn = false; closeEar(); pulse?.terminate(); pulse = null; }
async function meetSetup() {
  const code = v => v.trim().match(/(?:meet\.google\.com\/)?([a-z]{3}-?[a-z]{4}-?[a-z]{3})(?:[/?#]|$)/i)?.[1].toLowerCase().replace(/-/g, '').replace(/^(...)(....)(...)$/, '$1-$2-$3');
  dlg.oncancel = null; let live = true; dlg.innerHTML = `<div class="form"><h2>Bring ${A.name} into Google Meet</h2><div id="ms"></div><div class="row between"><button class="link" id="mx">Cancel</button><button class="btn" id="mn"></button></div></div>`; dlg.showModal();
  $('#mx').onclick = () => dlg.close(); dlg.addEventListener('close', () => live = false, { once: true });
  const box = $('#ms'), btn = $('#mn'), has = await ext({ ping: 1 }); if (!live) return;
  if (!has || !has.incognito || has.v !== '1.2') {
    box.innerHTML = has?.incognito ? `<p>The extension needs a refresh to match this version of the coach.</p><ol class="howto"><li>Open <b>chrome://extensions</b>.</li><li>Press the round <b>reload</b> arrow on the Interview coach card.</li><li>Close ${A.her} old Meet window, then refresh this page.</li></ol>` : has ? `<p>Almost there. ${A.name} joins as a guest from an Incognito window, so allow the extension there.</p><ol class="howto"><li>Open <b>chrome://extensions</b> and choose Details on “Interview coach for Google Meet”.</li><li>Turn on <b>Allow in Incognito</b>.</li></ol>`
      : `<p>Add the extension to Chrome. You only do this once.</p><ol class="howto"><li>Open <b>chrome://extensions</b> and turn on <b>Developer mode</b>, top right.</li><li>Choose <b>Load unpacked</b> and pick the <b>interview-coach</b> folder.</li><li>Choose Details on “Interview coach for Google Meet” and turn on <b>Allow in Incognito</b>.</li></ol>`;
    btn.textContent = 'Check again'; btn.onclick = () => { live = false; dlg.close(); meetSetup(); }; return;
  }
  box.innerHTML = `<p>Start your meeting in Google Meet first, then paste its link.</p><label class="lab" for="ml" style="margin-top:16px">Meeting link</label><input type="text" id="ml" placeholder="meet.google.com/abc-defg-hij" autocomplete="off"><p class="soft sm" id="me" role="status" style="margin-top:8px">Use headphones if you can, so ${A.she} only hears you.</p>`;
  btn.textContent = `Open ${A.her} window`; $('#ml').focus();
  btn.onclick = async () => {
    const c = code($('#ml').value); if (!c) { $('#me').textContent = 'That doesn’t look like a Meet link. It ends in something like abc-defg-hij.'; return $('#ml').focus(); }
    btn.disabled = true;
    try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); } catch { btn.disabled = false; $('#me').textContent = `Allow the microphone for this page. It’s how ${A.name} hears you.`; return; }
    try { await shareFace(); } catch { btn.disabled = false; $('#me').textContent = 'Couldn’t reach the coach on this computer. Restart it and try again.'; return; }
    const o = await ext({ open: `https://meet.google.com/${c}?nora=1` }); btn.disabled = false; if (!o?.ok) { $('#me').textContent = `${A.Her} window didn’t open. Check the extension is on, then try again.`; return; }
    box.innerHTML = `<ol class="howto"><li>In ${A.her} window, type the name <b>${A.name} (AI)</b> and choose <b>Ask to join</b>.</li><li>In your own Meet window, <b>admit</b> ${A.them}.</li><li>That’s it. ${A.She} says hello a moment after ${A.she} joins. Just talk in your Meet.</li></ol><p class="soft sm">Leave ${A.her} window and this tab open. Present your slides in Meet as usual. Ask ${A.them} anything along the way, and say “I’m done” when you want ${A.her} questions.</p><p id="mw" role="status" style="margin-top:12px"></p>`;
    btn.textContent = `${A.She}’s in, start now`; let going = false;
    const go = () => { if (going) return; going = true; meetOn = true; dlg.close(); start(); };
    const ready = () => { const s = nat.ears?.state; if (['getting', 'loading'].includes(s)) { $('#mw').textContent = s === 'loading' ? 'Warming up the listening model…' : `Getting the listening model, ${nat.ears.pct}%. ${A.She}’ll start once it’s here. This happens once.`; return false; } return true; };
    (async () => { let seen = 0; while (live && !going) { await new Promise(r => setTimeout(r, 1000)); try { const s = await (await fetch('/api/meet/status')).json(); if (!live || going) return; seen = s.inCall ? seen + 1 : 0; if (ready()) { if (seen >= 2) go(); else $('#mw').textContent = s.here ? `Waiting for ${A.them} to be let in…` : `Connecting to ${A.her} window…`; } } catch {} } })();
    btn.onclick = async () => { if (!ready()) return; try { if (!(await (await fetch('/api/meet/status')).json()).here) throw 0; } catch { $('#mw').textContent = `${A.Her} window isn’t connected yet. Give it a few seconds, or reload it.`; return; }
      go(); };
  };
}

/* ---------- face and voice ---------- */
const face = window.face = new Portrait($('#face'));
const picKey = () => A.id === 'US-Female' ? 'portrait' : 'portrait-' + A.id; let shown = '';
async function loadFace() { const me = shown = A.id, a = A, p = await fget(picKey()); if (me !== shown) return; try { if (p) return await face.load(URL.createObjectURL(p.blob), p.pts); } catch {} await face.load(a.src, a.pts); }
/* o is the setup, the running interview or a saved one */
function meetAgent(o) { A = agent(o); face.mood = moodOf(o).face; $('#face').setAttribute('aria-label', `${A.full}, your interviewer`); if (A.id !== shown) loadFace(); }
const status = (mode, text = '') => { if (meetOn && mode !== stage.dataset.mode && mode !== 'speaking') post('/api/meet/mode', { mode }).catch(() => {}); face.mode = mode; stage.dataset.mode = mode; $('#status').textContent = text; };
const pace = () => Math.round(+set.rate * (view === 'call' ? moodOf(S).rate : view === 'practice' ? moodOf(plan()).rate : 1) * 100) / 100; /* back to normal once coaching starts */
/* natural voice made on this computer by server.mjs */
let nat = { state: 'off' }, earCtx; const ear = () => earCtx ??= new AudioContext();
const NATURAL = { Female: [['heart', 'Heart'], ['bella', 'Bella'], ['sarah', 'Sarah']], Male: [['michael', 'Michael'], ['fenrir', 'Fenrir'], ['puck', 'Puck']] }, HINDI = { Female: [['alpha', 'Alpha, Hindi speaker'], ['beta', 'Beta, Hindi speaker']], Male: [['omega', 'Omega, Hindi speaker'], ['psi', 'Psi, Hindi speaker']] };
const voicesFor = () => [...(A.nat === 'India' ? HINDI[A.gender] : []), ...NATURAL[A.gender].map(([k, l]) => [k, l + ', American'])];
const myVoice = () => set.natBy?.[A.id] || voicesFor()[0][0];
const sayWav = async b => { const r = await fetch('/api/voice', { method: 'POST', body: JSON.stringify(b) }); if (!r.ok) throw { status: r.status }; return r.arrayBuffer(); };
/* sentences, with very short ones joined to the next so they keep their rhythm */
const lines = (t, min = 22) => { const out = []; let cur = ''; for (const s of t.split(/(?<=[.!?…]["”’)]*)\s+/)) { cur = cur ? cur + ' ' + s : s; if (cur.length >= (out.length ? 45 : min)) { out.push(cur); cur = ''; } } if (cur) out.length && cur.length < 22 ? out[out.length - 1] += ' ' + cur : out.push(cur); return out; };
async function watchVoice() { if (window.claude) return; const was = nat.state; try { nat = await (await fetch('/api/voice')).json(); } catch { nat = { state: 'off' }; } if (view === 'practice') voiceRow(); if (was !== 'ready' && nat.state === 'ready' && $('#voice')) fillVoices(); if ([nat.state, nat.ears?.state].some(s => ['getting', 'loading'].includes(s))) setTimeout(watchVoice, 2000); }
function voiceRow() {
  const e = $('#vr'); if (!e) return; const s = nat.state;
  if (s === 'getting' || s === 'loading') return e.innerHTML = `<p class="soft sm" role="status">${s === 'loading' ? 'Warming up the natural voice…' : `Getting the natural voice, ${nat.pct}%. Until then you’ll hear this computer’s built-in one.`}</p>`;
  if (s !== 'ready') return e.innerHTML = ''; if ($('#vs')) return;
  e.innerHTML = `<label class="lab" for="vs">Voice</label><div class="row" style="flex-wrap:nowrap"><select id="vs">${voicesFor().map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button type="button" class="btn alt sml" id="vp">Listen</button></div>`;
  $('#vs').value = myVoice(); $('#vs').onchange = x => { set.natBy = { ...set.natBy, [A.id]: x.target.value }; saveSet(); }; $('#vp').onclick = () => speak(moodOf(plan()).hi(A.name) + ' Tell me about a decision you had to fight for.');
}
let speakId = 0, stopSpeak = () => {};
/* Resolves when the words are spoken, skipped or shown long enough to read */
async function speak(text, feed) {
  stopSpeak(); const me = ++speakId; let off = [];
  const finish = ms => { off.forEach(f => f()); if (me === speakId) { face.end(ms); status('idle'); stopSpeak = () => {}; } };
  if (meetOn) {
    status('thinking'); let iv, dead = false; stopSpeak = () => { dead = true; clearInterval(iv); post('/api/meet/stop', {}).catch(() => {}); finish(0); };
    try { const parts = lines(text), v = { rate: pace(), nat: A.nat, gender: A.gender, voice: myVoice() };
      for (let i = 0; i < parts.length && !dead; i++) {
        const { id, ms } = await post('/api/meet/say', { text: parts[i], ...v }); if (dead) { post('/api/meet/stop', {}).catch(() => {}); return; }
        if (nat.state === 'ready' && parts[i + 1]) post('/api/voice', { text: parts[i + 1], ...v, prep: 1 }).catch(() => {});
        const t0 = performance.now(); face.begin(parts[i]); face.msPer = ms / Math.max(1, face.tr.len); status('speaking'); iv = setInterval(() => face.seek(performance.now() - t0), 100);
        const d = await post('/api/meet/wait', { id, ms }); clearInterval(iv); if (dead) return; face.end(0);
        if (!d.ok) { if (view) toast(`${A.name}’s voice didn’t come through. Click once inside ${A.her} Meet window.`); break; } }
      finish(0); await new Promise(r => setTimeout(r, 700)); /* let the call catch up so the mic stays clear */ }
    catch (e) { clearInterval(iv); if (dead) return; finish(0); toast(e.status === 409 ? `${A.name} isn’t in the Meet window. Reopen it, then unmute here to carry on.` : `This computer couldn’t make ${A.her} voice. ${A.Her} words are in the captions here.`); }
    return;
  }
  if (!set.mute && tts) {
    status('thinking');
    const begin = () => { if (me === speakId && !face.live) { face.begin(text); status('speaking'); } };
    off = [tts.onState(e => e.state === 'speaking' && begin()), tts.onPosition(e => { begin(); face.seek(e.ms); })];
    stopSpeak = () => { tts.stop().catch(() => {}); finish(0); };
    try { const r = await tts.speak(text.slice(0, 2000), { voice: A.gender === 'Male' && set.voice === 'airy' ? 'rounded' : set.voice, rate: pace(), language: 'en' }); finish(r.playedMs); return; }
    catch (e) { finish(0);
      if (me !== speakId || e.code === 'stopped') return;
      if (['not_granted', 'unavailable'].includes(e.code)) { tts = null; ttsRefused = e.code === "not_granted"; toast('Voice is off here, so read along instead.'); } else if (e.code !== 'busy') toast('Voice dropped out for that line. It’s written below.');
      return; }
  }
  if (!set.mute && !tts && nat.state === 'ready') {
    status('thinking'); let dead = false, src, iv, wake; stopSpeak = () => { dead = true; clearInterval(iv); try { src?.stop(); } catch {} wake?.(); finish(0); };
    const parts = feed ? [] : lines(text), v = sayAs(), jobs = [], load = i => jobs[i] ??= (async () => { if (feed) parts[i] = await feed.at(i); if (!parts[i]) return 'end'; return sayWav({ text: parts[i], ...v }).then(b => ear().decodeAudioData(b)).catch(() => null); })();
    let spoke = false;
    for (let i = 0; ; i++) {
      const buf = await load(i); if (dead) return; if (!buf || buf === 'end') break; load(i + 1);
      const c = ear(); await Promise.race([c.resume(), new Promise(r => setTimeout(r, 400))]); if (dead) return; if (c.state !== 'running') break;
      src = c.createBufferSource(); src.buffer = buf; src.connect(c.destination); face.begin(parts[i]); face.msPer = buf.duration * 1000 / Math.max(1, face.tr.len); status('speaking');
      const t0 = c.currentTime; iv = setInterval(() => face.seek((c.currentTime - t0) * 1000), 100); spoke = true;
      await new Promise(r => { wake = r; src.onended = r; src.start(); }); clearInterval(iv); if (dead) return; face.end(0);
      if (feed || i < parts.length - 1) { await new Promise(r => { wake = r; setTimeout(r, 60 + Math.random() * 160); }); if (dead) return; }
    }
    finish(0); if (spoke) return; if (me !== speakId) return; if (feed) { while (!feed.done) await feed.at(99); text = tidyLine(feed.text).trim(); }
  }
  if (!set.mute && !ttsRefused && window.speechSynthesis?.getVoices().length) {
    const ss = speechSynthesis, u = new SpeechSynthesisUtterance(text); u.rate = pace();
    u.voice = sysVoice(); if (u.voice) u.lang = u.voice.lang;
    await new Promise(done => { let t0 = 0, iv, over = 0; const fin = () => { if (over++) return; clearInterval(iv); finish(t0 ? performance.now() - t0 : 0); done(); };
      u.onstart = () => { t0 = performance.now(); face.begin(text); status('speaking'); iv = setInterval(() => face.seek(performance.now() - t0), 100); };
      u.onend = u.onerror = fin; stopSpeak = () => { ss.cancel(); fin(); }; ss.cancel(); ss.speak(u); setTimeout(() => { if (!t0 && !over) { ss.cancel(); fin(); } }, 5000); });
    return;
  }
  /* no voice: mouth the words at reading pace */
  await new Promise(done => { const t0 = performance.now(); face.msPer = 60; face.begin(text); status('speaking');
    const iv = setInterval(() => { const t = performance.now() - t0; face.seek(t); if (t > face.tr.len * 60) fin(); }, 100);
    const fin = () => { clearInterval(iv); finish(0); done(); }; stopSpeak = fin; });
}
let ttsRefused = false;
const enVoices = () => (window.speechSynthesis?.getVoices() || []).filter(v => /^en/i.test(v.lang)).sort((a, b) => b.localService - a.localService);
const VOICE = { Female: /\b(ava|zoe|allison|samantha|susan|joelle|serena|karen|moira|isha|veena|sangeeta|aria|jenny|michelle|zira|heera|neerja|google us english)\b|female/i, Male: /\b(evan|nathan|tom|alex|aaron|rishi|daniel|guy|christopher|david|mark|ravi|prabhat)\b|\bmale/i };
const fits = v => (VOICE[A.gender].test(v.name) ? 8 : VOICE[A.gender === 'Male' ? 'Female' : 'Male'].test(v.name) ? -8 : 0) + (v.lang.replace('_', '-').toLowerCase() === (A.nat === 'India' ? 'en-in' : 'en-us') ? 4 : 0) + (/premium|natural/i.test(v.name) ? 2 : /enhanced/i.test(v.name) ? 1 : 0);
const sysVoice = () => { const v = enVoices(); return v.find(x => x.name === set.sysBy?.[A.id]) || v.map((x, i) => [fits(x), -i, x]).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0]?.[2] || null; };
function fillVoices() { if (nat.state === 'ready' && !tts && $('#voice')) { $('#voice').innerHTML = voicesFor().map(([k, l]) => `<option value="${k}">${l}</option>`).join(''); $('#voice').value = myVoice(); return; } if (tts || !$('#voice')) return; const v = enVoices(), pick = sysVoice(); if (!v.length) return; $('#voice').innerHTML = v.map(x => `<option value="${esc(x.name)}">${esc(x.name)}</option>`).join(''); $('#voice').value = pick.name; }
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => fillVoices();

/* ---------- hearing for Google Meet: mic audio goes to the speech model in server.mjs, and works while this tab is in the background ---------- */
let ear16 = null; const localEar = () => !window.claude && nat.ears?.state === 'ready';
const free = () => meetOn || localEar(); /* hands-free: no need to mute and unmute for each answer */
const tellTerm = t => { if (!window.claude) fetch('/api/note', { method: 'POST', body: t }).catch(() => {}); };
async function openEar() {
  if (ear16?.stream.active) return; const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const c = new AudioContext({ sampleRate: 16000 }), code = `registerProcessor('tap', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Int16Array(3200); this.n = 0; } process(i) { const x = i[0][0]; if (x) for (const v of x) { this.b[this.n++] = Math.max(-1, Math.min(1, v)) * 32767; if (this.n === 3200) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; } });`;
  await c.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); await c.resume();
  const tap = new AudioWorkletNode(c, 'tap'); c.createMediaStreamSource(stream).connect(tap); tap.connect(c.destination);
  ear16 = { stream, c, left: [], fresh: true, job: null }; tap.port.onmessage = e => { if (!mic.on || !mic.local) return; ear16.left.push(e.data); if (!ear16.job) sendEar(); };
}
function closeEar() { ear16?.stream.getTracks().forEach(t => t.stop()); ear16?.c.close(); ear16 = null; }
async function sendEar(flush) {
  const e = ear16; if (!e) return; while (e.job) await e.job;
  const body = new Blob(e.left), q = [e.fresh && 'reset', flush && 'flush'].filter(Boolean).join('&'); e.left = []; e.fresh = false;
  e.job = (async () => { try { const r = await fetch('/api/hear?' + q, { method: 'POST', body }); if (!r.ok) throw 0; const d = await r.json(); e.bad = 0;
    if (!flush) mic.talking = d.talking; if (d.talking) mic.last = performance.now(); else if (d.lines.length) mic.last = Math.max(mic.last, performance.now() - 600); for (const l of d.lines) mic.final(' ' + l); if (!d.lines.length && mic.on) mic.ui();
  } catch { if (++e.bad > 5 || !e.bad) { e.bad = 0; toast('Lost the connection to the listening model. Restart the coach in Terminal.'); } } })();
  await e.job; e.job = null; if (!flush && e.left.length && mic.on) sendEar();
}

/* ---------- microphone: Claude dictation first, browser speech as backup ---------- */
const mic = {
  on: false, buf: '', part: '', ms: 0, t0: 0, sr: null, ui() {}, ended() {},
  get can() { return !!(dict || localEar() || window.SpeechRecognition || window.webkitSpeechRecognition) && !this.dead; },
  begun() { this.on = true; this.last = performance.now(); this.t0 = performance.now(); this.ui(); },
  halt(reason) { if (!this.on) return; this.on = false; this.ms += performance.now() - this.t0; this.part = ''; this.ui(); if (reason) this.ended(reason); },
  /* must run directly inside a click or key press */
  start() {
    if (this.on || this.busy) return; stopSpeak();
    if (dict) { this.busy = true;
      return dict.start().then(() => { this.busy = false; if (dict.active()) this.begun(); }, e => { this.busy = false;
        if (e.code === 'unavailable') { dict = null; toast('Dictation isn’t available here. Tap the mic again to use your browser’s, or type.'); }
        else if (e.code === 'not_granted') { this.dead = true; toast('Microphone is blocked. Allow it in the page’s Permissions menu, or type your answers.'); }
        else if (e.code !== 'stopped' && e.code !== 'dismissed') toast('The mic didn’t start. Tap it again.'); this.ui(); }); }
    if (localEar()) { this.busy = true; return openEar().then(() => { this.busy = false; ear16.fresh = true; ear16.left = []; this.local = true; this.begun(); }, () => { this.busy = false; nat.ears = null; toast('Couldn’t open the microphone. Check Chrome is allowed to use it.'); this.ui(); }); }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return;
    const r = this.sr = new R(); r.continuous = r.interimResults = true; r.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-US';
    r.onresult = e => { this.last = performance.now(); let p = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) this.final(' ' + t.trim()); else p += t; } this.part = p; this.ui(); };
    r.onerror = e => { if (['not-allowed', 'audio-capture', 'service-not-allowed'].includes(e.error)) { this.dead = true; this.halt(); toast('Voice input isn’t available here. Type your answers instead.'); this.ui(); } };
    r.onend = () => { this.srEnd?.(); if (this.on && this.sr === r) try { r.start(); } catch { this.halt('upstream_error'); } };
    try { r.start(); this.begun(); } catch { toast('The mic didn’t start. Tap it again.'); }
  },
  final(t) { this.buf += t; this.ui(); this.heard?.(); },
  async stop() {
    if (!this.on) return;
    if (this.local) { this.halt(); this.talking = false; this.local = false; await sendEar(true); return; }
    if (this.sr) { const r = this.sr; this.halt(); await new Promise(ok => { this.srEnd = ok; r.stop(); setTimeout(ok, 1500); }); this.srEnd = null; this.sr = null; }
    else { this.stopping = true; try { await dict.stop(); } catch {} this.stopping = false; this.halt(); }
  },
  take() { const o = { text: this.buf.trim(), ms: Math.round(this.ms) }; this.buf = this.part = ''; this.ms = 0; return o; },
};
function wireDict() {
  dict.onPartial(e => { mic.part = e.text; mic.ui(); }); dict.onFinal(e => mic.final(e.text));
  dict.onState(e => { if (e.state === 'idle' && mic.on && !mic.stopping) mic.halt(e.reason); });
}

/* ---------- icons ---------- */
const svg = d => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', CAM = '<rect x="3" y="6.5" width="12" height="11" rx="2.5"/><path d="m15 10.5 6-3v9l-6-3"/>', OFF = '<path d="M4 3.5 20.5 20"/>';
const I = { mic: svg(MIC), micOff: svg(MIC + OFF), cam: svg(CAM), camOff: svg(CAM + OFF), cc: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10.5 10.3a2 2 0 1 0 0 3.4M17 10.3a2 2 0 1 0 0 3.4"/>'), set: svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12.3h5"/>'), x: svg('<path d="m6 6 12 12M18 6 6 18"/>'), l: svg('<path d="m14.5 6-6 6 6 6"/>'), r: svg('<path d="m9.5 6 6 6-6 6"/>'),
  end: '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true"><path d="M12 8.5c-3.6 0-6.9 1.1-9.3 3-.5.4-.6 1.1-.3 1.7l1.4 2.4c.4.6 1.1.9 1.8.6l2.5-1c.5-.2.9-.7.9-1.3v-1.6a13 13 0 0 1 6 0v1.6c0 .6.4 1.1.9 1.3l2.5 1c.7.3 1.4 0 1.8-.6l1.4-2.4c.3-.6.2-1.3-.3-1.7-2.4-1.9-5.7-3-9.3-3z"/></svg>' };

/* ---------- router ---------- */
let S = null, view = '';           /* S: the live interview, plain JSON */
function nav() {
  if (S && !S.done) return;
  const h = location.hash.slice(1); if (h === 'app') { app.tabIndex = -1; return app.focus(); } if (!fresh) stopSpeak(); if (mic.on) mic.stop().then(() => mic.take());
  mic.ended = () => {}; mic.heard = null;
  if (h === 'progress') progress(); else if (docs[h]?.report) report(h); else practice();
  $$('nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + (view === 'practice' ? 'practice' : 'progress')));
  scrollTo(0, 0); if (nav.ran) { const h1 = $('h1', app); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); } } nav.ran = 1;
}
addEventListener('hashchange', nav);
const go = h => location.hash === '#' + h ? nav() : location.hash = h;
const seat = (sel, cls) => { stage.className = 'stage ' + cls + (set.view === 'voice' && cls === 'tile' ? ' voice' : ''); $(sel).append(stage); };

/* ---------- practice ---------- */
const opts = (name, list, cls = '') => `<div class="opts ${cls}">${list.map(([v, l]) => `<label><input type="radio" name="${name}" value="${esc(v)}" ${String(set[name]) === String(v) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
function practice() {
  leaveMeet(); const P = plan(); meetAgent(P); view = 'practice'; $('#bar').hidden = false;
  const draft = ls.get('draft'), last = sessions().at(-1);
  app.innerHTML = `${draft?.turns?.some(t => t.who === 'you') ? `<div class="banner row between"><p><b>Unfinished interview</b> on ${esc(draft.caseTitle)}, ${mmss(draft.used)} in.</p><div class="row"><button class="btn sml" id="d-go">Resume</button><button class="btn alt sml" id="d-score">Score it</button><button class="link" id="d-no">Discard</button></div></div>` : ''}
  <div class="home"><div class="left"><div id="seat"></div>
    <div><h1>Present your work to ${A.name}</h1><p class="soft" style="margin-top:10px;max-width:56ch">${A.She}’s the hiring manager while you talk. When it ends ${A.she} turns coach: your score, what to fix, and how you compare with last time.</p></div>
    <div class="row"><button class="btn alt sml" id="portrait">Change ${A.her} photo</button>${last ? `<a class="link sm" style="padding:10px 0" href="#${last.id}">Last score ${last.report.overall}, ${day(last.at)}</a>` : ''}</div></div>
  <form class="card setup">
    <fieldset><legend>What are you presenting?</legend>${['c1', 'c2'].map(id => { const c = caseOf(id), n = words(caseText(c));
      return `<div class="case"><label><input type="radio" name="slot" value="${id}" ${set.slot === id ? 'checked' : ''}><b>${esc(caseName(id))}</b><span class="soft sm">${n ? `${c.pages ? c.pages + ' slides, ' : ''}${c.page ? 'web page, ' : ''}${A.name} has read ${n.toLocaleString()} words` : 'Nothing added yet'}</span></label><button type="button" data-edit="${id}" aria-label="${n ? 'Edit' : 'Add'} ${esc(caseName(id))}">${n ? 'Edit' : 'Add'}</button></div>`; }).join('')}</fieldset>
    ${set.roast ? '' : `<fieldset><legend>When does ${A.she} ask questions?</legend>${opts('style', [['After I finish', 'After I finish'], ['Interrupts', `${A.She} interrupts`]])}</fieldset>
`}
    <div class="pair"><fieldset><legend>Interviewer from</legend>${opts('nat', [['India', 'India'], ['US', 'US']])}</fieldset>
      <fieldset><legend>Gender</legend>${opts('gender', [['Female', 'Female'], ['Male', 'Male']])}</fieldset></div>
    <div id="vr"></div>
    ${set.roast ? '' : `<fieldset><legend>Temperament</legend>${opts('mood', Object.keys(MOODS).filter(k => k !== 'Roast').map(k => [k, k === 'Pressure' ? 'High pressure' : k]), 'wrap')}<p class="soft sm hint">${moodOf(set).line}</p></fieldset>
    <fieldset><legend>Assessment style</legend>${opts('judge', Object.keys(JUDGES).map(k => [k, k]))}<p class="soft sm hint">${judgeOf(set).line} Your score uses the same scale either way.</p></fieldset>
    <fieldset><legend>How long?</legend>${opts('len', [[10, '10 min'], [20, '20 min'], [30, '30 min']])}</fieldset>
    `}
    <label class="roast"><input type="checkbox" id="roast" role="switch" ${set.roast ? 'checked' : ''}><span><b>Roast mode</b><small>${set.roast ? `Five minutes, no mercy, and ${A.she} won’t let you finish. Say “mercy” to make it stop. It won’t count towards your progress.` : 'No mercy, no chance to defend yourself. Just for fun.'}</small></span><i aria-hidden="true"></i></label>
    <div><label class="lab" for="role">Role you’re going for</label><input type="text" id="role" value="${esc(set.role)}" maxlength="140"></div>
    <details ${set.jd ? 'open' : ''}><summary>Add the job description</summary><label class="lab sm" for="jd">Paste it here and ${A.she}’ll interview against it</label><textarea id="jd">${esc(set.jd)}</textarea></details>
    <button class="btn" id="start" type="submit">${set.roast ? 'Roast me' : 'Start interview'}</button>${window.claude || !/[?&]meet\b/.test(location.search) ? '' : '<button class="btn alt" id="meet-b" type="button">Use Google Meet</button>'}
  </form></div>`;
  seat('#seat', 'preview'); stopSpeak(); status('idle'); voiceRow();
  $$('.setup input[type=radio]').forEach(i => i.onchange = () => { set[i.name] = i.name === 'len' ? +i.value : i.value; saveSet(); if (['nat', 'gender', 'mood', 'judge'].includes(i.name)) { const y = scrollY; practice(); scrollTo(0, y); $(`.setup input[name=${i.name}]:checked`).focus({ preventScroll: true }); } });
  $('#roast').onchange = e => { set.roast = e.target.checked; saveSet(); const y = scrollY; practice(); scrollTo(0, y); $('#roast').focus({ preventScroll: true }); };
  $('#role').oninput = e => { set.role = e.target.value; saveSet(); }; $('#jd').oninput = e => { set.jd = e.target.value; saveSet(); };
  $$('[data-edit]').forEach(b => b.onclick = () => editCase(b.dataset.edit)); $('#portrait').onclick = editPortrait;
  if ($('#meet-b')) $('#meet-b').onclick = meetSetup;
  $('.setup').onsubmit = e => { e.preventDefault(); start(); };
  if ($('#d-go')) { $('#d-go').onclick = () => { S = draft; call(true); }; $('#d-score').onclick = () => { S = draft; finish(); }; $('#d-no').onclick = () => { ls.set('draft', null); practice(); }; }
}

/* ---------- case study editor ---------- */
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
const openPdf = async blob => pdfjsLib.getDocument({ data: await blob.arrayBuffer() }).promise;
async function pageCanvas(pdf, n, maxW, maxH) { const pg = await pdf.getPage(n), v = pg.getViewport({ scale: 1 }), k = Math.min(maxW / v.width, maxH / v.height), vp = pg.getViewport({ scale: k });
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; return c; }
async function readDeck(pdf, say, signal) {
  const total = Math.min(pdf.numPages, 60); let out = '';
  for (let i = 1; i <= total; i++) { const t = await (await pdf.getPage(i)).getTextContent(); out += `Slide ${i}: ${t.items.map(x => x.str).join(' ').replace(/\s+/g, ' ').trim()}\n`; }
  await sampleP;
  if (!sample || !imgLimit) return out;
  const step = Math.min(imgLimit, 6), notes = [], upto = Math.min(total, 36);
  for (let a = 1; a <= upto; a += step) { const b = Math.min(upto, a + step - 1); say(`${A.name} is looking at slides ${a} to ${b} of ${upto}…`); const blobs = [];
    for (let i = a; i <= b; i++) { const c = await pageCanvas(pdf, i, 1400, 1400); blobs.push(await new Promise(r => c.toBlob(r, 'image/jpeg', .85))); }
    try { notes.push((await sample(Prompts.slides(a, b), { images: blobs, signal })).text); } catch (e) { if (e.code === 'cancelled') throw e; toast(errText(e) + ` ${A.She} only has the text of the slides for now.`); return out; } }
  return notes.join('\n') + (total > upto ? '\n' + out.split('\n').slice(upto).join('\n') : '');
}
function editCase(id) {
  const c = { ...caseOf(id) }; let ctl, file = null, busy = false;
  dlg.innerHTML = `<form class="form" method="dialog"><h2>${esc(caseName(id))}</h2>
    <div><label class="lab" for="ct">Title</label><input type="text" id="ct" maxlength="120" value="${esc(c.title)}" placeholder="Checkout redesign for hosts"></div>
    ${window.claude ? '' : `<div><label class="lab" for="cu">Case study link</label><div class="row" style="flex-wrap:nowrap"><input type="text" inputmode="url" id="cu" autocomplete="off" maxlength="2000" value="${esc(c.url)}" placeholder="yourportfolio.com/checkout-redesign"><button type="button" class="btn alt sml" style="white-space:nowrap;flex:none" id="cr">${c.page ? 'Read again' : 'Read page'}</button></div><p class="soft sm hint" id="cus" role="status">${c.page ? `${A.name} has read ${words(c.page).toLocaleString()} words from this page.` : 'It has to be public. For a password-protected page, use a PDF.'}</p></div>`}
    <div><label class="drop"><input type="file" id="cf" accept="application/pdf"><b id="cfn">${c.pages ? `Deck added, ${c.pages} slides. Choose another PDF to replace it` : 'Choose your deck as a PDF'}</b><br><span class="soft sm" id="cfs">You’ll flip through it on the call. Figma: File, Export frames to PDF.</span></label></div>
    <div><label class="lab" for="cn">Notes or script</label><textarea id="cn" placeholder="Problem, your role, key decisions, results, anything the deck doesn’t say">${esc(c.notes)}</textarea></div>
    <p class="soft sm">The PDF stays in this browser. Claude reads the page, slides and notes so ${A.name} can ask about them.</p>
    <div class="row between"><button type="button" class="link" id="cx">Cancel</button><button type="submit" class="btn" id="cs">Save</button></div></form>`;
  dlg.showModal();
  const say = t => { const e = $('#cfs', dlg); if (e) e.textContent = t; };
  const tidy = u => u.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
  const readLink = async () => {
    const u = $('#cu').value.trim(), at = t => { const e = $('#cus', dlg); if (e) e.textContent = t; }; if (!u) { at('Paste a link first.'); return false; }
    busy = true; $('#cs').disabled = $('#cr').disabled = true; ctl = new AbortController(); at('Opening the page…');
    try {
      let r; try { r = await fetch('/api/page', { method: 'POST', body: u, signal: ctl.signal }); } catch { throw { code: ctl.signal.aborted ? 'cancelled' : 'offline' }; }
      const p = await r.json(); if (!r.ok) throw p; if (words(p.text) < 60) throw { code: 'thin' };
      let seen = ''; await sampleP; const step = Math.min(imgLimit, 6);
      if (sample && step) for (let a = 0; a < p.shots.length; a += step) { at(`${A.name} is looking at screens ${a + 1} to ${Math.min(p.shots.length, a + step)} of ${p.shots.length}…`);
        const images = p.shots.slice(a, a + step).map(b => new Blob([Uint8Array.from(atob(b), x => x.charCodeAt(0))], { type: 'image/jpeg' }));
        try { seen += (await sample(Prompts.page(a + 1, a + images.length, p.title), { images, signal: ctl.signal })).text + '\n'; } catch (e) { if (e.code === 'cancelled') throw e; toast(errText(e) + ` ${A.She} only has the text of the page for now.`); break; } }
      c.url = p.url; c.page = `${p.text}${seen ? '\n\nWhat the pictures on the page show:\n' + seen : ''}`.slice(0, 45000); if (!$('#ct').value) $('#ct').value = p.title.slice(0, 120); $('#cu').value = p.url;
      at(`Done. ${A.name} has read ${words(p.text).toLocaleString()} words${seen ? ` and looked at ${p.shots.length} screens` : ''}.`); return true;
    } catch (e) { if (e.code !== 'cancelled') at({ bad_url: 'That doesn’t look like a public web link.', thin: 'There’s almost no text on that page. It may need a password, so try a PDF.', no_chrome: 'Reading links needs Google Chrome installed on this computer.', page_missing: 'There’s no page at that link. Check it and try again.', page_blocked: 'That site blocks automatic readers. Use a PDF, or paste the text into notes.', page_slow: 'That page took too long to load. Try again, or use a PDF.', offline: 'Couldn’t reach the coach. Restart it in Terminal.' }[e.code] || 'That page wouldn’t open. Check the link, or use a PDF.'); return false; }
    finally { busy = false; if ($('#cs')) $('#cs').disabled = false; if ($('#cr')) $('#cr').disabled = false; }
  };
  if ($('#cr')) { $('#cr').onclick = readLink; $('#cu').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (!busy) readLink(); } }; }
  $('#cx').onclick = () => { ctl?.abort(); dlg.close(); };
  $('#cf').onchange = async e => { const f = e.target.files[0]; if (!f) return; busy = true; $('#cs').disabled = true; ctl = new AbortController(); say('Opening the PDF…');
    try { const pdf = await openPdf(f); $('#cfn').textContent = `${f.name}, ${pdf.numPages} slides`; c.deck = await readDeck(pdf, say, ctl.signal); c.pages = pdf.numPages; file = f; say(`Done. ${A.name} has read your slides.`);
      if (!$('#ct').value) $('#ct').value = f.name.replace(/\.pdf$/i, '').slice(0, 120); }
    catch (x) { if (x.code !== 'cancelled') say('That PDF wouldn’t open. Export it again without a password and retry.'); }
    busy = false; if ($('#cs')) $('#cs').disabled = false; };
  dlg.oncancel = () => ctl?.abort();
  $('form', dlg).onsubmit = async e => { e.preventDefault(); if (busy) return; const u = $('#cu')?.value || ''; if (!u.trim()) { c.url = c.page = ''; } else if (!c.page || tidy(u) !== tidy(c.url || '')) { if (!await readLink()) return; } if (file) await fput('deck-' + id, file);
    await put(id, { kind: 'case', title: $('#ct').value.trim(), notes: $('#cn').value.slice(0, 40000), deck: (c.deck || '').slice(0, 60000), pages: c.pages || 0, url: c.url || '', page: c.page || '' }); set.slot = id; saveSet(); dlg.close(); practice(); };
}

/* ---------- portrait ---------- */
function editPortrait() {
  const ask4 = ['the centre of the eye on the left', 'the centre of the eye on the right', 'the left corner of the mouth', 'the right corner of the mouth']; let blob = null, pts = [];
  dlg.innerHTML = `<div class="form"><h2>Change ${A.her} photo</h2><p>Use a front-facing portrait with the eyes open and mouth closed. An AI-generated face or your own photo works. Don’t use someone else without their OK.</p>
    <label class="drop"><input type="file" id="pf" accept="image/*"><b>Choose a photo</b></label><p id="ph" class="lab" hidden></p><div class="mark" id="pm" hidden></div>
    <div class="row between"><button class="link" id="pr">Use the original picture</button><div class="row"><button class="btn alt sml" id="px">Cancel</button><button class="btn sml" id="ps" disabled>Use photo</button></div></div></div>`;
  dlg.showModal(); const hint = () => { $('#ph').hidden = false; $('#ph').textContent = pts.length < 4 ? `Tap ${ask4[pts.length]}.` : 'All set. Tap the photo to start over.'; $('#ps').disabled = pts.length < 4; };
  $('#pf').onchange = e => { blob = e.target.files[0]; if (!blob) return; pts = []; $('#pm').innerHTML = '<img alt="Your chosen portrait">'; $('#pm img').src = URL.createObjectURL(blob); $('#pm').hidden = false; hint(); };
  $('#pm').onclick = e => { const r = $('#pm').getBoundingClientRect(); if (pts.length === 4) { pts = []; $$('#pm i').forEach(i => i.remove()); } const p = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; pts.push(p);
    const i = document.createElement('i'); i.style.left = p[0] * 100 + '%'; i.style.top = p[1] * 100 + '%'; $('#pm').append(i); hint(); };
  $('#px').onclick = () => dlg.close(); $('#pr').onclick = async () => { await fdel(picKey()); await loadFace(); dlg.close(); };
  $('#ps').onclick = async () => { await fput(picKey(), { blob, pts }); await loadFace(); dlg.close(); };
}

/* ---------- the call ---------- */
const PH = [['present', 'Present'], ['qa', 'Questions'], ['close', 'Your turn to ask']];
let pdf = null, slideN = 1, clock, tick, cutAt = 0, checking = false, thinking = null;
const saveDraft = () => S && ls.set('draft', S);
function start() {
  const c = caseOf(set.slot), P = plan();
  S = { at: Date.now(), slot: set.slot, caseTitle: caseName(set.slot), caseText: caseText(c), style: P.style, nat: P.nat, gender: P.gender, mood: P.mood, judge: P.judge, len: P.len, role: set.role, jd: set.jd,
    maxQ: { 5: 6, 10: 4, 20: 7, 30: 10 }[P.len], phase: 'present', q: 0, cuts: 0, used: 0, turns: [] };
  const title = c.title ? `your case study, ${c.title}` : 'your case study';
  S.turns.push({ who: 'nora', phase: 'present', text: `${moodOf(S).hi(A.name)} We’ve got about ${S.len} minutes. Walk me through ${title}. ${roasting() ? 'Try to finish a sentence.' : S.style === 'Interrupts' ? 'I’ll jump in when something catches my ear.' : 'I’ll hold my questions until you’re done.'} Start whenever you’re ready.` });
  call();
}
async function call(resumed) {
  if (!window.claude) fetch('/api/warm', { method: 'POST' }).catch(() => {});
  meetAgent(S); view = 'call'; held = false; beat(); tellTerm(meetOn ? 'Interview started in Google Meet' : 'Interview started'); $('#bar').hidden = true; pdf = null; slideN = 1; checking = false;
  const blob = await fget('deck-' + S.slot); if (blob) try { pdf = await openPdf(blob); } catch {}
  app.innerHTML = `<div class="meet ${pdf ? 'sharing' : ''}">
    <header class="top-strip"><ol class="steps">${PH.map(p => `<li data-p="${p[0]}">${p[1]}</li>`).join('')}</ol><div id="acts"></div></header>
    <div class="room"><div class="tiles">
        ${pdf ? `<section class="slide" aria-label="Your slides"><div id="slide"></div><div class="flip"><button class="rb" id="s-p" aria-label="Previous slide">${I.l}</button><span id="s-n"></span><button class="rb" id="s-x" aria-label="Next slide">${I.r}</button></div></section>` : ''}
        <div class="people"><div id="seat"><span class="name">${A.full}</span></div><div id="you" class="you"><video id="self" autoplay muted playsinline hidden></video><span class="ava" aria-hidden="true">You</span><span class="name">You</span><span class="muted">${I.micOff}</span></div></div>
        <div class="captions" id="caps"><p id="who"></p><p id="cap"></p></div></div>
      <aside class="panel" id="panel" hidden><div class="row between"><h2>In-call messages</h2><button class="rb" id="p-x" aria-label="Close messages">${I.x}</button></div><ul class="log" id="log"></ul><form class="say"><textarea id="ty" aria-label="Type instead of talking" placeholder="Type instead of talking"></textarea><button class="btn sml">Send</button></form></aside></div>
    <footer class="ctl"><p class="meta"><span id="time"></span><span class="ttl">${esc(S.caseTitle)}</span></p>
      <div class="btns"><button class="rb" id="mic"></button><button class="rb" id="cam" aria-label="Turn on camera" aria-pressed="false">${I.camOff}</button><button class="rb" id="cc" aria-label="Captions" aria-pressed="true">${I.cc}</button><button class="rb" id="more" aria-label="Voice settings" aria-expanded="false">${I.set}</button><button class="rb hang" id="end" aria-label="End interview">${I.end}</button></div>
      <div class="right"><button class="rb" id="chat-b" aria-label="In-call messages" aria-expanded="false">${I.chat}</button></div>
      <div id="menu" class="menu" hidden><label for="voice">${A.name}’s voice</label><select id="voice"><option value="airy">Airy</option><option value="buttery">Buttery</option><option value="glassy">Glassy</option><option value="rounded">Rounded</option></select>
        <label for="rate">Pace</label><select id="rate"><option value="0.9">Slower</option><option value="1">Normal</option><option value="1.12">Brisk</option></select>
        <label class="chk"><input type="checkbox" id="mute"> Text only, no voice</label><label class="chk"><input type="checkbox" id="vonly"> Hide ${A.her} video</label></div></footer></div>`;
  seat('#seat', 'tile'); wireCall();
  if (pdf) { $('#s-p').onclick = () => slide(-1); $('#s-x').onclick = () => slide(1); slide(0); }
  $('.say').onsubmit = async e => { e.preventDefault(); let t = $('#ty').value.trim(); if (!t || thinking) return; $('#ty').value = ''; stopSpeak(); if (mic.on) { await mic.stop(); t = (mic.take().text + ' ' + t).trim(); } S.phase === 'present' ? (roasting() && /\bmercy\b/i.test(t) ? mercy(t, 0) : (addYou(t, 0), floor())) : reply(t, 0); };
  clearInterval(clock); tick = performance.now(); clock = setInterval(() => { if (!S) return clearInterval(clock); const n = performance.now(); S.used += n - tick; tick = n; const e = $('#time'); if (e) { e.textContent = `${mmss(S.used)} / ${S.len}:00`; } }, 500);
  mic.take(); mic.ui = paint; mic.ended = micEnded; mic.heard = maybeCut;
  if (!mic.can) panel(true);
  paint(); saveDraft();
  const last = S.turns.filter(t => t.who === 'nora').at(-1);
  if (resumed && S.turns.at(-1).who === 'you' && S.phase !== 'present') next(); else { await speak(last.text); floor(); }
}
async function slide(d) { if (!pdf) return; slideN = Math.min(pdf.numPages, Math.max(1, slideN + d)); const n = slideN, c = await pageCanvas(pdf, n, 1920, 1080); if (n !== slideN || !$('#slide')) return; $('#slide').replaceChildren(c); $('#s-n').textContent = `${n} of ${pdf.numPages}`; $('#s-p').disabled = n === 1; $('#s-x').disabled = n === pdf.numPages; }
function paint() {
  if (view !== 'call' || !S || !$('#cap')) return;
  const nora = S.turns.filter(t => t.who === 'nora').at(-1), m = $('#mic'), present = S.phase === 'present', begun = S.turns.some(t => t.who === 'you');
  $$('.steps li').forEach((li, i) => { const at = PH.findIndex(p => p[0] === S.phase); li.className = i === at ? 'now' : i < at ? 'did' : ''; });
  m.disabled = !mic.can || !!thinking; if (m.dataset.on !== String(mic.on)) { m.dataset.on = mic.on; m.innerHTML = mic.on ? I.mic : I.micOff; }
  m.setAttribute('aria-label', mic.on ? 'Mute' : 'Unmute'); $('#you').classList.toggle('talk', mic.on);
  if (mic.on) status('listening'); else if (thinking) status('thinking'); else if (stage.dataset.mode === 'listening') status('idle');
  /* captions: whoever has the floor, then what to do next */
  const who = $('#who'), cap = $('#cap'), tip = t => { who.className = 'tip-line'; who.textContent = t; };
  if (mic.on) { who.className = ''; who.textContent = 'You'; const said = (mic.buf.trim() + ' ' + mic.part).trim(); cap.textContent = said.slice(-190) || `Go ahead, ${A.she}’s listening.`; if (!present) { const i = document.createElement('small'); i.textContent = free() ? `${A.She}’ll answer when you pause.` : 'Mute when you’ve finished answering.'; cap.append(i); } else if (free()) { const i = document.createElement('small'); i.textContent = `Ask ${A.them} anything, or say “I’m done” when you want ${A.her} questions.`; cap.append(i); } }
  else if (thinking) { who.className = ''; who.textContent = `${A.full}`; cap.innerHTML = `<span class="dots" role="status" aria-label="${A.name} is thinking"><i></i><i></i><i></i></span>`; }
  else { who.className = ''; who.textContent = `${A.full}`; cap.textContent = nora.text; const i = document.createElement('small'); i.textContent = held ? 'You’re muted. Unmute to talk.' : free() ? (S.phase === 'present' && begun ? `Carry on when ${A.she}’s finished.` : `${meetOn ? 'Talk in your Meet' : 'Just talk'} when ${A.she}’s finished.`) : !mic.can ? 'Type your answer in the messages panel.' : present ? begun ? 'You’re muted. Unmute to carry on presenting.' : 'Unmute or press Space to start presenting.' : 'Unmute or press Space to answer.'; cap.append(i); }
  const a = $('#acts'), want = thinking?.failed ? 'retry' : present && (begun || mic.buf.trim()) ? 'done' : '';
  if (a.dataset.w !== want) { a.dataset.w = want; a.innerHTML = want === 'done' ? '<button class="btn sml">I’m done presenting</button>' : want === 'retry' ? '<button class="btn sml">Try again</button>' : ''; if (want) $('button', a).onclick = want === 'done' ? donePresenting : () => next(); }
  const log = $('#log'); if (log.childElementCount !== S.turns.length) { log.innerHTML = S.turns.map(t => `<li><b>${t.who === 'nora' ? `${A.full}` : 'You'}</b><p>${esc(t.text)}</p></li>`).join(''); log.scrollTop = log.scrollHeight; }
}
/* camera is only a mirror: nothing is recorded or sent */
let camS = null;
const camOff = () => { camS?.getTracks().forEach(t => t.stop()); camS = null; const v = $('#self'), b = $('#cam'); if (v) { v.srcObject = null; v.hidden = true; } if (b) { b.innerHTML = I.camOff; b.setAttribute('aria-label', 'Turn on camera'); b.setAttribute('aria-pressed', false); } };
async function camToggle() {
  if (camS) return camOff(); const b = $('#cam'); b.disabled = true;
  try { const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280 } }); if (view !== 'call') return s.getTracks().forEach(t => t.stop()); camS = s; const v = $('#self'); v.srcObject = s; v.hidden = false; b.innerHTML = I.cam; b.setAttribute('aria-label', 'Turn off camera'); b.setAttribute('aria-pressed', true); }
  catch { toast('The camera isn’t available. Check your browser’s camera permission.'); } if (b.isConnected) b.disabled = false;
}
const panel = o => { $('#panel').hidden = !o; $('#chat-b').setAttribute('aria-expanded', o); };
const menu = o => { const m = $('#menu'); if (!m) return; m.hidden = !o; $('#more').setAttribute('aria-expanded', o); };
function wireCall() {
  $('#mic').onclick = toggleMic; $('#end').onclick = endCall; $('#cam').onclick = camToggle;
  $('#chat-b').onclick = () => { panel($('#panel').hidden); if (!$('#panel').hidden) $('#ty').focus(); }; $('#p-x').onclick = () => { panel(false); $('#chat-b').focus(); };
  const cc = on => { $('#caps').hidden = !on; $('#cc').setAttribute('aria-pressed', on); set.cc = on; saveSet(); }; $('#cc').onclick = () => cc($('#caps').hidden); cc(set.cc !== false);
  $('#more').onclick = () => { fillVoices(); menu($('#menu').hidden); };
  $('#voice').value = set.voice; $('#rate').value = set.rate; $('#mute').checked = set.mute; $('#vonly').checked = set.view === 'voice'; fillVoices();
  $('#voice').onchange = e => { if (tts) set.voice = e.target.value; else if (nat.state === 'ready') set.natBy = { ...set.natBy, [A.id]: e.target.value }; else set.sysBy = { ...set.sysBy, [A.id]: e.target.value }; saveSet(); }; $('#rate').onchange = e => { set.rate = e.target.value; saveSet(); tts?.setRate?.(pace()); };
  $('#mute').onchange = e => { set.mute = e.target.checked; saveSet(); if (set.mute) stopSpeak(); };
  $('#vonly').onchange = e => { set.view = e.target.checked ? 'voice' : 'video'; saveSet(); stage.classList.toggle('voice', e.target.checked); };
}
const addYou = (text, ms) => { if (text) S.turns.push({ who: 'you', phase: S.phase, text, ms }); saveDraft(); };
async function toggleMic(byHand) {
  if (view === 'report') return coachMic();
  if (view !== 'call' || thinking) return;
  if (!mic.on) { held = false; mic.start(); return; }
  if (byHand && free()) held = true;
  await mic.stop(); const { text, ms } = mic.take();
  if (S.phase === 'present') { addYou(text, ms); paint(); } else if (text) reply(text, ms); else { paint(); toast('I didn’t catch that. Unmute and try again.'); }
}
function micEnded(reason) {
  const { text, ms } = mic.take(); if (!S) return;
  if (S.phase === 'present') addYou(text, ms); else if (text) { mic.buf = text; mic.ms = ms; }
  paint(); toast({ hidden: 'The mic stopped because you left this tab. Unmute to carry on.', time_limit: 'The mic timed out. Unmute to carry on.', viewer_stopped: 'Mic paused. Unmute to carry on.' }[reason] || 'The mic dropped out. Unmute to carry on.');
}
async function donePresenting() { const b = $('#acts button'); if (b) b.disabled = true; await mic.stop(); const { text, ms } = mic.take(); addYou(text, ms); S.phase = 'qa'; cutAt = 0; next(); }
function reply(text, ms) { if (roasting() && /\bmercy\b/i.test(text)) return mercy(text, ms); addYou(text, ms); next(); }

/* Nora cuts in while you present */
const roasting = () => S?.mood === 'Roast';
/* the safe word ends a roast at once */
async function mercy(text, ms) {
  const me = S; thinking?.ctl?.abort(); thinking = null; stopSpeak(); await mic.stop(); mic.take(); if (S !== me) return; addYou(text, ms); S.phase = 'close';
  S.turns.push({ who: 'nora', phase: 'close', text: 'Alright, alright. Mercy granted, act over. You took that well. Let me tell you what I really think.' }); paint(); await speak(S.turns.at(-1).text); if (S === me && view === 'call') endRoast();
}
const endRoast = () => words(S.turns.filter(t => t.who === 'you').map(t => t.text).join(' ')) < 60 ? (clearInterval(clock), camOff(), ls.set('draft', null), S = null, go('practice')) : finish();
async function maybeCut() {
  if (roasting() && !mic.turning) {
    if (/\bmercy\b/i.test(mic.buf + ' ' + mic.part)) { const { text, ms } = { text: mic.buf || mic.part, ms: mic.ms }; mic.turning = true; try { await mercy(text, ms); } finally { mic.turning = false; } return; }
    if (S.phase === 'qa' && !thinking && mic.on && words(mic.buf) >= 22) { mic.turning = true; try { await toggleMic(); } finally { mic.turning = false; } return; }
  }
  if (!S || S.phase !== 'present' || S.style !== 'Interrupts' || checking || thinking || S.cuts >= { 5: 4, 10: 2, 20: 3, 30: 5 }[S.len] + (moodOf(S).cut < 100 ? 2 : 0)) return;
  const said = S.turns.filter(t => t.who === 'you').map(t => t.text).join(' ') + ' ' + mic.buf, n = words(said);
  if (n - cutAt < moodOf(S).cut) return;
  checking = true; cutAt = n; const me = S;
  try { const talk = S.turns.map(t => `${t.who === 'nora' ? `${A.name}` : 'Candidate'}: ${t.text}`).join('\n') + '\nCandidate: ' + mic.buf;
    const r = await ask(Prompts.interrupt(S, talk), {}, true);
    if (r?.interrupt === true && r.say && S === me && S.phase === 'present' && mic.on) {
      await mic.stop(); if (S !== me || S.phase !== 'present') return; const { text, ms } = mic.take(); addYou(text, ms); S.cuts++; S.turns.push({ who: 'nora', phase: 'present', text: String(r.say).slice(0, 600) }); saveDraft(); paint(); await speak(S.turns.at(-1).text); floor(); }
  } catch (e) { if (['not_granted', 'sampling_disabled', 'no_claude'].includes(e.code)) toast(errText(e)); } finally { checking = false; }
}

/* Nora's next line */
async function next() {
  const me = S, step = stepOf(S); if (S.phase === 'close') S.asks = (S.asks || 0) + 1; tries = 0;
  const ctl = thinking = { ctl: new AbortController() }; paint();
  const hum = meetOn && step !== 'bye' ? (l => l[S.turns.length % l.length])(MURMUR[S.mood] || MURMUR.Calm) : '';
  const hummed = hum ? speak(hum).then(() => { if (thinking === ctl) status('thinking'); }) : null;
  const msgs = askFor(S, step, hum); let f = ahead; ahead = null; if (f && (f.err || !canStream() || f.key !== JSON.stringify(msgs))) { f.ctl.abort(); f = null; }
  try {
    if (canStream()) {
      f ||= streamed(msgs); ctl.ctl.signal.addEventListener('abort', () => f.ctl.abort()); if (ctl.ctl.signal.aborted) f.ctl.abort();
      const first = await f.at(0); if (S !== me || thinking !== ctl) return; if (!first) throw f.err || { code: 'upstream_error' };
      if (step === 'close') S.phase = 'close'; else if (step !== 'bye') S.q++;
      const turn = { who: 'nora', phase: S.phase, text: first }; S.turns.push(turn); thinking = null; paint();
      const grow = (async () => { for (let i = 1; ; i++) { const p = await f.at(i); if (S !== me) return; turn.text = tidyLine(f.text).trim(); if (!p) break; turn.text = lines(turn.text, 5).slice(0, i + 1).join(' '); if (S.turns.at(-1) === turn) paint(); } saveDraft(); if (S.turns.at(-1) === turn) paint(); })();
      await speak(first, f); await grow; if (S !== me || S.turns.at(-1) !== turn) return; if (step === 'bye') finish(); else floor(); return;
    }
    const say = (await ask(msgs, { signal: ctl.ctl.signal })).replace(/[*_#`]/g, '').trim();
    await hummed; if (S !== me) return;
    if (step === 'close') S.phase = 'close'; else if (step !== 'bye') S.q++;
    S.turns.push({ who: 'nora', phase: S.phase, text: say }); thinking = null; saveDraft(); paint(); await speak(say); 
    if (S !== me) return; if (step === 'bye') finish(); else floor();
  } catch (e) { if (S !== me || e.code === 'cancelled') return; thinking = { failed: true }; status('idle'); paint(); $('#cap').textContent = errText(e); $('#caps').hidden = false; thinking = null; const a = $('#acts'); a.dataset.w = 'retry'; }
}
async function endCall() {
  if (view !== 'call') return; thinking?.ctl?.abort(); thinking = null; stopSpeak(); await mic.stop(); const { text, ms } = mic.take(); addYou(text, ms);
  const n = words(S.turns.filter(t => t.who === 'you').map(t => t.text).join(' '));
  dlg.innerHTML = `<div class="form"><h2>${n < 60 ? 'Leave this interview?' : 'End and get your score?'}</h2><p>${n < 60 ? `You haven’t said enough for ${A.name} to score it fairly.` : `${A.name} will switch to coach and go through how it went.`}</p><div class="row">${n < 60 ? '' : '<button class="btn sml" id="e-s">Get my score</button>'}<button class="btn alt sml" id="e-k">Keep going</button><button class="link" id="e-l">Leave without a score</button></div></div>`;
  dlg.oncancel = null; dlg.showModal(); paint();
  if ($('#e-s')) $('#e-s').onclick = () => { dlg.close(); finish(); }; $('#e-k').onclick = () => { dlg.close(); if (S.turns.at(-1).who === 'you' && S.phase !== 'present') next(); };
  $('#e-l').onclick = () => { dlg.close(); clearInterval(clock); camOff(); ls.set('draft', null); S = null; mic.ui = () => {}; go('practice'); };
}

/* ---------- scoring ---------- */
const FILL = /\b(um+|uh+|erm*|you know|sort of|kind of|basically|actually|literally|i mean)\b/gi;
function measure(turns) {
  const you = turns.filter(t => t.who === 'you'), spoken = you.filter(t => t.ms > 3000), w = spoken.reduce((a, t) => a + words(t.text), 0), ms = spoken.reduce((a, t) => a + t.ms, 0);
  const all = you.map(t => t.text).join(' '), ans = you.filter(t => t.phase === 'qa');
  return { present: you.filter(t => t.phase === 'present').reduce((a, t) => a + (t.ms || 0), 0), wpm: ms > 20000 ? Math.round(w / ms * 60000) : null, fillers: (all.match(FILL) || []).length, words: words(all), answers: ans.length, avgAnswer: ans.length ? Math.round(ans.reduce((a, t) => a + words(t.text), 0) / ans.length) : null };
}
const statHtml = m => [[m.present ? mmss(m.present) : null, 'presenting'], [m.wpm, 'words a minute'], [m.fillers, 'filler words caught'], [m.avgAnswer, 'words per answer']].filter(x => x[0] != null).map(x => `<div><b>${x[0]}</b><span class="soft sm">${x[1]}</span></div>`).join('');
const script = turns => turns.map(t => `${t.who === 'nora' ? `${A.name}` : 'Candidate'}: ${t.text}`).join('\n');
const norm = t => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function clean(r, turns) {
  const said = norm(turns.filter(t => t.who === 'you').map(t => t.text).join(' ')), q = s => { const n = norm(s); return n && said.includes(n) ? String(s).trim() : ''; }, str = (x, n = 900) => String(x ?? '').slice(0, n);
  const scores = {}; let a = 0, b = 0;
  for (const [k, , w] of RUBRIC) { const s = r?.scores?.[k], raw = s?.score == null ? null : +s.score, v = Number.isFinite(raw) ? Math.min(5, Math.max(1, Math.round(raw * 2) / 2)) : null; scores[k] = { score: v, why: str(s?.why, 400) }; if (v != null) { a += v * w; b += w; } }
  if (!b || !Array.isArray(r.improvements) || !r.improvements.length) throw { code: 'invalid_json' };
  return { overall: Math.round(a / b * 20), scores, hire: ['Strong yes', 'Yes', 'Not yet', 'No'].includes(r.hire) ? r.hire : 'Not yet', headline: str(r.headline, 300), progress: str(r.progress, 500), drill: str(r.drill, 700), spoken: str(r.spoken, 1900),
    burns: (Array.isArray(r.burns) ? r.burns : []).filter(b => norm(b) && norm(turns.filter(t => t.who === 'nora').map(t => t.text).join(' ')).includes(norm(b))).slice(0, 3).map(b => str(b, 400)), strengths: (r.strengths || []).slice(0, 3).map(x => ({ point: str(x.point, 400), quote: q(x.quote) })), improvements: r.improvements.slice(0, 3).map(x => ({ title: str(x.title, 160), what: str(x.what_happened), quote: q(x.quote), tip: str(x.try_this), say: str(x.say_it_like, 1500) })) };
}
async function finish() {
  clearInterval(clock); camOff(); stopSpeak(); thinking = null; meetAgent(S); face.mood = null; view = 'scoring'; $('#bar').hidden = true; const me = S; saveDraft();
  const m = measure(S.turns); mic.ui = () => {}; mic.heard = null;
  app.innerHTML = `<div class="top" style="margin-top:4vh"><div id="seat"></div><div style="display:grid;gap:20px"><h1>${A.name} is writing up your feedback</h1><p class="soft" id="w" role="status">This usually takes a minute or two.</p><div class="load" aria-hidden="true"></div><div class="stats">${statHtml(m)}</div><div class="row" id="wa"></div></div></div>`;
  closeEar(); seat('#seat', 'mini'); status('thinking', 'Coach');
  if (meetOn) speak('Give me a minute to write up my notes, then I’ll take you through how it went.').then(() => { if (view === 'scoring') status('thinking', 'Coach'); });
  const past = sessions().slice(-4).map(s => `${day(s.at)}, ${s.caseTitle}: ${s.report.overall}/100. ${RUBRIC.map(r => r[0] + ' ' + (s.report.scores[r[0]]?.score ?? 'n/a')).join(', ')}. Told to work on: ${s.report.improvements.map(i => i.title).join('; ')}. Drill: ${s.report.drill}`).join('\n');
  try {
    const raw = await ask(Prompts.report(S, script(S.turns), JSON.stringify(m), past), { modelTier: 'complex' }, true);
    if (S !== me) return; const rep = clean(raw, S.turns), id = 's' + S.at, { caseText, jd, ...keep } = S;
    await put(id, { kind: S.mood === 'Roast' ? 'roast' : 'session', ...keep, used: Math.round(S.used), done: true, report: rep, stats: m, chat: [] });
    ls.set('draft', null); S = null; fresh = id; go(id);
  } catch (e) { if (S !== me) return; status('idle'); $('.load').remove(); $('#w').textContent = e.code === 'invalid_json' ? 'The write-up came back incomplete. Your interview is safe, so try again.' : errText(e) + ' Your interview is safe.';
    $('#wa').innerHTML = '<button class="btn sml" id="w1">Try again</button><button class="link" id="w2">Back to practice</button>'; $('#w1').onclick = finish; $('#w2').onclick = () => { S = null; go('practice'); }; }
}
let fresh = null;

/* ---------- report ---------- */
let rid = null, coachBusy = false;
function report(id) {
  view = 'report'; rid = id; coachBusy = false; $('#bar').hidden = false;
  meetAgent(docs[id]); face.mood = null; const d = docs[id], r = d.report, all = sessions(), prev = all.filter(s => s.slot === d.slot && s.at < d.at).at(-1), diff = prev ? r.overall - prev.report.overall : null;
  app.innerHTML = `<div class="rep"><section class="top"><div><div id="seat"></div><div class="row" style="margin-top:14px"><button class="btn sml" id="hear">Hear it from ${A.name}</button></div></div>
    <div style="display:grid;gap:16px"><p class="soft">${esc(d.caseTitle)}, ${day(d.at)}, ${esc(manner(d))}</p><p class="big">${r.overall}<small>out of 100</small></p>
    <h1 style="font-size:clamp(23px,2.7vw,30px);line-height:1.25">${esc(r.headline)}</h1><p><b>Would ${A.she} hire you today?</b> ${esc(r.hire)}.${diff == null ? '' : ` ${diff > 0 ? `Up ${diff} points` : diff < 0 ? `Down ${-diff} points` : 'Level'} on your last run of this case study.`}</p>${r.progress ? `<p class="soft">${esc(r.progress)}</p>` : ''}<div class="stats">${statHtml(d.stats)}</div></div></section>
  ${r.burns?.length ? `<section class="card"><h2>Burns of the night</h2>${r.burns.map(b => `<blockquote>“${esc(b)}”</blockquote>`).join('')}<p class="soft sm" style="margin-top:16px">Roasts don’t count towards your progress.</p></section>` : ''}
  <section class="card"><h2 style="margin-bottom:22px">Fix these first</h2><div class="fix">${r.improvements.map(i => `<article><div><h3>${esc(i.title)}</h3><p style="margin-top:6px">${esc(i.what)}</p>${i.quote ? `<blockquote>“${esc(i.quote)}”</blockquote>` : ''}</div><div class="try"><b>Try this</b><p>${esc(i.tip)}</p>${i.say ? `<b style="margin-top:12px">Say it like this</b><p>${esc(i.say)}</p>` : ''}</div></article>`).join('')}</div></section>
  <section class="card"><h2>How each area scored</h2><p class="soft sm" style="margin:6px 0 20px">Out of 5, where 3 meets the bar for the role.${prev ? ' The tick mark is your previous run.' : ''}</p><div class="bars">${RUBRIC.map(([k, l]) => { const s = r.scores[k], p = prev?.report.scores[k]?.score; return `<div class="bar"><span>${l}</span><div class="tr">${s.score != null ? `<i style="width:${s.score * 20}%"></i>` : ''}${p != null ? `<u style="left:${p * 20}%" title="Previous run: ${p}"></u>` : ''}</div><b>${s.score ?? '–'}</b><p>${s.score == null ? 'Didn’t come up. ' : ''}${esc(s.why)}</p></div>`; }).join('')}</div></section>
  <section class="two"><div class="card"><h2>Keep doing</h2><ul class="plain">${r.strengths.map(s => `<li>${esc(s.point)}${s.quote ? `<blockquote>“${esc(s.quote)}”</blockquote>` : ''}</li>`).join('')}</ul></div><div class="card"><h2>Before next time</h2><p style="margin:14px 0 20px">${esc(r.drill)}</p><button class="btn sml" id="again">Practise again</button></div></section>
  <section class="card"><h2>Talk it through with ${A.name}</h2><p class="soft" style="margin:6px 0 14px">Ask why, push back, or rehearse an answer.</p><ul class="log" id="chat" aria-live="polite"></ul><p class="live" id="clive"></p><form class="say"><button type="button" class="mic btn alt" id="cm" aria-label="Talk to ${A.name}" style="padding:0;flex:none;margin:0">${I.mic}</button><textarea id="cq" aria-label="Message to ${A.name}" placeholder="How do I answer the metrics question?"></textarea><button class="btn sml">Send</button></form></section>
  <details class="card"><summary>Full transcript</summary><ul class="log">${d.turns.map(t => `<li><b>${t.who === 'nora' ? `${A.name}` : 'You'}</b><p>${esc(t.text)}</p></li>`).join('')}</ul></details></div>`;
  seat('#seat', 'mini'); status('idle'); mic.take();
  const h = $('#hear'); h.onclick = async () => { if (face.live || stage.dataset.mode !== 'idle') return stopSpeak(); h.textContent = 'Stop'; await speak(r.spoken); if (h.isConnected) h.textContent = `Hear it from ${A.name}`; };
  $('#again').onclick = () => { set.slot = d.slot; saveSet(); go('practice'); };
  const draw = () => { const c = $('#chat'); if (c) c.innerHTML = (docs[id].chat || []).map(t => `<li><b>${t.who === 'nora' ? `${A.name}` : 'You'}</b><p>${esc(t.text)}</p></li>`).join(''); }; draw();
  mic.ui = () => { const m = $('#cm'); if (!m) return; m.classList.toggle('on', mic.on); m.disabled = !mic.can || coachBusy; $('#clive').textContent = mic.on ? (mic.buf + mic.part).trim() || 'Listening. Tap the mic when you’re done.' : coachBusy ? `${A.name} is thinking…` : ''; if (mic.on) status('listening', 'Listening'); };
  mic.ended = () => { const t = mic.take(); $('#cq').value = t.text; mic.ui(); }; mic.ui(); $('#cm').onclick = () => coachMic();
  sendCoach = async text => { if (!text || coachBusy) return; stopSpeak(); coachBusy = true; const chat = [...(docs[id].chat || []), { who: 'you', text }]; docs[id] = { ...docs[id], chat }; draw(); status('thinking', 'Coach'); mic.ui();
    const c = caseOf(d.slot);
    try { const say = (await ask([{ role: 'user', content: Prompts.coach({ nat: d.nat, gender: d.gender, caseTitle: d.caseTitle, caseText: caseText(c) }, r, script(d.turns)) }, ...chat.map(t => ({ role: t.who === 'nora' ? 'assistant' : 'user', content: t.text }))])).replace(/[*_#`]/g, '').trim();
      const { _local, ...doc } = docs[id]; await put(id, { ...doc, chat: [...chat, { who: 'nora', text: say }] }); coachBusy = false; if (rid !== id || view !== 'report') return; draw(); mic.ui(); status('idle'); await speak(say); }
    catch (e) { coachBusy = false; docs[id] = { ...docs[id], chat: chat.slice(0, -1) }; if (rid !== id || view !== 'report') return; draw(); $('#cq').value = text; status('idle'); mic.ui(); toast(errText(e)); } };
  $('.say').onsubmit = e => { e.preventDefault(); const t = $('#cq').value.trim(); $('#cq').value = ''; sendCoach(t); };
  if (fresh === id) { fresh = null; h.textContent = 'Stop'; speak(r.spoken).then(() => { if (h.isConnected) h.textContent = `Hear it from ${A.name}`; }); }
}
let sendCoach = () => {};
async function coachMic() { if (coachBusy) return; if (!mic.on) return mic.start(); await mic.stop(); closeEar(); sendCoach(mic.take().text); }

/* ---------- progress ---------- */
let chartRO;
function progress() {
  view = 'progress'; $('#bar').hidden = false; document.body.append(stage); const all = sessions();
  if (!all.length) { app.innerHTML = `<div style="max-width:560px;padding:8vh 0;display:grid;gap:18px;justify-items:start"><h1>Your first score goes here</h1><p class="soft">Finish one interview and you’ll see how each area moves from run to run.</p><a class="btn" style="display:grid;place-items:center;text-decoration:none" href="#practice">Set up an interview</a></div>`; return; }
  const last = all.at(-1), first = all[0], best = Math.max(...all.map(s => s.report.overall)), n = all.length;
  const areas = RUBRIC.map(([k, l]) => { const v = all.map(s => s.report.scores[k]?.score).filter(x => x != null); return { l, now: v.at(-1), then: v.length > 1 ? v[0] : null }; }), weak = areas.filter(a => a.now != null).sort((a, b) => a.now - b.now)[0], slots = ['c1', 'c2'].filter(s => all.some(x => x.slot === s));
  const d = last.report.overall - first.report.overall;
  app.innerHTML = `<div class="rep"><section style="display:grid;gap:20px"><h1>${n < 2 ? `You’re starting from ${last.report.overall}` : d > 0 ? `Up ${d} points since you started` : d < 0 ? `Down ${-d} points since you started` : 'Level with where you started'}</h1><div class="stats"><div><b>${last.report.overall}</b><span class="soft sm">latest score</span></div><div><b>${best}</b><span class="soft sm">best</span></div><div><b>${n}</b><span class="soft sm">interview${n > 1 ? 's' : ''}</span></div>${weak ? `<div><b>${esc(weak.l)}</b><span class="soft sm">weakest area right now</span></div>` : ''}</div></section>
  <section class="card"><div class="row between" style="margin-bottom:20px"><h2>Overall score</h2><div class="key">${slots.length > 1 ? slots.map(s => `<span><i style="background:var(--s${s === 'c1' ? 1 : 2})"></i>${esc(caseName(s))}</span>`).join('') : ''}</div></div><div style="position:relative"><svg class="chart" role="img" aria-label="Overall score by interview. The same numbers are listed under All interviews."></svg><div class="tip" hidden></div></div></section>
  <section class="card"><h2>By area</h2><p class="soft sm" style="margin:6px 0 20px">Latest score out of 5.${n > 1 ? ' The tick mark is where you started.' : ''}</p><div class="bars">${areas.map(a => `<div class="bar"><span>${a.l}</span><div class="tr">${a.now != null ? `<i style="width:${a.now * 20}%"></i>` : ''}${a.then != null ? `<u style="left:${a.then * 20}%"></u>` : ''}</div><b>${a.now ?? '–'}</b></div>`).join('')}</div></section>
  <section class="card"><h2 style="margin-bottom:14px">All interviews</h2>${[...all].reverse().map(s => `<div class="sess"><b>${s.report.overall}</b><div><a href="#${s.id}" style="color:inherit;font-weight:600">${esc(s.caseTitle)}</a><p class="soft sm">${day(s.at)}, ${mmss(s.used)}, ${esc(manner(s))}. Work on: ${esc(s.report.improvements[0].title)}</p></div><button class="link sm" data-del="${s.id}" aria-label="Delete ${esc(s.caseTitle)}, ${day(s.at)}">Delete</button></div>`).join('')}</section></div>`;
  $$('[data-del]').forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really delete?'; return; } await drop(b.dataset.del); progress(); });
  const svg = $('svg.chart'), tip = $('.tip');
  const draw = () => { const W = svg.clientWidth, H = 280, L = 34, R = 18, T = 14, B = 30; if (!W) return; const x = i => n < 2 ? W / 2 : L + 12 + i * (W - L - R - 24) / (n - 1), y = v => T + (100 - v) / 100 * (H - T - B), every = Math.ceil(n / Math.max(2, Math.floor(W / 80)));
    svg.innerHTML = [0, 25, 50, 75, 100].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('') + slots.map(s => { const p = all.map((a, i) => [a, i]).filter(q => q[0].slot === s), c = `var(--s${s === 'c1' ? 1 : 2})`; return `<polyline fill="none" stroke="${c}" stroke-width="2" points="${p.map(q => x(q[1]) + ',' + y(q[0].report.overall)).join(' ')}"/>` + p.map(q => `<circle cx="${x(q[1])}" cy="${y(q[0].report.overall)}" r="5" fill="${c}" stroke="var(--card)" stroke-width="2"/>`).join(''); }).join('') + all.map((a, i) => i % every ? '' : `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${day(a.at)}</text>`).join('');
    svg.onpointermove = e => { const px = e.clientX - svg.getBoundingClientRect().left; let i = 0; all.forEach((_, j) => { if (Math.abs(x(j) - px) < Math.abs(x(i) - px)) i = j; }); const a = all[i]; tip.textContent = `${a.report.overall}, ${a.caseTitle}, ${day(a.at)}`; tip.hidden = false; tip.style.left = Math.min(W - 180, Math.max(0, x(i) - 90)) + 'px'; tip.style.top = Math.max(0, y(a.report.overall) - 60) + 'px'; }; svg.onpointerleave = () => tip.hidden = true; };
  chartRO?.disconnect(); chartRO = new ResizeObserver(draw); chartRO.observe(svg);
}

/* ---------- controls ---------- */
const showModal = dlg.showModal.bind(dlg); let opener; dlg.showModal = () => { opener = document.activeElement; showModal(); }; dlg.onclose = () => { if (opener?.isConnected) opener.focus(); };
addEventListener('pointerdown', e => { if ($('#menu') && !$('#menu').hidden && !e.target.closest('#menu,#more')) menu(false); });
addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#menu') && !$('#menu').hidden) { e.preventDefault(); return menu(false); }
  if (view !== 'call' || dlg.open || e.target.closest?.('input,textarea,select,summary') || e.repeat) return;
  if (e.code === 'Space' && !e.target.closest?.('button:not(#mic)')) { e.preventDefault(); toggleMic(true); }
  if (e.key === 'ArrowRight') slide(1); if (e.key === 'ArrowLeft') slide(-1);
});
addEventListener('keyup', e => { if (view === 'call' && e.code === 'Space' && e.target.id === 'mic') e.preventDefault(); });

/* ---------- boot ---------- */
/* running on your own computer: server.mjs answers with your Claude Code login */
async function localClaude() {
  if (window.claude) return null;
  try { if (!(await (await fetch('/api/info')).json()).ok) return null; } catch { return null; }
  const b64 = b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(b); });
  const fn = async (input, o = {}) => { let r; const images = await Promise.all([...(o.images || [])].map(b64));
    try { r = await fetch('/api/ask', { method: 'POST', signal: o.signal, body: JSON.stringify({ input, images, tier: o.modelTier }) }); } catch { throw { code: o.signal?.aborted ? 'cancelled' : 'no_claude' }; }
    const d = await r.json().catch(() => ({})); if (!r.ok) throw { code: d.code || 'upstream_error' }; return { text: d.text }; };
  fn.stream = async (input, o, on) => { let r, left = '', end; try { r = await fetch('/api/ask', { method: 'POST', signal: o.signal, body: JSON.stringify({ input, stream: true }) }); if (!r.ok) throw 0;
      const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); for (;;) { const { value, done } = await rd.read(); if (done) break; const a = (left + value).split('\n'); left = a.pop(); for (const l of a) { const x = JSON.parse(l); if (x.t) on(x.t); else end = x; } } }
    catch { throw { code: o.signal?.aborted ? 'cancelled' : 'no_claude' }; }
    if (!end?.text) throw { code: end?.code || 'upstream_error' }; return end.text; };
  fn.json = async (i, o) => { const { text } = await fn(i, o); try { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { throw { code: 'invalid_json' }; } };
  fn.limits = async () => ({ images: { maxCount: 6 } }); return fn;
}
sampleP = use('sample').then(async s => { sample = s || await localClaude(); imgLimit = (await sample?.limits?.().catch(() => null))?.images?.maxCount || 0; });
use('tts').then(t => { tts = t; t?.setRate?.(pace()); });
use('dictation').then(d => { dict = d; if (d) { wireDict(); mic.ui(); } });
loadFace(); nav(); watchVoice();
openStore().then(() => { if (!col) return; if (view === 'progress' || (view === 'practice' && !dlg.open && !document.activeElement?.closest?.('.setup')) || view === 'report') { if (view !== 'report' && !mic.on) nav(); } });
}
