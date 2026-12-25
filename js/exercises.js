// Vaje: tiste z »notes« so skladbice za Player, tiste z »make« ob vsakem zagonu naredijo nova vprašanja.
import { tokenOf, noteName } from './music.js';

const C = 60, D = 62, E = 64, F = 65, G = 67, A = 69, H = 71, C2 = 72;
const FIVE = [C, D, E, F, G], OCT = [...FIVE, A, H, C2], HIGH = [C2, 74, 76, 77, 79];
const LOW5 = [48, 50, 52, 53, 55], LOW = [...LOW5, 57, 59, 60];
export const LEFT_FINGERS = { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1 };

const rnd = n => Math.floor(Math.random() * n);
const one = a => a[rnd(a.length)];
export const pick = (pool, n) => {
  const out = [];
  while (out.length < n) { const m = one(pool); if (m !== out.at(-1)) out.push(m); }
  return out;
};
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const ask = (q, right, wrong, extra) => {
  const options = shuffle([right, ...wrong]);
  return { q, options, answer: options.indexOf(right), ...extra };
};
const tones = midis => midis.map(midi => ({ midi, beats: 1 }));

// --- vprašanja z izbiro odgovora ---
export const upDown = n => times(n, () => {
  const run = FIVE.map(m => ({ midi: m, beats: 0.6 })), up = rnd(2);
  return { q: 'Gre melodija navzgor ali navzdol?', options: ['⬆ Navzgor', '⬇ Navzdol'], answer: up ? 0 : 1, play: up ? run : run.reverse() };
});
export const higher = (n, gaps) => times(n, () => {
  const a = 60 + rnd(12), b = a + one(gaps) * (rnd(2) ? 1 : -1);
  return { q: 'Je drugi ton višji ali nižji?', options: ['⬆ Višji', '⬇ Nižji'], answer: b > a ? 0 : 1, play: tones([a, b]) };
});
export const stepSkip = n => times(n, () => {
  const i = rnd(6), kind = rnd(3), a = OCT[i], b = [a, OCT[i + 1], OCT[i + 2]][kind];
  const pair = rnd(2) ? [a, b] : [b, a];
  return { q: 'Je to ista nota, korak ali skok?', options: ['Ista', 'Korak', 'Skok'], answer: kind, notes: pair.map(tokenOf).join(' ') };
});
const nameIt = (pool, n, clef) => pick(pool, n).map(m => {
  const names = [...new Set(pool.map(noteName))].filter(x => x !== noteName(m));
  return ask('Kako je noti ime?', noteName(m), shuffle(names).slice(0, 3), { notes: tokenOf(m), clef });
});
const howLong = n => pick(['G/', 'G', 'G2', 'G3', 'G4', '-', '-2'], n).map(t => {
  const all = ['pol', '1', '2', '3', '4'], right = { 'G/': 'pol', G: '1', G2: '2', G3: '3', G4: '4', '-': '1', '-2': '2' }[t];
  // Pavza sama ni skladba, zato pred njo stoji nota.
  return { q: t[0] === '-' ? 'Koliko dob traja pavza?' : 'Koliko dob traja nota?', options: all, answer: all.indexOf(right), notes: t[0] === '-' ? `G ${t}` : t };
});
const BARS = ['G G G G', 'G2 G2', 'G G G2', 'G2 G G', 'G/ G/ G G/ G/ G', 'G G G/ G/ G', 'G. G/ G2', 'G G/ G/ G2'];
const beatsOf = t => (t.endsWith('/') ? 0.5 : t.endsWith('.') ? 1.5 : +t.slice(1) || 1);
const whichRhythm = n => pick(BARS, n).map(b => ask('Kateri ritem slišiš?', b, shuffle(BARS.filter(x => x !== b)).slice(0, 1),
  { staff: true, play: b.split(' ').map(t => ({ midi: G, beats: beatsOf(t) })) }));
