// Speaks one line at a time, in its own process so the app stays responsive.
const path = require('node:path'), dir = process.argv[2], m = path.join(dir, 'kokoro-multi-lang-v1_0');
const sherpa = require(path.join(dir, 'node_modules', 'sherpa-onnx-node'));
const tts = new sherpa.OfflineTts({ model: { kokoro: { model: path.join(m, 'model.onnx'), voices: path.join(m, 'voices.bin'), tokens: path.join(m, 'tokens.txt'), dataDir: path.join(m, 'espeak-ng-data'), lexicon: path.join(m, 'lexicon-us-en.txt') }, numThreads: Math.min(4, Math.max(1, require('node:os').cpus().length - 1)), provider: 'cpu' }, maxNumSentences: 1 });
function wav(x, rate) {
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  return b;
}
process.on('message', q => { try { const a = tts.generate({ text: q.text, sid: q.sid, speed: q.speed, enableExternalBuffer: false }); process.send({ id: q.id, wav: wav(a.samples, a.sampleRate) }); } catch (e) { process.send({ id: q.id, error: String(e.message || e) }); } });
process.on('disconnect', () => process.exit());
process.send({ ready: true });
