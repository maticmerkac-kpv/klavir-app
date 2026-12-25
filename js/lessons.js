import { upDown, stepSkip, LEFT_FINGERS } from './exercises.js';
// Koraki: info (razlaga), find (poišči tipko), read (preberi noto s črtovja), song (zaigraj),
// ear (poišči slišani ton), echo (ponovi zaporedje), choice (izberi odgovor). make() naredi nove korake ob vsakem zagonu.
const C = 60, D = 62, E = 64, F = 65, G = 67, A = 69, H = 71, C2 = 72;
export const LESSONS = [
  { id: 'l1', icon: '🎹', title: 'Spoznaj klavir', sub: 'črne in bele tipke', steps: [
    { type: 'info', text: 'Živjo! Klavir ima bele in črne tipke. Pritisni nekaj tipk in poslušaj.', keys: [] },
    { type: 'info', text: 'Črne tipke so v skupinah: dve, potem tri, pa spet dve in tri.', keys: [61, 63, 66, 68, 70] },
    { type: 'info', text: 'Levo od dveh črnih tipk je doma nota C.', keys: [C] },
    { type: 'find', targets: [C, C], text: 'Poišči in pritisni C.' } ] },
  { id: 'l2', icon: '✋', title: 'Prvi trije toni', sub: 'C, D in E', steps: [
    { type: 'info', text: 'Prsti imajo številke. Palec je 1, kazalec 2, sredinec 3, prstanec 4, mezinec 5.', hand: true, keys: [C, D, E, F, G] },
    { type: 'info', text: 'Palec desne roke položi na C. Kazalec gre na D, sredinec na E.', keys: [C, D, E] },
    { type: 'find', targets: [C, D, E, D, C, E, C], text: 'Pritisni pravo tipko.' } ] },
  { id: 'l3', icon: '🎼', title: 'Notno črtovje', sub: 'kje stanujejo note', steps: [
    { type: 'info', text: 'Note pišemo na pet črt. Višje ko je nota, višji je zvok.', notes: 'C D E F G A H C\'' },
    { type: 'info', text: 'C stoji pod črtami na svoji mali črtici.', notes: 'C' },
    { type: 'info', text: 'D visi tik pod spodnjo črto. E sedi na spodnji črti.', notes: 'D E' },
    { type: 'read', targets: [C, E, D, C, D, E], text: 'Katera nota je to? Pritisni jo.' } ] },
  { id: 'l4', icon: '🖐️', title: 'Še F in G', sub: 'vseh pet prstov', steps: [
    { type: 'info', text: 'Prstanec gre na F, mezinec na G. Zdaj igra vseh pet prstov.', keys: [C, D, E, F, G] },
    { type: 'info', text: 'F je v prvem prostoru. G je na drugi črti, tam, kjer se zavije violinski ključ.', notes: 'F G' },
    { type: 'find', targets: [F, G, F, E, G, C], text: 'Pritisni pravo tipko.' },
    { type: 'read', targets: [G, F, E, G, C, F], text: 'Katera nota je to?' } ] },
  { id: 'l5', icon: '⭐', title: 'Prva pesem', sub: 'Žuta kuča', steps: [
    { type: 'info', text: 'Zaigraj svojo prvo ljudsko pesem. Dovolj so trije toni: E, F in G.', keys: [E, F, G] },
    { type: 'song', id: 'zuta-kuca' } ] },
  { id: 'l6', icon: '🥁', title: 'Kratke in dolge note', sub: 'ritem', steps: [
    { type: 'info', text: 'Polna nota z vratom traja eno dobo. To je četrtinka.', notes: 'G G G G' },
    { type: 'info', text: 'Prazna nota traja dve dobi. To je polovinka. Drži jo in štej ena, dva.', notes: 'G2 G2' },
    { type: 'info', text: 'Nota z zastavico je hitra. V eno dobo gresta dve. To je osminka.', notes: 'G/ G/ G/ G/ G2' },
    { type: 'song', id: 'jagenjcek' } ] },
  { id: 'l7', icon: '🐸', title: 'Marko skače', sub: 'pet tonov skupaj', steps: [
    { type: 'read', targets: [E, G, F, D, C], text: 'Za ogrevanje preberi note.' },
    { type: 'song', id: 'marko-skace' } ] },
  { id: 'l8', icon: '🦉', title: 'Nova nota A', sub: 'Čuk se je oženil', steps: [
    { type: 'info', text: 'A je desno od G. Na črtovju je v drugem prostoru.', notes: 'A', keys: [A] },
    { type: 'find', targets: [A, G, A, F], text: 'Pritisni pravo tipko.' },
    { type: 'song', id: 'cuk' } ] },
  { id: 'l9', icon: '🏠', title: 'H in visoki C', sub: 'cela lestvica', steps: [
    { type: 'info', text: 'Za A pride H, potem pa spet C. Vsi toni od C do C so lestvica.', notes: "C D E F G A H C'", keys: [H, C2] },
    { type: 'read', targets: [A, H, C2, H, G, C2], text: 'Katera nota je to?' },
    { type: 'song', id: 'smentana-muha' } ] },
  { id: 'l10', icon: '🏆', title: 'Veliki izpit', sub: 'vse note', steps: [
    { type: 'read', targets: [C, G, E, A, D, H, F, C2, E, G], text: 'Pokaži, kaj znaš!' },
    { type: 'song', id: 'ringa-raja' } ] },
  { id: 'l11', icon: '🐾', title: 'Korak in skok', sub: 'kako hodijo note', make: () => [
    { type: 'info', text: 'Korak je na sosednjo tipko. Na črtovju gre nota s črte v prostor ali obratno.', notes: 'C D E F G' },
    { type: 'info', text: 'Skok preskoči eno tipko. Nota gre s črte na črto ali iz prostora v prostor.', notes: 'C E G' },
    { type: 'choice', items: stepSkip(5) },
    { type: 'song', id: 'v-prsti-4' } ] },
  { id: 'l12', icon: '🤫', title: 'Pavza', sub: 'tudi tišina je glasba', steps: [
    { type: 'info', text: 'Ta znak je pavza. Eno dobo si čisto tiho, potem igraš naprej.', notes: 'G - G -' },
    { type: 'song', id: 'v-ritem-4', mode: 'play' } ] },
  { id: 'l13', icon: '💃', title: 'Na tri', sub: 'valček in nota s piko', steps: [
    { type: 'info', text: 'Štej ena, dva, tri. Tako gre valček.', notes: 'G G G | G G G' },
    { type: 'info', text: 'Prazna nota s piko traja tri dobe.', notes: 'G3 | G3' },
    { type: 'song', id: 'izidor' } ] },
  { id: 'l14', icon: '👂', title: 'Dobra ušesa', sub: 'poslušaj in ponovi', make: () => [
    { type: 'info', text: 'Glasbeniki najprej dobro poslušajo. Pripravi ušesa!' },
    { type: 'choice', items: upDown(3) },
    { type: 'ear', targets: [C, G, C, E, G], text: 'Je to C, E ali G? Pritisni tipko.' },
    { type: 'echo', lit: true, seqs: [[C, D], [C, E], [E, D, C], [C, E, G]], text: 'Poslušaj in ponovi za mano.' } ] },
  { id: 'l15', icon: '🪜', title: 'Lestvica C-dur', sub: 'palec gre spodaj', steps: [
    { type: 'info', text: 'Lestvica ima osem tonov, prstov je pa samo pet. Po E gre palec pod prsti na F.', keys: [C, D, E, F], fingers: { 60: 1, 62: 2, 64: 3, 65: 1 } },
    { type: 'info', text: 'Od F naprej igrajo spet vsi prsti po vrsti, do mezinca na visokem C.', keys: [F, G, A, H, C2], fingers: { 65: 1, 67: 2, 69: 3, 71: 4, 72: 5 } },
    { type: 'song', id: 'v-lestvica-c' } ] },
  { id: 'l16', icon: '♯', title: 'Višaj', sub: 'črna tipka Fis', steps: [
    { type: 'info', text: 'Višaj pred noto pomeni: igraj tipko desno od nje. F z višajem je Fis.', notes: 'F F#' },
    { type: 'find', targets: [65, 66, 67, 66], text: 'Pritisni pravo tipko.' },
    { type: 'read', targets: [66, 65, 66, 61, 60], text: 'Pazi na višaj. Katera nota je to?' },
    { type: 'song', id: 'v-lestvica-g' } ] },
  { id: 'l17', icon: '♭', title: 'Nižaj', sub: 'črna tipka B', steps: [
    { type: 'info', text: 'Nižaj pred noto pomeni: igraj tipko levo od nje. H z nižajem je B.', notes: 'H B' },
    { type: 'find', targets: [71, 70, 69, 70], text: 'Pritisni pravo tipko.' },
    { type: 'read', targets: [70, 71, 70, 69], text: 'Pazi na nižaj. Katera nota je to?' },
    { type: 'song', id: 'v-lestvica-f' } ] },
  { id: 'l18', icon: '🌈', title: 'Akord', sub: 'trije prijatelji', steps: [
    { type: 'info', text: 'C, E in G so prijatelji. Skupaj so akord C. Pritisni vse tri hkrati in poslušaj.', keys: [C, E, G], fingers: { 60: 1, 64: 3, 67: 5 } },
    { type: 'find', targets: [C, E, G, E, C], text: 'Zdaj pa enega za drugim.' },
    { type: 'song', id: 'v-akordi' } ] },
  { id: 'l19', icon: '🦅', title: 'Visoke note', sub: 'nad visokim C', steps: [
    { type: 'info', text: 'Po visokem C gredo note naprej: D, E, F in G.', notes: "C' D' E' F' G'" },
    { type: 'read', targets: [C2, 74, 76, 74, 77, 79], text: 'Katera visoka nota je to?' },
    { type: 'song', id: 'rojstni-dan' } ] },
  { id: 'l20', icon: '🤚', title: 'Leva roka', sub: 'nizki toni', steps: [
    { type: 'info', text: 'Leva roka igra nizke tone. Mezinec položi na nizki C, palec pride na G.', keys: [48, 50, 52, 53, 55], fingers: LEFT_FINGERS, clef: 'bass' },
    { type: 'find', targets: [48, 50, 52, 53, 55, 52, 48], text: 'Pritisni z levo roko.', clef: 'bass' },
    { type: 'song', id: 'v-leva-5' } ] },
  { id: 'l21', icon: '🐳', title: 'Basovski ključ', sub: 'note za levo roko', steps: [
    { type: 'info', text: 'To je basovski ključ. Piki objemata črto, na kateri je doma F.', notes: 'F,', clef: 'bass' },
    { type: 'info', text: 'Nizki C je v drugem prostoru.', notes: 'C, D, E, F, G,', clef: 'bass' },
    { type: 'read', targets: [48, 53, 50, 55, 52, 48], text: 'Katera nizka nota je to?', clef: 'bass' },
    { type: 'song', id: 'v-leva-mary' } ] },
  { id: 'l22', icon: '🧗', title: 'Leva do srednjega C', sub: 'cela lestvica', steps: [
    { type: 'info', text: 'Srednji C je nad črtovjem na svoji črtici. Tam se srečata obe roki.', notes: 'G, A, H, C', clef: 'bass' },
    { type: 'read', targets: [57, 59, 60, 55, 59, 48], text: 'Katera nota je to?', clef: 'bass' },
    { type: 'song', id: 'v-leva-lestvica' } ] },
  { id: 'l23', icon: '🎻', title: 'Prava skladba', sub: 'Oda radosti', steps: [
    { type: 'info', text: 'To melodijo je napisal Beethoven. Vadi počasi, noto za noto.', notes: 'E E F G' },
    { type: 'song', id: 'oda' } ] },
  { id: 'l24', icon: '👑', title: 'Mojstrski izpit', sub: 'vse skupaj', make: () => [
    { type: 'read', targets: [C, H, 66, E, 70, C2, 76], text: 'Preberi vse note!' },
    { type: 'read', targets: [48, 55, 52, 60], text: 'Zdaj pa basovski ključ.', clef: 'bass' },
    { type: 'choice', items: stepSkip(3) },
    { type: 'echo', lit: true, seqs: [[C, E, G], [G, F, E, D], [C, G, E, C]], text: 'Poslušaj in ponovi za mano.' },
    { type: 'song', id: 'v-hanon' } ] }
];