const sameMotif = n => times(n, () => {
  const a = pick(FIVE, 3), same = rnd(2), b = [...a];
  if (!same) b[2] = one(FIVE.filter(m => m !== a[2] && m !== a[1]));
  return { q: 'Sta melodiji enaki ali različni?', options: ['= Enaki', '≠ Različni'], answer: same ? 0 : 1, play: [...tones(a), { beats: 1 }, ...tones(b)] };
});
const mood = n => times(n, () => {
  const r = 60 + rnd(5), dur = rnd(2);
  return { q: 'Zveni veselo ali žalostno?', options: ['😀 Veselo', '😢 Žalostno'], answer: dur ? 0 : 1, play: tones([r, r + (dur ? 4 : 3), r + 7, r + (dur ? 4 : 3), r]) };
});

// --- naključne melodije ---
export function melody(pool, bars, jump) {
  let i = 0;
  const go = () => {
    let j;
    do j = i + (1 + rnd(jump)) * (rnd(2) ? 1 : -1); while (j < 0 || j >= pool.length);
    i = j; return tokenOf(pool[i]);
  };
  const out = times(bars, b => (b ? times(4, go) : [tokenOf(pool[0]), ...times(3, go)]).join(' '));
  return `${out.join(' | ')} | ${tokenOf(pool[0])}4`;
}
const secret = (id, title, pool, bars, jump, extra) => () => [{ type: 'song', song: { id, title, bpm: 80, hide: true, notes: melody(pool, bars, jump), ...extra } }];
const surpriseRhythm = () => times(4, () => `${one(['G G', 'G2', 'G/ G/ G', 'G G/ G/', 'G. G/', 'G -'])} ${one(['G G', 'G2', 'G G/ G/', 'G -'])}`).join(' | ');

const quick = (kind, pool, text, goals, extra) => () => [
  { type: 'info', text: `${text} Ko pritisneš Naprej, začne teči minuta.`, keys: pool, ...extra },
  { type: 'timed', kind, pool, text: 'Hitro, hitro!', seconds: 60, goals, ...extra }];
const keys = (type, pool, n, text, extra) => () => [{ type, targets: pick(pool, n), text, ...extra }];
const choice = f => () => [{ type: 'choice', items: f() }];
const bass = { clef: 'bass', fingers: LEFT_FINGERS };
const rhythm = { group: 'Ritem', mode: 'play', meter: 4, bpm: 84 };
const hands = { group: 'Prsti', meter: 4, bpm: 88 };
const left = { group: 'Leva roka', meter: 4, bpm: 80, ...bass };
const SCALE = { 60: 1, 62: 2, 64: 3, 65: 1, 67: 2, 69: 3, 71: 4, 72: 5 };

