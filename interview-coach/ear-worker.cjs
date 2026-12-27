// Turns the microphone into text on this computer, in its own process. Nothing is sent anywhere.
const path = require('node:path'), dir = process.argv[2], m = path.join(dir, process.argv[3]);
const sherpa = require(path.join(dir, 'node_modules', 'sherpa-onnx-node')), RATE = 16000;
const vad = new sherpa.Vad({ sileroVad: { model: path.join(dir, 'silero_vad.onnx'), threshold: .45, minSpeechDuration: .15, minSilenceDuration: .45, maxSpeechDuration: 14, windowSize: 512 }, sampleRate: RATE, numThreads: 1, debug: false }, 60);
const asr = new sherpa.OfflineRecognizer({ featConfig: { sampleRate: RATE, featureDim: 80 }, modelConfig: { transducer: { encoder: path.join(m, 'encoder.int8.onnx'), decoder: path.join(m, 'decoder.int8.onnx'), joiner: path.join(m, 'joiner.int8.onnx') }, tokens: path.join(m, 'tokens.txt'), modelType: 'nemo_transducer', numThreads: Math.min(4, Math.max(1, require('node:os').cpus().length - 1)), provider: 'cpu' } });
let rest = new Float32Array(0);
process.on('message', q => {
  try {
    if (q.reset) { vad.reset(); while (!vad.isEmpty()) vad.pop(); rest = new Float32Array(0); }
    const pcm = new Int16Array(new Uint8Array(q.pcm).buffer, 0, q.pcm.byteLength >> 1), x = new Float32Array(rest.length + pcm.length); x.set(rest); for (let i = 0; i < pcm.length; i++) x[rest.length + i] = pcm[i] / 32768;
    let i = 0; for (; i + 512 <= x.length; i += 512) vad.acceptWaveform(x.slice(i, i + 512)); rest = x.slice(i);
    if (q.flush) vad.flush();
    const lines = [];
    while (!vad.isEmpty()) { const s = vad.front(false); vad.pop(); const st = asr.createStream(); st.acceptWaveform({ sampleRate: RATE, samples: s.samples }); asr.decode(st); const t = asr.getResult(st).text.trim(); if (/[\p{L}\p{N}]/u.test(t)) lines.push(t); }
    process.send({ id: q.id, talking: !q.flush && vad.isDetected(), lines });
  } catch (e) { process.send({ id: q.id, error: String(e.message || e) }); }
});
process.on('disconnect', () => process.exit());
process.send({ ready: true });
