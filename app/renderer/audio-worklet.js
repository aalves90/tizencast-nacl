// Junta blocos de 20 ms (960 quadros) em PCM s16le estéreo intercalado.
class Pcm extends AudioWorkletProcessor {
  constructor() { super(); this.n = 0; this.buf = new Int16Array(960 * 2); }
  process(inputs) {
    const inp = inputs[0];
    if (!inp || !inp.length) return true;
    const l = inp[0], r = inp[1] || inp[0];
    for (let i = 0; i < l.length; i++) {
      const a = Math.max(-1, Math.min(1, l[i])), b = Math.max(-1, Math.min(1, r[i]));
      this.buf[this.n * 2] = a < 0 ? a * 32768 : a * 32767;
      this.buf[this.n * 2 + 1] = b < 0 ? b * 32768 : b * 32767;
      if (++this.n === 960) { this.port.postMessage(this.buf.buffer.slice(0)); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('pcm', Pcm);
