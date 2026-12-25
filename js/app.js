import { h } from './dom.js';
import { FOLK, POP } from './songs.js';
import { LESSONS } from './lessons.js';
import { EXERCISES, GROUPS } from './exercises.js';
import { buildSong, noteName } from './music.js';
import { Player } from './player.js';
import { Lesson } from './lesson.js';
import { audio, startMic, stopMic, micInfo, tracker } from './audio.js';
import { store, save } from './store.js';

const root = document.getElementById('app');
const folk = FOLK.map(buildSong), pop = POP.map(buildSong);
const drills = EXERCISES.map(x => (x.notes ? buildSong(x) : x)), builtin = [...folk, ...pop, ...drills.filter(x => x.notes)];
const ios = 'standalone' in navigator && navigator.maxTouchPoints > 1;
let view = null, tab = 'vadnica';

function show(v) {
  view?.destroy?.();
  view = v;
  root.replaceChildren(v.el);
  v.mount?.();
}
const goHome = () => { stopMic(); show(home()); };
const applySettings = () => { tracker.threshold = [0.04, 0.02, 0.01, 0.005, 0.0025][store.settings.sensitivity - 1]; };

const starRow = id => {
  const n = store.stars[id] || 0;
  return h('span', { class: 'stars', 'aria-label': `${n} od 3 zvezdic` }, '★'.repeat(n), h('i', {}, '★'.repeat(3 - n)));
};
const openSong = song => show(new Player(song, { onExit: goHome, mode: song.mode }));
const openDrill = x => (x.notes ? openSong(x) : show(new Lesson({ ...x, exercise: true }, builtin, goHome, () => openDrill(x))));
const LESSON_PARTS = { l1: 'Začetek', l11: 'Naprej', l20: 'Leva roka in izpit' };

function songCard(song, extra) {
  return h('div', { class: 'cardwrap' }, h('button', { class: 'tile', onclick: () => openSong(song) },
    h('span', { class: 'level', 'aria-label': `Težavnost ${song.level || 1}` }, '●'.repeat(song.level || 1)),
    h('strong', {}, song.title), h('small', {}, song.sub || ''), starRow(song.id)), extra);
}

function home() {
  const nextLesson = LESSONS.find(l => !store.stars[l.id]);
  const content = {
    vadnica: () => LESSONS.flatMap((l, i) => [...(LESSON_PARTS[l.id] ? [h('h2', {}, LESSON_PARTS[l.id])] : []), h('button', { class: `tile lessontile ${l === nextLesson ? 'next' : ''}`, onclick: () => show(new Lesson(l, builtin, goHome)) },
      h('span', { class: 'num' }, `${i + 1}`), h('span', { class: 'ic' }, l.icon), h('strong', {}, l.title), h('small', {}, l.sub), starRow(l.id))]),
    vaje: () => GROUPS.flatMap(g => [h('h2', {}, g), ...drills.filter(x => x.group === g).map(x => h('button', { class: 'tile', onclick: () => openDrill(x) },
      h('span', { class: 'ic' }, x.icon), h('strong', {}, x.title), h('small', {}, x.sub), store.best[x.id] ? h('small', {}, `Rekord: ${store.best[x.id]}`) : null, starRow(x.id)))]),
    ljudske: () => folk.map(x => songCard(x)),
    znane: () => pop.map(x => songCard(x)),
    moje: () => [
      h('button', { class: 'tile add', onclick: () => show(editor()) }, h('span', { class: 'ic' }, '＋'), h('strong', {}, 'Dodaj pesem')),
      ...store.custom.map(def => songCard(buildSong(def), h('button', { class: 'edit', 'aria-label': `Uredi ${def.title}`, onclick: () => show(editor(def)) }, '✎')))]
  };
  const tabs = [['vadnica', 'Vadnica'], ['vaje', 'Vaje'], ['ljudske', 'Ljudske'], ['znane', 'Znane'], ['moje', 'Moje pesmi']];
  return { name: 'home', el: h('section', { class: 'home' },
    h('header', { class: 'bar' }, h('h1', { class: 'logo' }, 'Klavir'),
      h('nav', {}, tabs.map(([id, t]) => h('button', { class: `tab ${tab === id ? 'active' : ''}`, onclick: () => { tab = id; goHome(); } }, t))),
      h('button', { class: 'icon', 'aria-label': 'Nastavitve', onclick: () => show(settings()) }, '⚙')),
    h('div', { class: 'grid' }, content[tab]())) };
}

