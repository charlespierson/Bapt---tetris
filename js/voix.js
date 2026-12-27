'use strict';
/* La voix en ligne. Elle passe par les liaisons déjà ouvertes entre les téléphones : si la partie marche, la voix a le même chemin.
   L'hôte ajoute trois lignes audio à chaque liaison, la première fois que quelqu'un ouvre son micro : sur la première, l'invité et l'hôte se parlent ;
   sur les deux autres, l'hôte fait suivre la voix des autres invités. Le micro est coupé au départ, et vraiment éteint quand on le coupe. */
Object.assign(TXT.fr, { mic: 'Micro', micOff: 'Parler', micOn: 'Micro ouvert', micWait: 'Micro…', micNo: 'Accès au micro refusé : autorise-le dans les réglages de l\'appareil.', micNone: 'Aucun micro disponible sur cet appareil.', micKo: 'La voix n\'a pas pu s\'établir avec un des joueurs.', talkHint: 'Appuie sur le micro pour parler aux autres, au salon comme pendant la course.' });
Object.assign(TXT.en, { mic: 'Mic', micOff: 'Talk', micOn: 'Mic is on', micWait: 'Mic…', micNo: 'Microphone access denied: allow it in your device settings.', micNone: 'No microphone available on this device.', micKo: 'Voice could not be set up with one of the players.', talkHint: 'Tap the microphone to talk to the others, in the lobby and during the race.' });
const MIC_SVG = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M8.500 21h7"/>';
const VOX = { mic: null, busy: false, live: false, links: new Map(), outs: new Map(), talk: 0, hold: 0, an: null, src: null, buf: null, msg: '', askT: 0, duck: 1, blocked: false, uiT: 0, n: 0 };

function micTrack() { return VOX.mic ? VOX.mic.getAudioTracks()[0] || null : null; }
function micSay(k) { VOX.msg = k; NET.dirty = true; const el = $('talkers'); if (k && gstate === 'race') { el.textContent = T(k); el.hidden = false; VOX.uiT = 4; } }
async function voxToggle() {
  if (VOX.busy) return; if (VOX.mic) { voxMute(); return; } if (!NET.on) return; initAudio(); const md = navigator.mediaDevices, n = VOX.n; if (!md || !md.getUserMedia) { micSay('micNone'); return; }
  VOX.busy = true; micSay(''); voxPaint(); let s = null; try { s = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); } catch (e) { micSay(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'micNo' : 'micNone'); }
  VOX.busy = false; if (s && (!NET.on || n !== VOX.n)) { for (const t of s.getTracks()) t.stop(); s = null; } if (!s) { voxPaint(); return; }
  VOX.mic = s; const t = micTrack(); if (t) t.onended = () => { if (VOX.mic === s) voxMute(); };
  if (actx) try { VOX.src = actx.createMediaStreamSource(s); VOX.an = actx.createAnalyser(); VOX.an.fftSize = 1024; VOX.buf = new Float32Array(1024); VOX.src.connect(VOX.an); } catch (e) { VOX.an = null; }
  if (NET.host) VOX.live = true; voxRoute(); voxPaint(); NET.dirty = true; NET.sendT = 0;
}
function voxMute() { const s = VOX.mic; VOX.mic = null; VOX.talk = VOX.hold = 0; if (VOX.src) try { VOX.src.disconnect(); } catch (e) {} VOX.src = VOX.an = null; if (s) for (const t of s.getTracks()) t.stop(); voxRoute(); voxPaint(); NET.dirty = true; NET.sendT = 0; }
/* On quitte la partie : micro éteint, voix arrêtées. */
function voxStop() { VOX.n++; if (VOX.mic) voxMute(); VOX.live = VOX.busy = false; VOX.links.clear(); for (const a of VOX.outs.values()) { a.pause(); a.srcObject = null; } VOX.outs.clear(); VOX.msg = ''; VOX.askT = 0; duckGame(VOX.duck = 1); voxPaint(); }