export const GROUPS = ['Igre', 'Tipke in note', 'Posluh', 'Ritem', 'Prsti', 'Leva roka'];
export const EXERCISES = [
  { id: 'v-minuta-tipke', group: 'Igre', icon: '⏱️', title: 'Hitra minuta: tipke', sub: 'poišči jih čim več', make: quick('find', OCT, 'Pritisni čim več pravih tipk.', [12, 22]) },
  { id: 'v-minuta-note', group: 'Igre', icon: '🚀', title: 'Hitra minuta: note', sub: 'preberi jih čim več', make: quick('read', OCT, 'Preberi čim več not.', [10, 18]) },
  { id: 'v-spomin', group: 'Igre', icon: '🧠', title: 'Spomin', sub: 'vsakič ena nota več', make: () => { const s = pick(FIVE, 6); return [{ type: 'echo', lit: true, seqs: times(6, i => s.slice(0, i + 1)), text: 'Poslušaj in ponovi. Vsakič je ena nota več.' }]; } },
  { id: 'v-skrivna-1', group: 'Igre', icon: '🕵️', title: 'Skrivna melodija 1', sub: 'vsakič nova · C do G', make: secret('v-skrivna-1', 'Skrivna melodija 1', FIVE, 2, 1) },
  { id: 'v-skrivna-2', group: 'Igre', icon: '🕵️', title: 'Skrivna melodija 2', sub: 'vsakič nova · s skoki', make: secret('v-skrivna-2', 'Skrivna melodija 2', FIVE, 4, 2) },
  { id: 'v-skrivna-3', group: 'Igre', icon: '🕵️', title: 'Skrivna melodija 3', sub: 'vsakič nova · cela oktava', make: secret('v-skrivna-3', 'Skrivna melodija 3', OCT, 4, 3) },

  { id: 'v-tipke-1', group: 'Tipke in note', icon: '🔎', title: 'Najdi tipko 1', sub: 'C do G', make: keys('find', FIVE, 8, 'Pritisni pravo tipko.') },
  { id: 'v-tipke-2', group: 'Tipke in note', icon: '🔎', title: 'Najdi tipko 2', sub: 'C do C', make: keys('find', OCT, 10, 'Pritisni pravo tipko.') },
  { id: 'v-tipke-3', group: 'Tipke in note', icon: '🔎', title: 'Najdi tipko 3', sub: 'črne tipke', make: keys('find', [61, 63, 66, 68, 70], 8, 'Poišči črno tipko.') },
  { id: 'v-note-1', group: 'Tipke in note', icon: '🎼', title: 'Preberi noto 1', sub: 'C do G', make: keys('read', FIVE, 8, 'Katera nota je to? Pritisni jo.') },
  { id: 'v-note-2', group: 'Tipke in note', icon: '🎼', title: 'Preberi noto 2', sub: 'C do C', make: keys('read', OCT, 10, 'Katera nota je to? Pritisni jo.') },
  { id: 'v-note-3', group: 'Tipke in note', icon: '🎼', title: 'Preberi noto 3', sub: 'visoke note', make: keys('read', HIGH, 8, 'Katera visoka nota je to?') },
  { id: 'v-note-4', group: 'Tipke in note', icon: '🎼', title: 'Preberi noto 4', sub: 'višaji in nižaj', make: keys('read', [60, 61, 62, 63, 65, 66, 67, 68, 70], 10, 'Pazi na višaj in nižaj.') },
  { id: 'v-ime', group: 'Tipke in note', icon: '🏷️', title: 'Kako ti je ime?', sub: 'izberi ime note', make: choice(() => nameIt(OCT, 8)) },
  { id: 'v-korak', group: 'Tipke in note', icon: '🐸', title: 'Korak ali skok', sub: 'primerjaj dve noti', make: choice(() => stepSkip(8)) },
  { id: 'v-dobe', group: 'Tipke in note', icon: '🔢', title: 'Štej dobe', sub: 'kako dolga je nota', make: choice(() => howLong(8)) },

  { id: 'v-gor-dol', group: 'Posluh', icon: '🎢', title: 'Gor ali dol', sub: 'kam gre melodija', make: choice(() => upDown(6)) },
  { id: 'v-visje-1', group: 'Posluh', icon: '🐦', title: 'Višje ali nižje 1', sub: 'veliki skoki', make: choice(() => higher(8, [5, 7, 9])) },
  { id: 'v-visje-2', group: 'Posluh', icon: '🐻', title: 'Višje ali nižje 2', sub: 'majhni koraki', make: choice(() => higher(8, [1, 2, 3])) },
  { id: 'v-enako', group: 'Posluh', icon: '👯', title: 'Enaki ali različni', sub: 'primerjaj melodiji', make: choice(() => sameMotif(6)) },
  { id: 'v-razpolozenje', group: 'Posluh', icon: '🎭', title: 'Veselo ali žalostno', sub: 'dur in mol', make: choice(() => mood(8)) },
  { id: 'v-ton-1', group: 'Posluh', icon: '👂', title: 'Ugani ton 1', sub: 'C, E ali G', make: keys('ear', [C, E, G], 6, 'Poslušaj. Je to C, E ali G? Pritisni tipko.') },
  { id: 'v-ton-2', group: 'Posluh', icon: '👂', title: 'Ugani ton 2', sub: 'C do G', make: keys('ear', FIVE, 8, 'Poslušaj in poišči ton od C do G.') },
  { id: 'v-odmev-1', group: 'Posluh', icon: '🦜', title: 'Odmev 1', sub: 'glej, poslušaj, ponovi', make: () => [{ type: 'echo', lit: true, seqs: [2, 2, 3, 3, 3].map(n => pick([C, D, E], n)), text: 'Poslušaj in ponovi za mano.' }] },
  { id: 'v-odmev-2', group: 'Posluh', icon: '🦜', title: 'Odmev 2', sub: 'štiri note', make: () => [{ type: 'echo', lit: true, seqs: [3, 3, 4, 4, 4].map(n => pick(FIVE, n)), text: 'Poslušaj in ponovi za mano.' }] },
  { id: 'v-odmev-3', group: 'Posluh', icon: '🦜', title: 'Odmev 3', sub: 'samo po posluhu', make: () => [{ type: 'echo', seqs: [2, 2, 3, 3].map(n => [C, ...pick([D, E, F, G], n - 1)]), text: 'Tipke se ne prižgejo. Prvi ton je vedno C.' }] },

  { id: 'v-ritem-slisim', group: 'Ritem', icon: '🥁', title: 'Kateri ritem slišiš?', sub: 'poslušaj in izberi', make: choice(() => whichRhythm(6)) },
  { id: 'v-ritem-1', icon: '1️⃣', title: 'Ritem 1', sub: 'četrtinke', ...rhythm, notes: 'G G G G | G G G G | G G G G | G4' },
  { id: 'v-ritem-2', icon: '2️⃣', title: 'Ritem 2', sub: 'polovinke', ...rhythm, notes: 'G2 G2 | G G G2 | G2 G G | G2 G2' },
  { id: 'v-ritem-3', icon: '3️⃣', title: 'Ritem 3', sub: 'osminke', ...rhythm, notes: 'G G G/ G/ G | G/ G/ G G/ G/ G | G/ G/ G/ G/ G G | G G G2' },
  { id: 'v-ritem-4', icon: '4️⃣', title: 'Ritem 4', sub: 'pavze', ...rhythm, notes: 'G G G - | G - G - | G G - G | - G G2' },
  { id: 'v-ritem-5', icon: '5️⃣', title: 'Ritem 5', sub: 'valček na tri', ...rhythm, meter: 3, bpm: 100, notes: 'G G G | G2 G | G G G | G3' },
  { id: 'v-ritem-6', icon: '6️⃣', title: 'Ritem 6', sub: 'nota s piko', ...rhythm, notes: 'G. G/ G G | G. G/ G2 | G G G. G/ | G4' },
  { id: 'v-ritem-7', group: 'Ritem', icon: '🎲', title: 'Ritem presenečenja', sub: 'vsakič nov', make: () => [{ type: 'song', mode: 'play', song: { id: 'v-ritem-7', title: 'Ritem presenečenja', bpm: 84, meter: 4, notes: surpriseRhythm() } }] },

  { id: 'v-prsti-1', icon: '🖐️', title: 'Gor in dol', sub: 'vseh pet prstov', ...hands, notes: 'C D E F | G F E D | C D E F | G F E D | C4' },
  { id: 'v-prsti-2', icon: '🏘️', title: 'Sosedje', sub: 'prsti se menjajo', ...hands, notes: 'C/ D/ C/ D/ E2 | D/ E/ D/ E/ F2 | E/ F/ E/ F/ G2 | F/ E/ D/ E/ C2' },
  { id: 'v-prsti-3', icon: '👭', title: 'Dvojčki', sub: 'vsaka nota dvakrat', ...hands, notes: 'C C D D | E E F F | G G F F | E E D D | C4' },
  { id: 'v-prsti-4', icon: '🦘', title: 'Žabji skoki', sub: 'čez eno tipko', ...hands, notes: 'C E D F | E G F D | E C F D | C E C2' },
  { id: 'v-prsti-5', icon: '💪', title: 'Močan mezinec', sub: 'vedno nazaj na G', ...hands, notes: 'C G D G | E G F G | E G D G | C G C2' },
  { id: 'v-lestvica-c', icon: '🪜', title: 'Lestvica C-dur', sub: 'palec gre spodaj', ...hands, fingers: SCALE, notes: "C D E F | G A H C' | C' H A G | F E D C" },
  { id: 'v-lestvica-g', icon: '🪜', title: 'Lestvica G-dur', sub: 'z višajem Fis', ...hands, fingers: { 67: 1, 69: 2, 71: 3, 72: 1, 74: 2, 76: 3, 78: 4, 79: 5 }, notes: "G A H C' | D' E' F#' G' | G' F#' E' D' | C' H A G" },
  { id: 'v-lestvica-f', icon: '🪜', title: 'Lestvica F-dur', sub: 'z nižajem B', ...hands, fingers: { 65: 1, 67: 2, 69: 3, 70: 4, 72: 1, 74: 2, 76: 3, 77: 4 }, notes: "F G A B | C' D' E' F' | F' E' D' C' | B A G F" },
  { id: 'v-akordi', icon: '🌈', title: 'Razloženi akordi', sub: 'C, F in G', ...hands, notes: "C E G E | C E G E | F A C' A | F A C' A | G H D' H | G H D' H | C E G E | C4" },
  { id: 'v-crne', icon: '🐼', title: 'Samo črne tipke', sub: 'zveni kot pravljica', ...hands, notes: 'C# D# F# G# | B G# F# D# | C# D# F# D# | C#4' },
  { id: 'v-polzek', icon: '🐌', title: 'Polžek', sub: 'vse tipke po vrsti', ...hands, notes: 'C C# D D# | E F F# G | G F# F E | D# D C# C' },
  { id: 'v-hanon', icon: '🏃', title: 'Hitri prsti', sub: 'po C. L. Hanonu', ...hands, bpm: 72, notes: "C/ E/ F/ G/ A/ G/ F/ E/ | D/ F/ G/ A/ H/ A/ G/ F/ | E/ G/ A/ H/ C'/ H/ A/ G/ | F/ A/ H/ C'/ D'/ C'/ H/ A/ | G/ H/ C'/ D'/ E'/ D'/ C'/ H/ | C'4" },

  { id: 'v-leva-tipke', group: 'Leva roka', icon: '🔎', title: 'Najdi z levo', sub: 'nizke tipke', make: keys('find', LOW5, 8, 'Z levo roko pritisni pravo tipko.', { clef: 'bass' }) },
  { id: 'v-bas-1', group: 'Leva roka', icon: '🎼', title: 'Basovski ključ 1', sub: 'C do G', make: keys('read', LOW5, 8, 'Katera nizka nota je to?', { clef: 'bass' }) },
  { id: 'v-bas-2', group: 'Leva roka', icon: '🎼', title: 'Basovski ključ 2', sub: 'C do C', make: keys('read', LOW, 10, 'Katera nizka nota je to?', { clef: 'bass' }) },
  { id: 'v-bas-ime', group: 'Leva roka', icon: '🏷️', title: 'Ime v basu', sub: 'izberi ime note', make: choice(() => nameIt(LOW, 8, 'bass')) },
  { id: 'v-leva-5', icon: '🤚', title: 'Leva: pet prstov', sub: 'mezinec na nizkem C', ...left, notes: 'C, D, E, F, | G, F, E, D, | C, E, D, F, | E, G, C,2' },
  { id: 'v-leva-mary', icon: '🐑', title: 'Leva: jagenjček', sub: 'pesem z levo roko', ...left, notes: 'E, D, C, D, | E, E, E,2 | D, D, D,2 | E, G, G,2 | E, D, C, D, | E, E, E, E, | D, D, E, D, | C,4' },
  { id: 'v-leva-lestvica', icon: '🪜', title: 'Leva: lestvica', sub: 'od C do C', ...left, fingers: { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1, 57: 3, 59: 2, 60: 1 }, notes: 'C, D, E, F, | G, A, H, C | C H, A, G, | F, E, D, C,' },
  { id: 'v-leva-akordi', icon: '🌈', title: 'Leva: akordi', sub: 'spremljava', ...left, fingers: {}, notes: 'C, E, G, E, | F, A, C A, | G, F, E, D, | C,4' },
  { id: 'v-leva-skrivna', group: 'Leva roka', icon: '🕵️', title: 'Leva: skrivna melodija', sub: 'vsakič nova', make: secret('v-leva-skrivna', 'Leva: skrivna melodija', LOW5, 3, 2, bass) }
];
