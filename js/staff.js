import { s } from './dom.js';
import { COLORS } from './music.js';

const GAP = 14, BOTTOM = 112, H = 176, E4 = 30;
const yOf = step => BOTTOM - (step - E4) * GAP / 2;
export const LEFT = 150;

function clef() {
  // Violinski ključ narisan okoli črte G (y = 98), da ni odvisen od pisav na telefonu.
  const g = s('g', { fill: 'none', stroke: '#1f2440', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  g.append(
    s('path', { 'stroke-width': 4, d: 'M46 99 C46 91 57 90 59 98 C61 108 48 114 39 107 C27 98 33 82 45 71 C56 61 58 48 54 40 C51 34 45 38 43 48 C41 58 46 78 50 104 L53 122' }),
    s('path', { 'stroke-width': 4, d: 'M53 122 C54 134 41 137 38 129' }),
    s('circle', { cx: 41, cy: 128, r: 3.5, fill: '#1f2440' }));
  return g;
}

function bassClef() {
  // Piki objemata črto F (y = 70).
  const g = s('g', { fill: 'none', stroke: '#1f2440', 'stroke-width': 4.5, 'stroke-linecap': 'round' });
  g.append(s('path', { d: 'M35 72 C31 52 62 50 62 73 C62 92 48 104 33 111' }),
    ...[[37, 71, 5], [71, 63, 3], [71, 77, 3]].map(([cx, cy, r]) => s('circle', { cx, cy, r, fill: '#1f2440', stroke: 'none' })));
  return g;
}

function drawRest(n, x) {
  if (n.beats >= 2) return s('rect', { class: 'rest', x: x - 8, y: n.beats >= 4 ? 70 : 77, width: 16, height: 7 });
  if (n.beats >= 1) return s('path', { class: 'restline', d: `M${x - 4} 62 l9 13 q-9 7 1 17 q-11 -3 -8 5 q1 5 6 7` });
  return s('path', { class: 'restline', d: `M${x - 5} 76 q6 5 11 -3 l-7 27` });
}

function drawNote(n, x, showName) {
  const g = s('g', { class: 'note', style: `--c:${COLORS[n.letter]}` });
  const y = yOf(n.step), hollow = n.beats >= 2, up = n.step < 34;
  for (let st = 28; st >= n.step; st -= 2) g.append(s('line', { class: 'ledger', x1: x - 14, x2: x + 14, y1: yOf(st), y2: yOf(st) }));
  for (let st = 40; st <= n.step; st += 2) g.append(s('line', { class: 'ledger', x1: x - 14, x2: x + 14, y1: yOf(st), y2: yOf(st) }));
  if (n.beats < 4) {
    const sx = up ? x + 8 : x - 8, ey = up ? y - 42 : y + 42;
    g.append(s('line', { class: 'stem', x1: sx, x2: sx, y1: y, y2: ey }));
    if (n.beats < 1) g.append(s('path', { class: 'flag', d: up ? `M${sx} ${ey} q2 11 11 16 q3 7 -2 13` : `M${sx} ${ey} q2 -11 11 -16 q3 -7 -2 -13` }));
  }
  g.append(s('ellipse', { class: hollow ? 'head hollow' : 'head', cx: x, cy: y, rx: 9, ry: 6.8, transform: `rotate(-18 ${x} ${y})` }));
  if ([1.5, 3, 0.75].includes(n.beats)) g.append(s('circle', { class: 'dot', cx: x + 15, cy: y - 3, r: 2.4 }));
  if (n.acc) g.append(s('text', { class: 'acc', x: x - 21, y: y + 6 }, n.acc === '#' ? '♯' : '♭'));
  if (showName) g.append(s('text', { class: 'nname', x, y: 24 }, n.acc === 'b' && n.letter === 'H' ? 'B' : n.letter + (n.acc === '#' ? 'is' : n.acc ? 'b' : '')));
  if (n.syl) g.append(s('text', { class: 'syl', x, y: 168 }, n.syl.replace(/_/g, ' ')));
  return g;
}

export class Staff {
  constructor({ notes, bars = [], length }, { names = true, playhead = true, ppb, clef: kind } = {}) {
    // Dovolj prostora, da se zlogi pri osminkah ne prekrivajo.
    this.ppb = ppb || (notes.some(n => n.beats < 1) ? 104 : 74);
    this.svg = s('svg', { class: 'staff', viewBox: `0 0 800 ${H}`, preserveAspectRatio: 'xMinYMid meet' });
    for (let i = 0; i < 5; i++) this.svg.append(s('line', { class: 'line', x1: 0, x2: 4000, y1: BOTTOM - i * GAP, y2: BOTTOM - i * GAP }));
    if (playhead) this.svg.append(s('rect', { class: 'playhead', x: LEFT - 20, y: 30, width: 40, height: 116, rx: 12 }));
    this.track = s('g');
    this.svg.append(this.track);
    this.items = [];
    for (const b of bars) if (b > 0) this.track.append(s('line', { class: 'bar', x1: this.x(b) - 28, x2: this.x(b) - 28, y1: BOTTOM - 4 * GAP, y2: BOTTOM }));
    for (const n of notes) {
      if (n.rest) { this.track.append(drawRest(n, this.x(n.start))); continue; }
      const el = drawNote(kind === 'bass' ? { ...n, step: n.step + 12 } : n, this.x(n.start), names); // v basu je spodnja črta G2
      this.items.push(el);
      this.track.append(el);
    }
    const end = this.x(length) - 28;
    this.track.append(s('line', { class: 'bar end', x1: end, x2: end, y1: BOTTOM - 4 * GAP, y2: BOTTOM }));
    this.svg.append(s('rect', { class: 'clefbg', x: 0, y: 0, width: 84, height: H }));
    for (let i = 0; i < 5; i++) this.svg.append(s('line', { class: 'line', x1: 0, x2: 84, y1: BOTTOM - i * GAP, y2: BOTTOM - i * GAP }));
    this.svg.append(kind === 'bass' ? bassClef() : clef());
    this.pos = 0;
    new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: ht } = this.svg;
      if (w && ht) this.svg.setAttribute('viewBox', `0 0 ${Math.max(260, w * H / ht)} ${H}`);
    }).observe(this.svg);
  }
  x(beat) { return LEFT + beat * this.ppb; }
  scroll(beat) { this.pos = beat; this.track.setAttribute('transform', `translate(${-beat * this.ppb} 0)`); }
  mark(i, cls) { this.items[i]?.classList.add(cls); }
  clear() { this.items.forEach(i => i.classList.remove('ok', 'miss', 'now')); }
  now(i) { this.items.forEach((el, j) => el.classList.toggle('now', i === j)); }
}
