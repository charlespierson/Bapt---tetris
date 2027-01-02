'use strict';
/* Les boutons au choix : gâchettes du téléphone, manette, clavier, boutons de volume. Pour chaque action, le joueur appuie sur le bouton qu'il veut ; l'écran tactile marche toujours en même temps.
   Trois sources : les touches vues par la page (k:), celles que l'appli Android attrape avant le téléphone (n: et s:, voir TouchesPlugin.java), et les manettes (g:).
   Certains téléphones de jeu ne donnent pas leurs gâchettes aux applis : leur menu de jeu appuie sur l'écran à leur place. L'aide explique comment les poser sur les boutons du jeu. */
Object.assign(I18N.fr, { tcL: 'Gâchettes, manette', tcGo: 'Choisir mes boutons', tcTitle: 'Mes boutons', tcP: 'Joueur {n}', a_left: 'Gauche', a_right: 'Droite', a_boost: 'Boost', a_item: 'Missile / objet', a_back: 'Marche arrière', tcNone: 'À l\'écran', tcPress: 'Appuie sur le bouton…', tcHow: 'Touche une ligne, puis appuie sur le bouton de ton choix : gâchette du téléphone, manette, clavier, volume. Les boutons à l\'écran marchent toujours.', tcTry: 'Essaie-les ici : la ligne s\'allume quand le bouton marche.', tcReset: 'Tout effacer', tcMiss: 'Rien reçu. Si c\'est une gâchette, regarde l\'aide juste en dessous.', tcTrig: 'Ma gâchette n\'est pas reconnue', tcTrigHow: 'Sur certains téléphones de jeu (Red Magic par exemple), c\'est le menu de jeu du téléphone qui garde les gâchettes. Lance le jeu depuis ce menu, commence une course, ouvre le réglage des gâchettes et fais glisser chacune sur un bouton du jeu : l\'éclair du boost, l\'objet ou une flèche. Elle appuiera dessus à ta place.', tcApk: 'Pour les boutons de volume et les gâchettes, il faut réinstaller l\'appli une fois.', tcApkGo: 'Installer', tcWeb: 'Les boutons de volume ne marchent que dans l\'appli Android.',
  t_space: 'Espace', t_enter: 'Entrée', t_volp: 'Volume +', t_volm: 'Volume −', t_trigL: 'Gâchette gauche', t_trigR: 'Gâchette droite', t_pad: 'Manette', t_key: 'Bouton', t_stick: 'Stick' });
Object.assign(I18N.en, { tcL: 'Triggers, gamepad', tcGo: 'Choose my buttons', tcTitle: 'My buttons', tcP: 'Player {n}', a_left: 'Left', a_right: 'Right', a_boost: 'Boost', a_item: 'Missile / item', a_back: 'Reverse', tcNone: 'On screen', tcPress: 'Press the button…', tcHow: 'Tap a line, then press the button you want: phone trigger, gamepad, keyboard, volume. The on-screen buttons always work.', tcTry: 'Try them here: the line lights up when the button works.', tcReset: 'Clear all', tcMiss: 'Nothing received. If it is a trigger, see the help just below.', tcTrig: 'My trigger is not recognised', tcTrigHow: 'On some gaming phones (Red Magic for example), the phone\'s own game menu keeps the triggers. Start the game from that menu, begin a race, open the trigger settings and drag each one onto a button of the game: the boost bolt, the item or an arrow. It will press it for you.', tcApk: 'For volume buttons and triggers, the app must be reinstalled once.', tcApkGo: 'Install', tcWeb: 'Volume buttons only work in the Android app.',
  t_space: 'Space', t_enter: 'Enter', t_volp: 'Volume +', t_volm: 'Volume −', t_trigL: 'Left trigger', t_trigR: 'Right trigger', t_pad: 'Gamepad', t_key: 'Button', t_stick: 'Stick' });
const ACTS = ['left', 'right', 'boost', 'item', 'back'], ACT_IN = { left: 'kl', right: 'kr', back: 'kb', boost: 'boost', item: 'fire' }, TC_ID = /^([kns]:[\w ]{1,24}|g:(b\d{1,2}|a\d[+-]))$/;
const TCH = { open: false, p: 0, act: '', until: 0, msg: '', P: null, sent: '', held: new Map(), pad: new Map(), rest: new Map(), lit: {}, back: null };
for (const s of PSET) { const k = s.keys && typeof s.keys === 'object' ? s.keys : {}; s.keys = {}; for (const a of ACTS) s.keys[a] = typeof k[a] === 'string' && TC_ID.test(k[a]) ? k[a] : ''; }