/* ---------- les lignes audio ---------- */
async function voxOffer(id, pc) {
  const L = { pc, tr: [], ok: false }; VOX.links.set(id, L);
  try { for (let i = 0; i < 3; i++) L.tr.push(pc.addTransceiver('audio', { direction: i ? 'sendonly' : 'sendrecv' })); await pc.setLocalDescription(await pc.createOffer()); NET.tx.tell({ y: 'vo', s: pc.localDescription.sdp }, id); } catch (e) { L.ko = true; micSay('micKo'); }
}
async function voxNote(id, q) {
  if (NET.host) {
    if (q.y === 'vx') VOX.live = true;            // un invité ouvre son micro
    else if (q.y === 'va' && typeof q.s === 'string') { const L = VOX.links.get(id); if (!L || L.ok || L.ko) return; try { await L.pc.setRemoteDescription({ type: 'answer', sdp: q.s }); L.ok = true; voxRoute(); } catch (e) { L.ko = true; micSay('micKo'); } }
  } else if (q.y === 'vo' && typeof q.s === 'string' && id === NET.hostId) {
    const tx = NET.tx, pc = tx && tx.pcs().get(id); if (!pc) return;
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: q.s }); const tr = pc.getTransceivers().filter(t => t.receiver.track && t.receiver.track.kind === 'audio').slice(0, 3); if (tr[0]) tr[0].direction = 'sendrecv';
      await pc.setLocalDescription(await pc.createAnswer()); if (NET.tx !== tx) return; VOX.links.set(id, { pc, tr, ok: true }); tx.tell({ y: 'va', s: pc.localDescription.sdp }, id); voxRoute();
    } catch (e) { micSay('micKo'); }
  }
}
/* Branche chaque voix sur sa ligne. Rien à renégocier : on remplace seulement ce qui passe dans les lignes. */
function voxRoute() {
  const put = (t, k) => { if (t && t.sender.track !== k) t.sender.replaceTrack(k).catch(() => {}); }, hear = new Map(), mine = micTrack();
  const ids = [...VOX.links].filter(([, L]) => L.ok).map(([id]) => id).sort((a, b) => (netSeatOf(a) < 0) - (netSeatOf(b) < 0));
  for (const id of ids) { const L = VOX.links.get(id); put(L.tr[0], mine); if (NET.host) { hear.set(id, L.tr[0].receiver.track); const o = ids.filter(q => q !== id); for (const i of [1, 2]) put(L.tr[i], o[i - 1] ? VOX.links.get(o[i - 1]).tr[0].receiver.track : null); } else L.tr.forEach((t, i) => hear.set(id + i, t.receiver.track)); }
  for (const [k, a] of VOX.outs) if (hear.get(k) !== a.tk) { a.pause(); a.srcObject = null; VOX.outs.delete(k); }
  for (const [k, t] of hear) if (t && !VOX.outs.has(k)) { const a = new Audio(); a.tk = t; a.autoplay = true; a.setAttribute('playsinline', ''); a.muted = !soundOn; a.srcObject = new MediaStream([t]); VOX.outs.set(k, a); a.play().catch(() => { VOX.blocked = true; }); }
}
function netSeatOf(id) { const s = NET.hs && NET.hs.seats ? NET.hs.seats[id] : undefined; return s === undefined ? -1 : s; }
addEventListener('pointerup', () => { if (!VOX.blocked) return; VOX.blocked = false; for (const a of VOX.outs.values()) a.play().catch(() => { VOX.blocked = true; }); });      // le navigateur attendait un appui avant de jouer les voix
document.addEventListener('visibilitychange', () => { if (document.hidden && VOX.mic) voxMute(); });      // jamais de micro ouvert derrière une autre appli

/* ---------- suivi à chaque image : qui parle ? ---------- */
/* 0 : micro fermé, 1 : ouvert, 2 : en train de parler. */
function talkOf(k) { if (!NET.on) return 0; const id = netSeatPeer(k); if (!id) return 0; if (id === NET.me) return VOX.mic ? 1 + VOX.talk : 0; const P = NET.peers.get(id), v = P && P.g ? P.g.vo : 0; return v === 1 || v === 2 ? v : 0; }
function voxFrame(dt) {
  if (VOX.an) { VOX.an.getFloatTimeDomainData(VOX.buf); let s = 0; for (const v of VOX.buf) s += v * v; if (Math.sqrt(s / VOX.buf.length) > .018) VOX.hold = .45; else VOX.hold -= dt; const t = VOX.hold > 0 ? 1 : 0; if (t !== VOX.talk) { VOX.talk = t; NET.sendT = Math.min(NET.sendT, .02); } }
  if (NET.host && VOX.live && NET.tx) { const P = NET.tx.pcs(); let gone = false; for (const [id, L] of VOX.links) if (P.get(id) !== L.pc) { VOX.links.delete(id); gone = true; } if (gone) voxRoute(); for (const [id, pc] of P) if (!VOX.links.has(id) && pc.signalingState === 'stable') voxOffer(id, pc); }
  else if (!NET.host && VOX.mic && !VOX.links.size && (VOX.askT -= dt) <= 0) { VOX.askT = 2; NET.tx.tell({ y: 'vx' }, NET.hostId); }
  let him = false; for (let k = 0; k < 4; k++) if (k !== NET.seat && talkOf(k) === 2) him = true; const want = him && soundOn ? .4 : 1; if (Math.abs(VOX.duck - want) > .01) duckGame(VOX.duck += (want - VOX.duck) * Math.min(1, dt * (him ? 12 : 3)));      // le jeu baisse d'un ton quand quelqu'un parle
  voxPaint(dt);
}
/* Le bouton micro, et le nom de ceux qui parlent, en haut de l'écran et dans le salon. Le salon n'est pas réécrit : un bouton ne change pas sous le doigt. */
function voxPaint(dt) {
  const b = $('mic'), st = VOX.busy ? 'wait' : VOX.mic ? VOX.talk ? 'talk' : 'on' : ''; if (b.hidden !== !NET.on) { b.hidden = !NET.on; topbar.classList.toggle('net', NET.on); } if (b.dataset.st !== st) { b.dataset.st = st; b.setAttribute('aria-pressed', !!VOX.mic); b.setAttribute('aria-label', T(VOX.mic ? 'micOn' : 'micOff')); }
  const el = $('talkers'); if (VOX.uiT > 0) { VOX.uiT -= dt || 0; if (VOX.uiT > 0) return; } const L = []; for (let k = 0; k < 4; k++) if (NET.on && k !== NET.seat && talkOf(k) === 2) L.push(seatName(k)); const txt = L.join(', '); if (el.textContent !== txt) el.textContent = txt; el.hidden = !txt;
  if (cardKind === 'lobby') document.querySelectorAll('#card0 [data-vo]').forEach(i => { const v = String(talkOf(+i.dataset.vo)); if (i.dataset.v !== v) i.dataset.v = v; });
}
