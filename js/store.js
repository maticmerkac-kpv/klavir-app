const KEY = 'klavir';
const DEFAULTS = { stars: {}, best: {}, custom: [], settings: { keyNames: true, noteNames: true, strictOctave: false, voice: true, sensitivity: 3, speed: 0.75 } };
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    return { ...structuredClone(DEFAULTS), ...d, settings: { ...DEFAULTS.settings, ...d.settings } };
  } catch { return structuredClone(DEFAULTS); }
}
export const store = load();
export const save = () => localStorage.setItem(KEY, JSON.stringify(store));
export function setStars(id, n) { if (n > (store.stars[id] || 0)) { store.stars[id] = n; save(); } }