function editor(def) {
  const title = h('input', { value: def?.title || '', placeholder: 'Naslov pesmi', maxLength: 60 });
  const bpm = h('input', { type: 'number', min: 40, max: 200, value: def?.bpm || 90 });
  const notes = h('textarea', { rows: 4, value: def?.notes || '', placeholder: "C D E C | C D E C | E F G2", spellcheck: false });
  const lyrics = h('textarea', { rows: 2, value: def?.lyrics || '', placeholder: 'Neobvezno: Moj- ster Ja- ka …' });
  const err = h('p', { class: 'err', role: 'alert' });
  const read = () => {
    const d = { id: def?.id || `moja-${Date.now()}`, title: title.value.trim(), sub: 'moja pesem', level: 1,
      bpm: Math.min(200, Math.max(40, +bpm.value || 90)), notes: notes.value.trim(), lyrics: lyrics.value.trim() };
    if (!d.title) throw new Error('Vpiši naslov');
    return [d, buildSong(d)];
  };
  const saveSong = () => {
    try {
      const [d] = read();
      const i = store.custom.findIndex(x => x.id === d.id);
      if (i >= 0) store.custom[i] = d; else store.custom.push(d);
      save(); tab = 'moje'; goHome();
    } catch (e) { err.textContent = e.message; }
  };
  return { el: h('section', { class: 'form' },
    h('header', { class: 'bar' }, h('button', { class: 'icon', 'aria-label': 'Nazaj', onclick: goHome }, '‹'), h('h1', {}, def ? 'Uredi pesem' : 'Nova pesem'),
      def ? h('button', { class: 'btn', onclick: () => { if (confirm(`Izbrišem »${def.title}«?`)) { store.custom = store.custom.filter(x => x.id !== def.id); save(); goHome(); } } }, 'Izbriši') : null,
      h('button', { class: 'btn primary', onclick: saveSong }, 'Shrani')),
    h('div', { class: 'fields' }, err,
      h('label', {}, 'Naslov', title), h('label', {}, 'Hitrost (udarcev na minuto)', bpm), h('label', {}, 'Note', notes),
      h('p', { class: 'help' }, "C D E F G A H so note, B je znižani H. C' je visoki C, G, z vejico je nizki G, C# je višaj. G/ traja pol dobe, G2 dve dobi, G. dobo in pol, - je pavza, | je taktnica."),
      h('label', {}, 'Besedilo po zlogih', lyrics),
      h('p', { class: 'help' }, 'Zloge loči s presledki, en zlog za vsako noto. _ pomeni noto brez zloga.'))) };
}

function settings() {
  const st = store.settings;
  const toggle = (key, label) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: st[key], onchange: e => { st[key] = e.target.checked; save(); } }), label);
  const heard = h('div', { class: 'heard' }, '–'), meter = h('i'), info = h('p', { class: 'help' });
  let raf;
  const v = { el: h('section', { class: 'form' },
    h('header', { class: 'bar' }, h('button', { class: 'icon', 'aria-label': 'Nazaj', onclick: goHome }, '‹'), h('h1', {}, 'Nastavitve')),
    h('div', { class: 'fields' },
      h('h2', {}, 'Mikrofon'),
      h('div', { class: 'mictest' }, h('button', { class: 'btn primary', onclick: async () => {
        heard.textContent = (await startMic(m => { heard.textContent = noteName(m); })) ? '🎤' : 'Ni dovoljenja';
        const loop = () => { meter.style.width = `${Math.max(0, Math.min(100, 100 + 25 * Math.log10(tracker.level / 0.1 + 1e-9)))}%`; info.textContent = micInfo(); raf = requestAnimationFrame(loop); };
        cancelAnimationFrame(raf); loop();
      } }, 'Preizkusi'), heard, h('div', { class: 'meter' }, meter)), info,
      h('label', {}, 'Občutljivost', h('input', { type: 'range', min: 1, max: 5, value: st.sensitivity, oninput: e => { st.sensitivity = +e.target.value; save(); applySettings(); } })),
      toggle('strictOctave', 'Zahtevaj pravo oktavo'),
      h('h2', {}, 'Prikaz'),
      toggle('noteNames', 'Imena not nad črtovjem'), toggle('keyNames', 'Imena na tipkah'), toggle('voice', 'Beri navodila na glas'),
      h('h2', {}, 'Napredek'),
      h('button', { class: 'btn', onclick: () => { if (confirm('Izbrišem vse zvezdice?')) { store.stars = {}; store.best = {}; save(); goHome(); } } }, 'Izbriši zvezdice'),
      ios && !navigator.standalone ? h('p', { class: 'help' }, 'iPad: v Safariju pritisni Deli in izberi »Dodaj na začetni zaslon«. Potem deluje kot aplikacija, tudi brez interneta.') : null)),
    destroy() { cancelAnimationFrame(raf); } };
  return v;
}

// Safari zvok dovoli šele po dotiku.
for (const e of ['touchend', 'click']) document.addEventListener(e, () => audio(), { passive: true });
if (!window.Android && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Ne bo delalo brez povezave:', e.message));

// Gumb Nazaj na Androidu
window.appBack = () => { if (view?.name === 'home') return false; goHome(); return true; };
document.addEventListener('visibilitychange', () => { if (document.hidden && view?.name !== 'home') goHome(); });

applySettings();
goHome();
