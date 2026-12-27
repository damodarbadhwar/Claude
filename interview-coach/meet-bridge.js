// Runs beside Meet in Nora's tab only. Fetches what she should do next and hands it to meet-page.js.
(() => {
  const nora = new URLSearchParams(location.search).has('nora') || (() => { try { return sessionStorage.nora === '1'; } catch { return false; } })();
  if (!nora) return;
  const send = m => chrome.runtime.sendMessage(m).catch(() => null);
  send({ hush: 1 });
  addEventListener('message', e => { if (e.source === window && e.origin === location.origin && e.data?.noraDone) send({ done: e.data.noraDone }); });
  const go = async () => {
    for (let hello = true, misses = 0; misses < 400;) {
      const list = await send({ poll: 1, hello });
      if (!list) { misses++; await new Promise(r => setTimeout(r, 1500)); hello = true; continue; }
      misses = 0; hello = false;
      for (const m of list) postMessage({ nora: m }, location.origin);
    }
  };
  addEventListener('DOMContentLoaded', go);
})();
