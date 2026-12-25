// Zapis not: C D E F G A H, ' = oktavo višje, , = oktavo nižje, # = višaj, b = nižaj (B = znižani H),
// "-" = pavza. Dolžina: brez = 1 doba, / = pol dobe, 2 = dve dobi, . = doba in pol. "|" = taktnica.
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'H'];
const SEMI = [0, 2, 4, 5, 7, 9, 11];
const TOKEN = /^(-|[A-Ha-h])(#|b)?('*|,*)(\d+(?:\.\d+)?)?([/.])?$/;

export const COLORS = { C: '#e5484d', D: '#f08c00', E: '#d4a800', F: '#2f9e44', G: '#1098ad', A: '#4263eb', H: '#9c36b5' };

export function parseNotes(text) {
  const notes = [], bars = [];
  let beat = 0;
  for (const tok of text.trim().split(/\s+/).filter(Boolean)) {
    if (tok === '|') { bars.push(beat); continue; }
    const m = TOKEN.exec(tok);
    if (!m) throw new Error(`Ne razumem note »${tok}«`);
    let beats = m[4] ? parseFloat(m[4]) : 1;
    if (m[5] === '/') beats /= 2;
    if (m[5] === '.') beats *= 1.5;
    if (!(beats > 0 && beats <= 16)) throw new Error(`Napačna dolžina pri »${tok}«`);
    if (m[1] === '-') { notes.push({ rest: true, beats, start: beat }); beat += beats; continue; }
    let letter = m[1].toUpperCase(), acc = m[2] || '';
    if (letter === 'B') { letter = 'H'; acc = 'b'; }
    const i = LETTERS.indexOf(letter);
    const oct = 4 + (m[3][0] === "'" ? m[3].length : -m[3].length);
    const midi = 12 * (oct + 1) + SEMI[i] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0);
    if (midi < 48 || midi > 84) throw new Error(`Nota »${tok}« je izven obsega`);
    notes.push({ midi, letter, acc, step: oct * 7 + i, beats, start: beat });
    beat += beats;
  }
  if (!notes.some(n => !n.rest)) throw new Error('Pesem nima not');
  return { notes, bars, length: beat };
}

export function buildSong(def) {
  const parsed = parseNotes(def.notes);
  const played = parsed.notes.filter(n => !n.rest);
  if (def.lyrics) {
    const syl = def.lyrics.trim().split(/\s+/);
    if (syl.length !== played.length)
      throw new Error(`Besedilo ima ${syl.length} zlogov, not pa je ${played.length}`);
    played.forEach((n, i) => { n.syl = syl[i] === '_' ? '' : syl[i]; });
  }
  return { bpm: 90, ...def, ...parsed, played };
}

export function noteName(midi) {
  return ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'][midi % 12];
}
export const isBlack = midi => [1, 3, 6, 8, 10].includes(midi % 12);
export const freq = midi => 440 * 2 ** ((midi - 69) / 12);
export const colorOf = midi => COLORS[noteName(midi)[0] === 'B' ? 'H' : noteName(midi)[0]];
// Obratno od parseNotes: ton v zapis, npr. 72 -> C'
export const tokenOf = midi => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'B', 'H'][midi % 12]
  + (midi >= 60 ? "'".repeat(Math.floor(midi / 12) - 5) : ','.repeat(5 - Math.floor(midi / 12)));
