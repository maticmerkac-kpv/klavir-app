import { h } from './dom.js';
import { Staff } from './staff.js';
import { Keyboard } from './keyboard.js';
import { noteName } from './music.js';
import { playTone, click, startMic, stopSpeaking } from './audio.js';
import { store, save, setStars } from './store.js';

export const sameNote = (a, b) => (store.settings.strictOctave ? a === b : a % 12 === b % 12);

// Prstni red kažemo le, kadar je pesem v legi petih prstov C–G.
export function fingersFor(midis) {
  const f = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 };
  return midis.every(m => f[m]) ? f : {};
}

export const keyRange = (midis, clef) => (clef === 'bass'
  ? { from: Math.min(48, ...midis), to: Math.max(60, ...midis) } : { from: Math.min(60, ...midis), to: Math.max(72, ...midis) });

export class Player {
  constructor(song, { onExit, onDone, mode = 'practice' }) {
    Object.assign(this, { song, onExit, onDone });
    const midis = song.played.map(n => n.midi);
    this.fingers = song.fingers || fingersFor(midis);
    this.staff = new Staff(song, { names: store.settings.noteNames && !song.hide, clef: song.clef });
    this.kb = new Keyboard({ ...keyRange(midis, song.clef), names: store.settings.keyNames,
      onPress: m => { playTone(m, 0.6); this.input(m); } });
    this.hint = h('div', { class: 'hint', role: 'status' });
    this.modeBtns = {};
    const modeBtn = (id, label) => (this.modeBtns[id] = h('button', { class: 'mode', onclick: () => this.start(id) }, label));
    this.speedBtn = h('button', { class: 'chip', title: 'Hitrost', onclick: () => {
      const all = [0.5, 0.75, 1];
      store.settings.speed = all[(all.indexOf(store.settings.speed) + 1) % 3];
      save(); this.showSpeed(); if (this.mode !== 'practice') this.start(this.mode);
    } });
    this.showSpeed();
    this.box = h('div', { class: 'staffbox' }, this.staff.svg);
    this.el = h('section', { class: 'player' },
      h('header', { class: 'bar' },
        h('button', { class: 'icon', 'aria-label': 'Nazaj', onclick: () => onExit() }, '‹'),
        h('h1', {}, song.title),
        modeBtn('listen', '👂 Poslušaj'), modeBtn('practice', '🐢 Vadi'), modeBtn('play', '▶ Igraj'), this.speedBtn),
      this.box, this.hint, this.kb.el);
    this.firstMode = mode;
  }
  showSpeed() { this.speedBtn.textContent = `${store.settings.speed * 100} %`; }

