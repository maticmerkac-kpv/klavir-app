// Prepoznavanje ene note naenkrat (normalizirana avtokorelacija, McLeod).
export function rms(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}

export function detectPitch(buf, sr, fMin = 120, fMax = 1150) {
  const n = buf.length, maxLag = Math.min(Math.ceil(sr / fMin) + 2, n >> 1), minLag = Math.floor(sr / fMax);
  const nsdf = new Float32Array(maxLag + 1);
  let energy = 0;
  for (let i = 0; i < n; i++) energy += 2 * buf[i] * buf[i];
  for (let lag = 1; lag <= maxLag; lag++) {
    energy -= buf[lag - 1] ** 2 + buf[n - lag] ** 2;
    let ac = 0;
    for (let i = 0; i + lag < n; i++) ac += buf[i] * buf[i + lag];
    nsdf[lag] = energy > 0 ? (2 * ac) / energy : 0;
  }
  let lag = 1;
  while (lag < maxLag && nsdf[lag] > 0) lag++; // preskoči vrh pri zamiku 0
  const peaks = [];
  let best = 0;
  for (lag = Math.max(lag, minLag, 2); lag < maxLag; lag++) {
    if (nsdf[lag] > 0 && nsdf[lag] > nsdf[lag - 1] && nsdf[lag] >= nsdf[lag + 1]) {
      peaks.push(lag);
      best = Math.max(best, nsdf[lag]);
    }
  }
  const p = peaks.find(x => nsdf[x] >= best * 0.9);
  if (!p) return null;
  const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1], den = a - 2 * b + c;
  const f = sr / (p + (den ? (a - c) / (2 * den) : 0));
  return { freq: f, clarity: b, midi: Math.round(69 + 12 * Math.log2(f / 440)) };
}

// Iz zaporednih okvirjev naredi dogodke »zaigrana nota«; loči tudi ponovljeno isto noto.
export class NoteTracker {
  constructor(threshold = 0.01) { this.threshold = threshold; this.floor = []; this.reset(); }
  // iPad da precej tišji zvok kot telefon, zato se prag v tihem prostoru spusti: trikrat nad najtišjim v zadnjih 5 s.
  gate(level, t) {
    const f = this.floor;
    if (level > 1e-6) {
      if (!f.length || t - f.at(-1).t > 1000 || t < f.at(-1).t) f.push({ t, min: level });
      else f.at(-1).min = Math.min(f.at(-1).min, level);
      if (f.length > 5) f.shift();
    }
    const quiet = f.length ? Math.min(...f.map(x => x.min)) : Infinity;
    return Math.min(this.threshold, Math.max(this.threshold / 50, quiet * 3));
  }
  reset() {
    this.current = null; this.cand = null; this.count = 0;
    this.armed = false; this.lastOnset = -1e9; this.hist = []; this.level = 0;
  }
  process(buf, sr, t) {
    const level = this.level = rms(buf);
    if (level < this.gate(level, t)) {
      this.current = null; this.cand = null; this.count = 0; this.armed = false;
      this.hist = [{ t, level }];
      return null;
    }
    if (t - this.lastOnset > 120) {
      this.hist = this.hist.filter(x => t - x.t < 110);
      if (this.hist.length && level > 1.4 * Math.min(...this.hist.map(x => x.level))) {
        this.armed = true; this.lastOnset = t; this.cand = null; this.count = 0; this.hist = [];
      } else this.hist.push({ t, level });
    }
    if (this.armed && t - this.lastOnset < 50) return null; // v oknu je še prejšnji ton
    const p = detectPitch(buf, sr);
    this.heard = p;
    if (!p || p.clarity < (level < this.threshold ? 0.9 : 0.8)) { this.cand = null; this.count = 0; return null; }
    if (p.midi === this.cand) this.count++; else { this.cand = p.midi; this.count = 1; }
    if (this.count >= (this.armed ? 2 : 4) && (this.armed || p.midi !== this.current)) {
      this.current = p.midi; this.armed = false;
      return p.midi;
    }
    return null;
  }
}
