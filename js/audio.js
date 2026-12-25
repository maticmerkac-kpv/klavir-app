import { freq } from './music.js';
import { NoteTracker } from './pitch.js';

let ctx, master, mic = null, muteUntil = 0;
export const tracker = new NoteTracker();

// Safari: brez tega stikalo za tišino utiša tudi klavir.
function session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* starejši Safari */ } }

export function audio() {
  if (!ctx) {
    if (!wanted) session('playback');
    ctx = new AudioContext({ latencyHint: 'interactive' });
    master = ctx.createDynamicsCompressor();
    master.connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); // na iPadu tudi »interrupted«
  return ctx;
}

// Dokler aplikacija sama igra ali govori, mikrofona ne upoštevamo.
export function muteMic(ms) { muteUntil = Math.max(muteUntil, performance.now() + ms); }

export function playTone(midi, seconds = 0.8) {
  const c = audio(), t = c.currentTime, f = freq(midi), out = c.createGain();
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(0.35, t + 0.006);
  out.gain.exponentialRampToValueAtTime(0.12, t + 0.25);
  out.gain.exponentialRampToValueAtTime(0.0008, t + seconds + 0.35);
  out.connect(master);
  [1, 0.45, 0.22, 0.12, 0.06].forEach((amp, i) => {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = f * (i + 1) * (1 + 0.0002 * i * i);
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(amp * 0.05, t + (seconds + 0.4) / (1 + i * 0.7));
    o.connect(g).connect(out);
    o.start(t); o.stop(t + seconds + 0.45);
  });
  muteMic(seconds * 1000 + 450);
}

export function click(accent) {
  const c = audio(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.frequency.value = accent ? 2100 : 1600;
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.06);
  muteMic(90);
}

// Vrne približno trajanje govora v ms (0, če naprava ne zna slovensko).
export function speak(text) {
  const ms = text.length * 85 + 700;
  if (window.Android?.speak) { muteMic(ms); window.Android.speak(text); return ms; }
  if (!window.speechSynthesis) return 0;
  const voices = speechSynthesis.getVoices();
  if (voices.length && !voices.some(v => /^sl/i.test(v.lang))) return 0;
  muteMic(ms);
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'sl-SI'; u.rate = 0.9;
  speechSynthesis.speak(u);
  return ms;
}
export function stopSpeaking() {
  if (window.Android?.stopSpeaking) window.Android.stopSpeaking();
  else window.speechSynthesis?.cancel();
  muteUntil = performance.now() + 250;
}

export const micOn = () => !!mic;
let wanted = null, pending = null, fixes = 0, lastError = '';
// Kratek opis stanja za Nastavitve: na iPadu drugače ni videti, kje se zatakne.
export function micInfo() {
  if (!mic) return lastError ? `Mikrofon se ni odprl (${lastError}).` : '';
  mic.peak = Math.max(tracker.level, (mic.peak || 0) * 0.995);
  const p = tracker.heard, heard = p ? ` · ${Math.round(p.freq)} Hz (${Math.round(p.clarity * 100)} %)` : '';
  const state = ctx?.state === 'running' ? (mic.silent ? 'povezan, a iz njega ni zvoka' : 'posluša') : `zvok je ustavljen (${ctx?.state})`;
  return `Mikrofon: ${state} · ${ctx?.sampleRate} Hz${fixes ? ` · ponovni vklopi: ${fixes}` : ''} · glasnost ${(mic.peak * 1000).toFixed(1)}${heard}`;
}
export async function startMic(onNote) {
  wanted = onNote;
  if (mic) { mic.onNote = onNote; return true; }
  fixes = 0;
  pending ??= openMic().finally(() => { pending = null; });
  return pending;
}
async function openMic() {
  audio();
  // Način ostane tak do konca: preklapljanje nazaj na »playback« na iPadu prekine zvok.
  session('play-and-record');
  let stream;
  lastError = '';
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) { lastError = e.name; console.warn('Mikrofon ni na voljo:', e.name); session('playback'); return false; }
  if (!wanted) { stream.getTracks().forEach(t => t.stop()); return false; } // otrok je medtem že odšel
  const c = audio(), src = c.createMediaStreamSource(stream), an = c.createAnalyser(), quiet = c.createGain(), low = c.createBiquadFilter();
  an.fftSize = 2048;
  quiet.gain.value = 0; // Safari zanesljivo obdeluje le tisto, kar je povezano do izhoda
  low.type = 'highpass'; low.frequency.value = 90; // brez bobnenja in brnenja pod najnižjo tipko
  src.connect(low).connect(an).connect(quiet).connect(c.destination);
  mic = { stream, src, quiet, onNote: wanted, okAt: performance.now(), resumeAt: 0 };
  const buf = new Float32Array(an.fftSize);
  const loop = () => {
    if (!mic) return;
    const now = performance.now();
    an.getFloatTimeDomainData(buf);
    if (!healthy(c, buf, now)) { reopen(); return; }
    if (now < muteUntil) tracker.reset();
    else {
      const midi = tracker.process(buf, c.sampleRate, now);
      if (midi !== null) mic.onNote(midi);
    }
    mic.raf = requestAnimationFrame(loop);
  };
  loop();
  return true;
}
// Pravi mikrofon vedno malo šumi. Same ničle ali ustavljen zvok pomenijo, da ga je sistem prekinil.
function healthy(c, buf, now) {
  const running = c.state === 'running';
  if (running && buf.some(x => x !== 0)) { mic.okAt = now; mic.silent = false; return true; }
  if (!running && now - mic.resumeAt > 300) { mic.resumeAt = now; c.resume().catch(() => {}); }
  if (document.hidden) mic.okAt = now;
  mic.silent = now - mic.okAt > 1000;
  return now - mic.okAt < 2500 || fixes >= 3;
}
function reopen() {
  fixes++;
  closeMic();
  const old = ctx;
  ctx = null; // nov zvočni sistem, ker se prekinjeni včasih ne zbudi več
  old.close().catch(() => {});
  pending ??= openMic().finally(() => { pending = null; });
}
function closeMic() {
  cancelAnimationFrame(mic.raf);
  mic.src.disconnect(); mic.quiet.disconnect();
  mic.stream.getTracks().forEach(t => t.stop());
  mic = null; tracker.reset();
}
export function stopMic() {
  wanted = null;
  if (mic) closeMic();
}
