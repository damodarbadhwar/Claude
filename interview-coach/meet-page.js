// Nora's camera and microphone. In her tab only, Meet receives a drawn face and a synthesised voice
// instead of this computer's devices. Every other Meet tab is left alone.
(() => {
  let on = new URLSearchParams(location.search).has('nora');
  try { if (on) sessionStorage.nora = '1'; else on = sessionStorage.nora === '1'; } catch {}
  if (!on || !navigator.mediaDevices) return;

  const W = 1280, H = 720, FPS = 24, md = navigator.mediaDevices;
  const gl = document.createElement('canvas'), out = document.createElement('canvas'), g = out.getContext('2d');
  gl.width = out.width = W; gl.height = out.height = H;
  const face = new Portrait(gl, { w: W, h: H });
  const ctx = new AudioContext(), voice = ctx.createMediaStreamDestination(), video = out.captureStream(FPS);

  let playing = null, mine = null, last = 0, cost = 0, ended = 0; // rest at least twice as long as a frame took, so a slow computer stays responsive
  const frame = () => {
    const now = performance.now(); if (now - last < 1000 / FPS - 6 || now - ended < cost * 2) return; last = now;
    if (playing) face.seek((ctx.currentTime - playing.t0) * 1000);
    if (face.img) { face.draw(now); g.drawImage(gl, 0, 0); } else { g.fillStyle = '#3c4043'; g.fillRect(0, 0, W, H); }
    const stuck = ctx.state !== 'running' ? 'Click once in my window so I can talk' : playing && mine && !mine.enabled ? 'I’m muted. Unmute me in my window' : '';
    const note = stuck || 'AI interviewer' + ({ listening: ', listening', thinking: ', thinking', speaking: ', speaking' }[playing ? 'speaking' : face.mode] || '');
    g.font = '600 23px system-ui,sans-serif'; g.fillStyle = stuck ? '#b3261e' : '#000a'; g.beginPath(); g.roundRect(28, 28, g.measureText(note).width + 36, 48, 24); g.fill();
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(note, 46, 53);
    ended = performance.now(); cost = ended - now;
  };
  // The audio clock keeps drawing when this window is covered; browsers pause ordinary timers there
  const beat = ctx.createScriptProcessor(1024, 1, 1), hush = ctx.createGain(); hush.gain.value = 0;
  beat.onaudioprocess = frame; beat.connect(hush); hush.connect(ctx.destination);
  const quiet = ctx.createConstantSource(); quiet.offset.value = 0; quiet.connect(beat); quiet.connect(voice); quiet.start();
  setInterval(() => ctx.state === 'running' || frame(), 1000 / FPS); // until the first click starts the audio clock
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => ctx.resume(), true);

  const CAM = { deviceId: 'nora-camera', groupId: 'nora', kind: 'videoinput', label: 'Nora camera' }, MIC = { deviceId: 'nora-mic', groupId: 'nora', kind: 'audioinput', label: 'Nora microphone' };
  const dress = (track, dev, extra) => {
    const t = track.clone(), real = t.getSettings.bind(t);
    t.getSettings = () => ({ ...real(), deviceId: dev.deviceId, groupId: dev.groupId, ...extra });
    t.applyConstraints = async () => {}; Object.defineProperty(t, 'label', { value: dev.label }); return t;
  };
  md.getUserMedia = async c => {
    ctx.resume(); const s = new MediaStream();
    if (c?.audio) s.addTrack(mine = dress(voice.stream.getAudioTracks()[0], MIC, {}));
    if (c?.video) s.addTrack(dress(video.getVideoTracks()[0], CAM, { width: W, height: H, frameRate: FPS, aspectRatio: W / H }));
    return s;
  };
  /* notice when Meet's own connection is up, which only happens once she has been let in */
  const Peer = window.RTCPeerConnection, peers = [];
  window.RTCPeerConnection = class extends Peer { constructor(...a) { super(...a); peers.push(this); } };
  setInterval(() => postMessage({ noraLinked: peers.some(p => p.connectionState === 'connected') }, location.origin), 1000);
  const listDevices = md.enumerateDevices.bind(md);
  md.enumerateDevices = async () => [...[MIC, CAM].map(d => ({ ...d, toJSON: () => d })), ...(await listDevices()).filter(d => d.kind === 'audiooutput')];
  const query = navigator.permissions.query.bind(navigator.permissions);
  navigator.permissions.query = async d => ['camera', 'microphone'].includes(d?.name) ? Object.assign(new EventTarget(), { name: d.name, state: 'granted', status: 'granted', onchange: null }) : query(d);

  const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  
  const tell = (id, ms, ok, why) => postMessage({ noraDone: { id, ms, ok, why } }, location.origin);
  const halt = () => { if (!playing) return; const p = playing; playing = null; p.src.onended = null; try { p.src.stop(); } catch {} face.end(0); tell(p.id, 0, true); };
  addEventListener('message', async e => {
    const m = e.source === window && e.origin === location.origin && e.data?.nora; if (!m) return;
    if (m.type === 'scene') { face.mood = m.mood; try { await face.load(await createImageBitmap(new Blob([bytes(m.image)])), m.pts); } catch (x) { console.warn('Nora portrait', x); } }
    if (m.type === 'mode' && !playing) face.mode = m.mode;
    if (m.type === 'stop') halt();
    if (m.type === 'say') {
      halt();
      try {
        const buf = await ctx.decodeAudioData(bytes(m.wav).buffer);
        if (ctx.state !== 'running') { ctx.resume(); await new Promise(r => setTimeout(r, 300)); if (ctx.state !== 'running') throw new Error('Click once in this window'); }
        const src = ctx.createBufferSource(); src.buffer = buf; src.connect(voice);
        face.begin(m.text); face.msPer = buf.duration * 1000 / Math.max(1, face.tr.len);
        const me = playing = { id: m.id, src, t0: ctx.currentTime }; src.start();
        src.onended = () => { if (playing !== me) return; playing = null; face.end(0); tell(m.id, buf.duration * 1000, true); };
      } catch (x) { console.warn('Nora voice', x); face.end(0); tell(m.id, 0, false, String(x?.message || x)); }
    }
  });
})();
