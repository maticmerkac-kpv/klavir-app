import { h } from './dom.js';
import { Staff } from './staff.js';
import { Keyboard } from './keyboard.js';
import { Player, sameNote, fingersFor, keyRange } from './player.js';
import { parseNotes, buildSong, noteName, tokenOf } from './music.js';
import { pick } from './exercises.js';
import { playTone, speak, stopSpeaking, startMic } from './audio.js';
import { store, save, setStars } from './store.js';

const BEAT = 550; // ms na dobo pri predvajanju vprašanj

export class Lesson {
  constructor(lesson, songs, onExit, again) {
    Object.assign(this, { lesson, songs, onExit, again, step: 0, wrong: 0, total: 0, timers: new Set() });
    this.steps = lesson.make ? lesson.make() : lesson.steps;
    this.el = h('section', { class: 'lesson' });
  }
  mount() { this.show(); }
  destroy() { this.dead = true; this.clearTimers(); this.player?.destroy(); stopSpeaking(); }
  later(ms, f) {
    const t = setTimeout(() => { this.timers.delete(t); f(); }, ms);
    this.timers.add(t);
  }
  clearTimers() { this.timers.forEach(clearTimeout); this.timers.clear(); clearInterval(this.clock); }

  next() {
    this.step++;
    if (this.step < this.steps.length) { this.show(); return; }
    this.clearTimers();
    const { id, exercise } = this.lesson;
    if (exercise && !this.total && !this.timed) { this.onExit(); return; } // zvezdice je dal že Player
    const score = this.total ? 1 - this.wrong / this.total : 1;
    let stars = score >= 0.8 ? 3 : score >= 0.5 ? 2 : 1, line = `Pravilno v prvo: ${this.total - this.wrong} od ${this.total}`;
    if (this.timed) {
      const { hits, goals } = this.timed, best = store.best[id] || 0;
      stars = hits >= goals[1] ? 3 : hits >= goals[0] ? 2 : 1;
      line = hits > best ? `Zadetkov: ${hits} · nov rekord!` : `Zadetkov: ${hits} · rekord: ${best}`;
      if (hits > best) { store.best[id] = hits; save(); }
    }
    setStars(id, stars);
    if (!exercise) { this.onExit(); return; }
    this.input = null;
    this.el.append(h('div', { class: 'modal' }, h('div', { class: 'card' },
      h('div', { class: 'bigstars', 'aria-label': `${stars} od 3 zvezdic` }, '★'.repeat(stars), h('span', {}, '★'.repeat(3 - stars))),
      h('h2', {}, ['Lepo, vadi naprej!', 'Zelo dobro!', 'Odlično!'][stars - 1]), h('p', {}, line),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => this.again() }, 'Še enkrat'),
        h('button', { class: 'btn primary', onclick: () => this.onExit() }, 'Naprej')))));
  }

  show() {
    this.clearTimers();
    this.player?.destroy(); this.player = null;
    const st = this.steps[this.step];
    if (st.type === 'song') {
      const song = st.song ? buildSong(st.song) : this.songs.find(x => x.id === st.id);
      this.player = new Player(song, { mode: st.mode, onExit: fwd => (fwd === true ? this.next() : this.onExit()), onDone: this.lesson.exercise ? undefined : () => {} });
      this.el.replaceChildren(this.player.el);
      this.player.mount();
      return;
    }
    this.input = null;
    const info = st.type === 'info', kind = st.type === 'timed' ? st.kind : st.type;
    this.text = h('p', { class: 'say', role: 'status' }, st.text || st.items[0].q);
    this.chip = h('span', { class: 'chip', hidden: st.type !== 'timed' });
    const body = h('div', { class: 'staffbox lessonbox' });
    let lower;
    if (st.type === 'choice') lower = this.options = h('div', { class: 'options' });
    else {
      const midis = st.keys || st.targets || st.pool || st.seqs?.flat() || [];
      this.kb = new Keyboard({ ...keyRange(midis, st.clef), names: store.settings.keyNames && kind !== 'read', onPress: m => { playTone(m, 0.6); this.input?.(m); } });
      this.kb.target(info ? midis : [], st.fingers || (st.hand || this.lesson.id === 'l4' ? fingersFor(midis) : {}));
      lower = this.kb.el;
    }
    this.el.replaceChildren(
      h('header', { class: 'bar' },
        h('button', { class: 'icon', 'aria-label': 'Nazaj', onclick: () => this.onExit() }, '‹'),
        h('h1', {}, this.lesson.title), this.chip,
        this.steps.length > 1 ? h('div', { class: 'dots', 'aria-label': `Korak ${this.step + 1} od ${this.steps.length}` }, this.steps.map((_, i) => h('i', { class: i <= this.step ? 'on' : '' }))) : null,
        h('button', { class: 'icon', 'aria-label': 'Preberi na glas', onclick: () => speak(this.text.textContent) }, '🔊'),
        info ? h('button', { class: 'btn primary', onclick: () => this.next() }, 'Naprej') : null),
      body, this.text, lower);
    const wait = store.settings.voice ? speak(this.text.textContent) : 0;
    if (info) {
      if (st.notes) body.append(this.staff(st.notes, st.clef));
      else body.append(h('div', { class: 'bigicon' }, st.hand ? '🖐️' : this.lesson.icon));
      return;
    }
    if (st.type === 'choice') { this.choice(st, body, wait); return; }
    if (st.type === 'echo') this.echo(st, body, wait); else this.quiz(st, kind, body, wait);
    startMic(m => this.input?.(m));
  }

  staff(notes, clef, opts = { ppb: 74 }) { return new Staff(parseNotes(notes), { playhead: false, clef, ...opts }).svg; }
  replay(onclick) { return h('button', { class: 'replay', onclick }, h('span', { class: 'bigicon' }, '👂'), 'Poslušaj še enkrat'); }
  // Predvaja zaporedje; tipke prižge le, če je lit.
  playSeq(seq, lit, done) {
    let t = 0;
    for (const { midi, beats } of seq) {
      if (midi) this.later(t, () => { playTone(midi, beats * BEAT / 1000 * 0.8); if (lit) this.kb.flash(midi, 'good'); });
      t += beats * BEAT;
    }
    this.later(t + 100, () => done?.());
  }

  // find (ime -> tipka), read (nota -> tipka), ear (zvok -> tipka); timed = čim več v minuti
  quiz(st, kind, body, wait) {
    const timed = st.type === 'timed';
    let i = 0, misses = 0, lock = false, lastOk = null, goal;
    const ask = first => {
      goal = timed ? pick(st.pool.filter(m => m !== goal), 1)[0] : st.targets[i];
      misses = 0;
      if (kind === 'read') body.replaceChildren(this.staff(tokenOf(goal), st.clef, { names: false }));
      else if (kind === 'ear') {
        const g = goal;
        body.replaceChildren(this.replay(() => playTone(g, 0.9)));
        this.later(first ? wait + 200 : 100, () => playTone(g, 0.9));
      } else {
        body.replaceChildren(h('div', { class: 'bigletter', style: `--c:var(--n${noteName(goal)[0] === 'B' ? 'H' : noteName(goal)[0]})` }, noteName(goal)));
        if (store.settings.voice && !first && !timed) speak(noteName(goal));
      }
      this.kb.target([]);
      if (!timed) this.total++;
    };
    if (timed) {
      this.timed = { hits: 0, goals: st.goals };
      const end = Date.now() + st.seconds * 1000;
      const tick = () => {
        const left = Math.ceil((end - Date.now()) / 1000);
        this.chip.textContent = `⏱ ${Math.max(0, left)} · ✔ ${this.timed.hits}`;
        if (left <= 0) this.next();
      };
      this.clock = setInterval(tick, 250);
      tick();
    }
    this.input = m => {
      if (lock || this.dead) return;
      if (sameNote(m, goal)) {
        lock = true; lastOk = goal;
        if (timed) this.timed.hits++;
        this.kb.target([]);
        this.kb.flash(goal, 'good');
        this.text.textContent = `Bravo, to je ${noteName(goal)}!`;
        this.later(timed ? 350 : 850, () => {
          lock = false; i++;
          if (!timed && i >= st.targets.length) { this.next(); return; }
          this.text.textContent = st.text;
          ask(false);
        });
      } else if (lastOk === null || !sameNote(m, lastOk)) {
        if (++misses === 1 && !timed) this.wrong++;
        this.kb.flash(m, 'bad');
        this.text.textContent = `To je ${noteName(m)}. Poskusi še enkrat.`;
        if (misses >= 2) this.kb.target([goal]); // pomoč po dveh napakah
      }
    };
    ask(true);
  }

  // Aplikacija zaigra zaporedje, otrok ga ponovi.
  echo(st, body, wait) {
    let i = 0, pos = 0, misses = 0, lock = true, last = null;
    const seq = () => st.seqs[i];
    const draw = () => body.replaceChildren(h('div', { class: 'echo' }, this.replay(() => { if (!lock) listen(0); }),
      h('div', { class: 'steps', 'aria-label': `${pos} od ${seq().length}` }, '●'.repeat(pos) + '○'.repeat(seq().length - pos))));
    const help = () => this.kb.target(misses >= 3 ? [seq()[pos]] : []); // po treh napakah pokaži tipke
    const listen = delay => {
      lock = true; pos = 0; last = null;
      this.kb.target([]); draw();
      this.later(delay, () => {
        this.text.textContent = 'Poslušaj …';
        this.playSeq(seq().map(midi => ({ midi, beats: 1 })), st.lit || misses >= 2, () => { lock = false; this.text.textContent = 'Zdaj pa ti!'; help(); });
      });
    };
    const start = delay => { misses = 0; this.total++; listen(delay); };
    this.input = m => {
      if (lock || this.dead) return;
      const goal = seq()[pos];
      if (sameNote(m, goal)) {
        this.kb.flash(goal, 'good');
        last = goal; pos++; draw();
        if (pos < seq().length) { help(); return; }
        lock = true; this.kb.target([]);
        this.text.textContent = 'Bravo!';
        this.later(1000, () => { i++; if (i >= st.seqs.length) this.next(); else start(300); });
      } else if (last === null || !sameNote(m, last)) {
        if (++misses === 1) this.wrong++;
        this.kb.flash(m, 'bad');
        this.text.textContent = 'Skoraj! Poslušaj še enkrat.';
        listen(1200);
      }
    };
    start(wait + 300);
  }

  choice(st, body, wait) {
    let i = 0;
    const ask = first => {
      const it = st.items[i];
      let missed = false, done = false;
      const play = () => this.playSeq(it.play);
      this.total++;
      this.text.textContent = it.q;
      body.replaceChildren(it.notes ? this.staff(it.notes, it.clef, { names: false, ppb: 74 }) : this.replay(() => { this.clearTimers(); play(); }));
      this.options.replaceChildren(...it.options.map((o, k) => h('button', { class: 'opt', 'aria-label': o, onclick: e => {
        if (done) return;
        const b = e.currentTarget;
        if (k !== it.answer) {
          if (!missed) { missed = true; this.wrong++; }
          b.classList.add('bad'); b.disabled = true;
          this.text.textContent = 'Poskusi še enkrat.';
          return;
        }
        done = true;
        this.clearTimers();
        b.classList.add('good');
        this.text.textContent = 'Bravo!';
        this.later(900, () => { i++; if (i >= st.items.length) this.next(); else ask(false); });
      } }, it.staff ? this.staff(o, null, { names: false, ppb: 80 }) : o)));
      if (it.play) this.later(first ? wait + 300 : 200, play);
    };
    ask(true);
  }
}