  async mount() {
    stopSpeaking();
    this.start(this.firstMode);
    const ok = await startMic(m => this.input(m));
    if (this.dead) return;
    this.mic = ok;
    if (!ok && this.mode === 'practice' && this.idx === 0) this.setHint('🎤 Mikrofon ni vklopljen – igraj na zaslonu');
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); }
  setHint(t) { this.hint.textContent = t; }

  start(mode) {
    cancelAnimationFrame(this.raf);
    this.el.querySelector('.modal')?.remove();
    Object.assign(this, { mode, idx: 0, wrong: 0, hits: 0, last: null, done: false, state: this.song.played.map(() => null) });
    for (const [k, b] of Object.entries(this.modeBtns)) b.classList.toggle('active', k === mode);
    this.staff.clear();
    this.kb.target([]);
    if (mode === 'practice') {
      this.staff.scroll(0);
      this.pos = 0;
      this.showTarget();
    } else {
      this.setHint(mode === 'listen' ? 'Poslušaj in glej tipke' : 'Pripravi se …');
      this.pos = -(mode === 'play' ? 4 : 1);
      this.tick = Math.floor(this.pos) - 1;
      this.staff.scroll(this.pos);
    }
    this.t0 = null;
    this.raf = requestAnimationFrame(t => this.frame(t));
  }

  showTarget() {
    const n = this.song.played[this.idx];
    this.staff.now(this.idx);
    if (this.song.hide) { this.kb.target([]); this.setHint('Katera nota je na vrsti?'); return; }
    const key = this.kb.find(n.midi);
    this.kb.target([+key.dataset.midi], this.fingers);
    this.setHint(`Zaigraj ${noteName(n.midi)}`);
  }

  frame(t) {
    if (this.dead) return;
    const dt = this.t0 === null ? 0 : Math.min(0.1, (t - this.t0) / 1000);
    this.t0 = t;
    const notes = this.song.played;
    if (this.mode === 'practice') {
      const goal = notes[Math.min(this.idx, notes.length - 1)].start;
      this.pos += (goal - this.pos) * Math.min(1, dt * 9);
      this.staff.scroll(this.pos);
    } else {
      const bps = this.song.bpm * store.settings.speed / 60;
      this.pos += dt * bps;
      this.staff.scroll(this.pos);
      const beat = Math.floor(this.pos);
      if (beat !== this.tick) {
        this.tick = beat;
        if (this.mode === 'play' && beat < 0) { click(beat === -4); this.setHint(String(-beat)); }
        this.box.classList.toggle('beat', beat % 2 === 0);
      }
      if (this.mode === 'listen') this.stepListen(bps);
      else this.stepPlay(bps);
      if (this.pos > this.song.length + 0.5) { this.finish(); return; }
    }
    if (!this.done) this.raf = requestAnimationFrame(x => this.frame(x));
  }
  stepListen(bps) {
    const n = this.song.played[this.idx];
    if (n && this.pos >= n.start) {
      playTone(n.midi, n.beats / bps * 0.9);
      this.staff.now(this.idx);
      this.kb.target([n.midi], this.fingers);
      this.setHint(n.syl ? n.syl.replace(/_/g, ' ') : noteName(n.midi));
      this.idx++;
    }
  }
  stepPlay(bps) {
    const notes = this.song.played, win = this.window(bps);
    while (this.idx < notes.length && this.pos > notes[this.idx].start + win) {
      if (this.state[this.idx] === null) { this.state[this.idx] = false; this.staff.mark(this.idx, 'miss'); }
      this.idx++;
    }
    const next = notes.findIndex((n, i) => i >= this.idx && this.state[i] === null);
    if (next >= 0) {
      if (!this.song.hide) this.kb.target([notes[next].midi], this.fingers);
      this.staff.now(next);
      if (this.pos >= 0 && !this.song.hide) this.setHint(noteName(notes[next].midi));
    }
  }
  window(bps) { return Math.max(0.35, 0.28 * bps); } // toleranca v dobah, najmanj 280 ms

  input(midi) {
    if (this.done || this.mode === 'listen') return;
    const notes = this.song.played;
    if (this.mode === 'practice') {
      const n = notes[this.idx];
      if (sameNote(midi, n.midi)) {
        this.staff.mark(this.idx, 'ok');
        this.kb.flash(n.midi, 'good');
        this.last = n.midi;
        this.idx++;
        if (this.idx >= notes.length) this.finish(); else this.showTarget();
      } else if (this.last === null || !sameNote(midi, this.last)) { // odmev prejšnje note ni napaka
        this.wrong++;
        this.kb.flash(midi, 'bad');
        this.setHint(`To je ${noteName(midi)}. Išči ${noteName(n.midi)}.`);
        if (this.song.hide) this.kb.target([n.midi]);
      }
      return;
    }
    const win = this.window(this.song.bpm * store.settings.speed / 60);
    let best = -1;
    for (let i = this.idx; i < notes.length && notes[i].start <= this.pos + win; i++)
      if (this.state[i] === null && sameNote(midi, notes[i].midi) && Math.abs(notes[i].start - this.pos) <= win) { best = i; break; }
    if (best >= 0) {
      this.state[best] = true; this.hits++;
      this.staff.mark(best, 'ok');
      this.kb.flash(notes[best].midi, 'good');
    }
  }

  finish() {
    this.done = true;
    this.kb.target([]);
    const total = this.song.played.length;
    if (this.mode === 'listen') { this.setHint('Zdaj pa ti! Pritisni »Vadi«.'); return; }
    const score = this.mode === 'practice' ? 1 - this.wrong / total : this.hits / total;
    const stars = score >= 0.9 ? 3 : score >= 0.65 ? 2 : 1;
    setStars(this.song.id, stars);
    this.onDone?.(stars);
    this.el.append(h('div', { class: 'modal' }, h('div', { class: 'card' },
      h('div', { class: 'bigstars', 'aria-label': `${stars} od 3 zvezdic` }, '★'.repeat(stars), h('span', {}, '★'.repeat(3 - stars))),
      h('h2', {}, ['Lepo, vadi naprej!', 'Zelo dobro!', 'Odlično!'][stars - 1]),
      this.mode === 'play' ? h('p', {}, `Zadetih not: ${this.hits} od ${total}`) : null,
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => this.start(this.mode) }, 'Še enkrat'),
        this.mode === 'practice' && !this.onDone ? h('button', { class: 'btn', onclick: () => this.start('play') }, 'V ritmu') : null,
        h('button', { class: 'btn primary', onclick: () => this.onExit(true) }, 'Naprej')))));
  }
}
