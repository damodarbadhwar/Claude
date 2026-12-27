// Carries messages between the coach on this computer and Nora's Meet tab.
const HOST = 'http://localhost:4321';
const call = async (path, body) => { const r = await fetch(HOST + path, body ? { method: 'POST', body: JSON.stringify(body) } : undefined); if (!r.ok) throw new Error(r.status); return r.json(); };

chrome.runtime.onMessage.addListener((m, from, reply) => {
  if (m.poll) call('/api/meet/poll' + (m.hello ? '?hello=1' : '')).then(reply, () => reply(null));
  else if (m.done) call('/api/meet/done', m.done).then(reply, () => reply(null));
  else if (m.state) call('/api/meet/state', m.state).then(reply, () => reply(null));
  else if (m.hush) { chrome.tabs.update(from.tab.id, { muted: true }).then(() => reply(true), () => reply(false)); } // so you don't hear yourself back
  else return false;
  return true;
});

// The coach page asks: is the extension here, and please open Nora's window
chrome.runtime.onMessageExternal.addListener((m, from, reply) => {
  (async () => {
    const incognito = await chrome.extension.isAllowedIncognitoAccess();
    if (!m.open) return reply({ ok: true, incognito, v: chrome.runtime.getManifest().version });
    const u = new URL(m.open);
    if (u.origin !== 'https://meet.google.com' || !incognito) return reply({ ok: false, incognito });
    await chrome.windows.create({ url: u.href, incognito: true, width: 1000, height: 760 });
    reply({ ok: true, incognito });
  })().catch(() => reply({ ok: false }));
  return true;
});