/* ---------- le nom d'un bouton ---------- */
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', '▲', '▼', '◀', '▶'], ANDROID_NAMES = { 19: '▲', 20: '▼', 21: '◀', 22: '▶', 96: 'A', 97: 'B', 98: 'C', 99: 'X', 100: 'Y', 101: 'Z', 102: 'L1', 103: 'R1', 104: 'L2', 105: 'R2', 106: 'L3', 107: 'R3', 108: 'Start', 109: 'Select' };
function keyName(id) {
  const [s, c] = [id[0], id.slice(2)]; if (s === 'g') return T('t_pad') + ' ' + (c[0] === 'b' ? PAD_NAMES[+c.slice(1)] || +c.slice(1) + 1 : T('t_stick') + ' ' + (c[1] % 2 ? c[2] === '-' ? '▲' : '▼' : c[2] === '-' ? '◀' : '▶'));
  if (s === 's') return T('t_key') + ' ' + c; if (s === 'n') { const n = +c; return n === 24 ? T('t_volp') : n === 25 ? T('t_volm') : n === 137 ? T('t_trigL') + ' (F7)' : n === 138 ? T('t_trigR') + ' (F8)' : n > 130 && n < 143 ? 'F' + (n - 130) : n === 62 ? T('t_space') : n === 66 ? T('t_enter') : n > 28 && n < 55 ? String.fromCharCode(36 + n) : n > 6 && n < 17 ? String(n - 7) : ANDROID_NAMES[n] || T('t_key') + ' ' + n; }
  const q = { ArrowLeft: '◀', ArrowRight: '▶', ArrowUp: '▲', ArrowDown: '▼', Space: T('t_space'), Enter: T('t_enter'), AudioVolumeUp: T('t_volp'), AudioVolumeDown: T('t_volm'), VolumeUp: T('t_volp'), VolumeDown: T('t_volm') }[c]; return q || c.replace(/^(Key|Digit)/, '');
}
const keyId = e => 'k:' + ((e.code && e.code !== 'Unidentified' ? e.code : e.key && e.key !== 'Unidentified' ? e.key : 'c' + e.keyCode).replace(/[^\w ]/g, '').slice(0, 24) || 'c' + e.keyCode);

