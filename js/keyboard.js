import { h } from './dom.js';
import { isBlack, noteName, colorOf } from './music.js';

export class Keyboard {
  constructor({ from = 60, to = 72, names = true, onPress }) {
    this.keys = new Map();
    while (isBlack(from)) from--;
    while (isBlack(to)) to++;
    const whites = [];
    for (let m = from; m <= to; m++) if (!isBlack(m)) whites.push(m);
    const w = 100 / whites.length;
    this.el = h('div', { class: 'keyboard' });
    const add = (m, left, width) => {
      const k = h('button', { class: `key ${isBlack(m) ? 'black' : 'white'}`, 'aria-label': noteName(m), 'data-midi': m,
        style: `left:${left}%;width:${width}%;--c:${colorOf(m)}` },
        h('span', { class: 'finger' }), names && !isBlack(m) ? h('span', { class: 'kname' }, noteName(m)) : null);
      k.addEventListener('pointerdown', e => { e.preventDefault(); this.flash(m, 'down'); onPress?.(m); });
      this.keys.set(m, k);
      this.el.append(k);
    };
    whites.forEach((m, i) => add(m, i * w, w));
    whites.forEach((m, i) => { if (m + 1 < to && isBlack(m + 1)) add(m + 1, (i + 1) * w - w * 0.3, w * 0.6); });
    this.el.addEventListener('contextmenu', e => e.preventDefault());
  }
  // Prava tipka tudi, če je otrok zaigral v drugi oktavi.
  find(midi) {
    if (this.keys.has(midi)) return this.keys.get(midi);
    for (const [m, k] of this.keys) if (m % 12 === midi % 12) return k;
  }
  flash(midi, cls) {
    const k = this.find(midi);
    if (!k) return;
    k.classList.add(cls);
    setTimeout(() => k.classList.remove(cls), 260);
  }
  target(midis, fingers = {}) {
    for (const [m, k] of this.keys) {
      k.classList.toggle('target', midis.includes(m));
      k.querySelector('.finger').textContent = midis.includes(m) && fingers[m] ? fingers[m] : '';
    }
  }
}