/* ---------- un bouton s'enfonce ou se relâche ---------- */
/* À quelle action sert ce bouton ? only : joueur à qui appartient la manette. */
function keyFor(id, only) { for (const p of [0, 1]) { if ((p && humans === 1 && !TCH.open) || (only !== undefined && p !== only)) continue; for (const a of ACTS) if (PSET[p].keys[a] === id) return [p, a]; } return null; }
const driving = () => (gstate === 'race' || gstate === 'countdown') && !paused && !TCH.open && !profOpen;
function actDown(p, a) { const i = input[p]; if (!driving()) return; i[ACT_IN[a]] = true; }
function actUp(p, a) { if (a !== 'boost' && a !== 'item') input[p][ACT_IN[a]] = false; }
function keyDown(id, only) {
  if (TCH.act) { keySet(id); return true; } const q = keyFor(id, only); if (!q) return false; const k = (only || 0) + id; if (TCH.held.has(k)) return true; TCH.held.set(k, q); if (TCH.open) keyLight(q, true); else actDown(q[0], q[1]); return true;
}
function keyUp(id, only) { const k = (only || 0) + id, q = TCH.held.get(k); if (!q) return false; TCH.held.delete(k); keyLight(q, false); if (![...TCH.held.values()].some(o => o[0] === q[0] && o[1] === q[1])) actUp(q[0], q[1]); return true; }
function keysFree() { for (const q of TCH.held.values()) actUp(q[0], q[1]); TCH.held.clear(); for (const q of TCH.pad.values()) if (q) actUp(q[0], q[1]); TCH.pad.clear(); for (const i of input) i.px = 0; }
/* On passe avant les touches habituelles du clavier (voir KEYS dans ui.js) : un bouton choisi ne fait que ce qu'on lui a demandé. */
const typing = e => e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range';
addEventListener('keydown', e => { if (typing(e)) return; if (TCH.open && e.code === 'Escape') { if (TCH.act) keyCancel(''); else closeTouches(); } else if (TCH.act && e.repeat) {} else if (!keyDown(keyId(e)) || !(TCH.open || driving())) return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
addEventListener('keyup', e => { if (keyUp(keyId(e))) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
addEventListener('blur', keysFree); document.addEventListener('visibilitychange', () => { if (document.hidden) keysFree(); });

/* ---------- les manettes ---------- */
/* Sans rien régler : stick ou croix pour tourner, A ou R2 pour le boost, les autres boutons pour l'objet, L2 pour reculer, Start pour la pause. */
const PAD_DEF = { b0: 'boost', b7: 'boost', b1: 'item', b2: 'item', b3: 'item', b4: 'item', b5: 'item', b6: 'back', b13: 'back', b14: 'left', b15: 'right' };
function padList() { try { return navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected) : []; } catch (e) { return []; } }
function padFrame() {
  const L = padList(); if (!L.length) { if (TCH.pad.size) keysFree(); return; } const own = p => ACTS.some(a => PSET[p].keys[a][0] === 'g'), two = humans === 2 && (gstate !== 'menu' || TCH.open);
  L.forEach((g, r) => {
    const p = !two ? 0 : L.length > 1 ? Math.min(r, 1) : own(0) || !own(1) ? 0 : 1, all = new Map(); g.buttons.forEach((b, i) => { if (i < 24) all.set('b' + i, b.pressed || b.value > .5); });
    let rest = TCH.rest.get(g.index); if (!rest || rest.id !== g.id) { rest = { id: g.id, a: g.axes.map(v => Math.abs(v) > .6 ? v : 0) }; TCH.rest.set(g.index, rest); } g.axes.forEach((v, i) => { if (i < 8) { const d = v - rest.a[i]; if (rest.a[i] && Math.abs(v) < .3) rest.a[i] = 0; all.set('a' + i + '-', d < -.6); all.set('a' + i + '+', d > .6); } });      // une gâchette au repos peut valoir -1 : on regarde l'écart
    for (const [c, on] of all) {
      const k = g.index + c, was = TCH.pad.has(k); if (on === was) continue; if (!on) { const q = TCH.pad.get(k); TCH.pad.delete(k); if (q) { keyLight(q, false); if (![...TCH.pad.values()].some(o => o && o[0] === q[0] && o[1] === q[1])) actUp(q[0], q[1]); } continue; }
      if (TCH.act) { TCH.pad.set(k, null); keySet('g:' + c); continue; } const mine = keyFor('g:' + c, p), d = PAD_DEF[c]; let q = mine || (d && !(TCH.open) ? [p, d] : null); TCH.pad.set(k, q); if (c === 'b9' && !mine && gstate === 'race' && !TCH.open) { setPause($('pause').hidden); continue; } if (!q) continue; if (TCH.open) keyLight(q, true); else actDown(q[0], q[1]);
    }
    const x = g.axes[0] || 0; input[p].px = driving() && !keyFor('g:a0-', p) && !keyFor('g:a0+', p) && Math.abs(x) > .14 ? clamp((x - Math.sign(x) * .14) / .8, -1, 1) : 0;
  });
}

/* ---------- l'appli Android : ce qu'elle doit attraper ---------- */
/* Pendant la course : seulement les boutons choisis. Pendant un choix : tous. Le reste du temps, le volume règle le volume. */
function nativeKeys() {
  const P = TCH.P; if (!P) return; const all = !!TCH.act, L = all || !(TCH.open || driving()) ? [] : [].concat(...PSET.map(s => ACTS.map(a => s.keys[a]))).filter(k => k[0] === 'n' || k[0] === 's'), s = all + L.join(); if (s === TCH.sent) return; TCH.sent = s; P.ecouter({ tout: all, codes: L }).catch(() => {});
}
{ const C = window.Capacitor; if (C && C.Plugins && C.Plugins.Touches && C.isNativePlatform()) { const P = TCH.P = C.Plugins.Touches; P.addListener('touche', e => { if (typeof e.id !== 'string' || !TC_ID.test(e.id)) return; if (e.bas) keyDown(e.id); else keyUp(e.id); }); } }
/* À chaque image. */
function keyFrame() { padFrame(); nativeKeys(); if (TCH.act && performance.now() > TCH.until) keyCancel('tcMiss'); }

/* ---------- la fenêtre des boutons ---------- */
function openTouches(p) { TCH.p = p; TCH.open = true; TCH.act = TCH.msg = ''; keysFree(); const el = $('touches'); el.hidden = false; el.classList.toggle('flip', p === 1 && gstate !== 'menu'); renderTouches(); }
function closeTouches() { if (!TCH.open) return; TCH.open = false; TCH.act = ''; TCH.held.clear(); $('touches').hidden = true; if (cardKind) renderCards(cardKind); }
function keyCancel(msg) { TCH.act = ''; TCH.msg = msg; renderTouches(); }
function keySet(id) { if (!TC_ID.test(id)) return; const a = TCH.act; for (const s of PSET) for (const q of ACTS) if (s.keys[q] === id && !(id[0] === 'g' && s !== PSET[TCH.p])) s.keys[q] = ''; PSET[TCH.p].keys[a] = id; TCH.act = TCH.msg = ''; for (const p of [0, 1]) saveSet(p); renderTouches(); }
function keyLight(q, on) { if (!TCH.open || q[0] !== TCH.p) return; const el = document.querySelector(`#touches [data-tc="set"][data-v="${q[1]}"]`); if (el) el.classList.toggle('lit', on); }
const tcSum = p => { const L = ACTS.map(a => PSET[p].keys[a]).filter(Boolean); return L.length ? L.slice(0, 3).map(keyName).join(', ') + (L.length > 3 ? '…' : '') : ''; };
function renderTouches() {
  const K = PSET[TCH.p].keys, two = gstate === 'menu', any = ACTS.some(a => K[a]), web = !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  $('touches').querySelector('.panel').innerHTML = `<div class="head"><h1>${T('tcTitle')}</h1>${two ? `<div class="seg">${[0, 1].map(p => `<button type="button" data-tc="tab" data-v="${p}" aria-pressed="${p === TCH.p}">${Tn('tcP', { n: p + 1 })}</button>`).join('')}</div>` : ''}</div><div class="help">${T('tcHow')}</div>
    <div class="tcs">${ACTS.map(a => `<div class="tc"><button type="button" data-tc="set" data-v="${a}" class="${TCH.act === a ? 'ask' : ''}"><b>${T('a_' + a)}</b><span>${TCH.act === a ? T('tcPress') : K[a] ? esc(keyName(K[a])) : `<em>${T('tcNone')}</em>`}</span></button>${K[a] ? `<button type="button" class="ghost" data-tc="del" data-v="${a}" aria-label="${T('criDel')}${colon()}${T('a_' + a)}">✕</button>` : ''}</div>`).join('')}</div>
    ${TCH.msg ? `<div class="wait left bad" role="status">${T(TCH.msg)}</div>` : any ? `<div class="wait left">${T('tcTry')}</div>` : ''}${!web && !TCH.P ? `<div class="row"><div class="wait left">${T('tcApk')}</div><button type="button" class="ghost" data-tc="apk">${T('tcApkGo')}</button></div>` : ''}
    <details class="more"${TCH.msg === 'tcMiss' ? ' open' : ''}><summary>${T('tcTrig')}</summary><div class="help">${T('tcTrigHow')}${web ? ' ' + T('tcWeb') : ''}</div></details>
    <div class="row sticky">${any ? `<button type="button" class="ghost" data-tc="reset">${T('tcReset')}</button>` : ''}<button type="button" class="go save" data-tc="close">${svg(BACK_SVG)}<span>${T('back')}</span></button></div>`;
}
$('touches').addEventListener('click', e => {
  const b = e.target.closest('[data-tc]'); if (!b) return; const a = b.dataset.tc, v = b.dataset.v, K = PSET[TCH.p].keys;
  if (a === 'close') closeTouches(); else if (a === 'tab') { TCH.p = +v; TCH.act = TCH.msg = ''; renderTouches(); } else if (a === 'set') { b.blur(); TCH.act = TCH.act === v ? '' : v; TCH.msg = ''; TCH.until = performance.now() + 9000; for (const g of padList()) TCH.rest.delete(g.index); renderTouches(); }
  else if (a === 'del' || a === 'reset') { for (const q of a === 'del' ? [v] : ACTS) K[q] = ''; TCH.act = TCH.msg = ''; saveSet(TCH.p); renderTouches(); } else if (a === 'apk' && MAJ.P) MAJ.P.ouvrir().catch(() => {});
});
document.addEventListener('click', e => { const b = e.target.closest('[data-touches]'); if (b) openTouches(+b.dataset.touches); });
applyLang();
