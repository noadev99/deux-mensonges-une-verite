// 🎚️ La régie son de la télé : musiques de fond, extraits du blind test, sons courts, public.
//   · l'orchestre (orchestre.js) calcule ses morceaux dans un fil à part, l'image ne s'arrête jamais ;
//   · les enregistrements libres sont lus directement depuis Wikimedia Commons ;
//   · « vos musiques » : des fichiers choisis sur cet ordinateur, lus sur place. Rien n'est envoyé nulle part.
const PUBLIC = ['bravo', 'foule', 'hourra', 'coeur', 'gagne', 'dommage'];

// ═══ Le fil de calcul ═══ s'il ne démarre pas (vieux navigateur), on calcule sur place
function atelier() {
  let w = null, n = 0; const attente = new Map(), ici = (genre, quoi) => import('./orchestre.js').then(({ ORCHESTRE: O }) => O[genre](quoi)), replier = () => { w = null; for (const [, x] of attente) ici(x.genre, x.quoi).then(x.ok, x.non); attente.clear(); };
  try { w = new Worker(new URL('./orchestre.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: d }) => { const x = attente.get(d.id); attente.delete(d.id); if (d.erreur) x?.non(new Error(d.erreur)); else x?.ok([d.g, d.d]); }; w.onerror = replier; } catch (e) { w = null; }
  return { faire: (genre, quoi) => new Promise((ok, non) => { if (!w) return ici(genre, quoi).then(ok, non); attente.set(++n, { genre, quoi, ok, non }); w.postMessage({ id: n, genre, quoi }); }).then(([g, d]) => { const b = new AudioBuffer({ length: g.length, numberOfChannels: 2, sampleRate: 44100 }); b.copyToChannel(g, 0); b.copyToChannel(d, 1); return b; }), fermer() { w?.terminate(); w = null; attente.clear(); } };
}

export function creerMusique(son, { pret = () => {}, ko }) {
  const at = atelier(), sons = new Map(), ouvert = () => son.ouvert(); let a = null, bus = null, fini = false;
  const tampon = (genre, quoi) => { const k = genre + (typeof quoi === 'string' ? quoi : JSON.stringify(quoi)); if (!sons.has(k)) { const x = { b: null }; x.p = at.faire(genre, quoi).then((b) => (x.b = b)).catch((e) => { if (!fini) console.warn('Musique', quoi, e); }); sons.set(k, x); } return sons.get(k); };
  function brancher() {
    if (bus) return bus; a = son.audio(); if (!a) return null; const G = (v) => { const g = a.createGain(); g.gain.value = v; return g; }, limite = a.createDynamicsCompressor(); limite.threshold.value = -9; limite.knee.value = 8; limite.ratio.value = 8; limite.attack.value = 0.004; limite.release.value = 0.16;
    bus = { lits: G(1), air: G(1), coups: G(1), oreille: a.createAnalyser() }; bus.oreille.fftSize = 1024; bus.oreille.smoothingTimeConstant = 0.72; for (const k of ['lits', 'air', 'coups']) bus[k].connect(limite); bus.lits.connect(bus.oreille); bus.air.connect(bus.oreille); limite.connect(son.sortie()); return bus;
  }
  const eteindre = (x, d) => { if (!x) return; try { const t = a.currentTime; x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, d / 4); x.src.stop(t + d * 1.6); } catch (e) { /* déjà arrêté */ } };

  // ═══ Musique de fond ═══ on demande un lit ; il démarre dès qu'il est calculé et que le son est autorisé
  let voulu = { nom: null, v: 0 }, joue = null;
  function lit(nom, v = 0.5, { boucle = true, fondu = 0.5, depuis = 0, relance = false } = {}) {
    if (nom === voulu.nom && !relance) { voulu.v = v; if (joue) joue.g.gain.setTargetAtTime(v, a.currentTime, 0.18); return; }
    voulu = { nom, v, boucle, depuis, quand: performance.now() }; if (joue) { eteindre(joue, fondu); joue = null; } if (nom) tampon('lit', nom);
  }
  function suivre() {
    if (!ouvert()) return; if (voulu.nom && !joue) { const b = tampon('lit', voulu.nom).b; if (!b || !brancher()) return; const age = voulu.depuis + (performance.now() - voulu.quand) / 1000; if (!voulu.boucle && age > b.duration - 0.5) return; const src = a.createBufferSource(), g = a.createGain(), t = a.currentTime; src.buffer = b; src.loop = voulu.boucle; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(voulu.v, t + 0.06); src.connect(g).connect(bus.lits); src.start(t, voulu.boucle ? 0 : age); joue = { src, g }; }
    if (extrait && !extrait.parti) partir();
  }
  const baisser = (k, d = 0.12) => { if (bus) bus.lits.gain.setTargetAtTime(k, a.currentTime, d); };

  // ═══ Sons courts ═══
  function coup(nom, v = 0.6, delai = 0, vitesse = 1) { if (!ouvert() || !brancher()) return; const b = tampon('coup', nom).b; if (!b) return; const src = a.createBufferSource(), g = a.createGain(); src.buffer = b; src.playbackRate.value = vitesse; g.gain.value = v; src.connect(g).connect(bus.coups); src.start(a.currentTime + delai); }
  const foule = (nom, v = 0.4, delai = 0) => son.joue(nom, v, 1, delai);

  // ═══ Extraits du blind test ═══
  const pistes = new Map(), sortent = new Set(); let locaux = [], extrait = null;      // sortent : extraits en train de s'éteindre
  const cle = (m) => m?.url || (m?.local != null ? `local:${m.local}` : m?.air ? `air:${JSON.stringify(m.air)}` : null);
  function piste(k, debut) {
    if (pistes.has(k)) return pistes.get(k); const f = k.startsWith('local:') ? locaux[Number(k.slice(6))] : null, x = { el: null, pret: false, rate: false }; pistes.set(k, x); const rater = () => { if (x.pret || x.rate || fini) return; x.rate = true; clearTimeout(x.t); ko(k); };
    if (k.startsWith('local:') && !f) { setTimeout(rater, 0); return x; } const el = (x.el = new Audio()); if (!f) el.crossOrigin = 'anonymous'; el.preload = 'auto'; el.addEventListener('error', rater); el.addEventListener('canplay', () => { if (x.pret) return; x.pret = true; clearTimeout(x.t); pret(k); });
    el.addEventListener('loadedmetadata', () => { const d = el.duration || 0; x.debut = debut ?? (f && d > 70 ? Math.min(d * 0.3, 75) : 0); if (x.debut) el.currentTime = x.debut; }); el.src = x.objet = f ? URL.createObjectURL(f) : k; x.t = setTimeout(rater, 14000); return x;
  }
  const oublier = (k) => { const x = pistes.get(k); if (!x) return; clearTimeout(x.t); if (x.el) { x.el.pause(); x.el.removeAttribute('src'); x.el.load(); } if (x.objet?.startsWith('blob:')) URL.revokeObjectURL(x.objet); pistes.delete(k); };
  // prépare les prochains extraits ; oublie ceux qui ne serviront plus
  function preparer(cles, m) { const sonores = cles.filter((k) => !/^objet:|\.(jpe?g|png|webp|tiff?)(\?|$)/i.test(k)).slice(0, 3); for (const k of sonores) piste(k, m && cle(m) === k ? m.debut : undefined); for (const k of [...pistes.keys()]) if (!sonores.includes(k) && extrait?.k !== k && !sortent.has(k)) oublier(k); if (m?.air) tampon('air', m.air); }
  function jouer(m, age = 0) { const k = cle(m); if (!k || extrait?.k === k) return; arreter(0.3); extrait = { k, m, age, quand: performance.now(), parti: false }; if (m.air) tampon('air', m.air); else piste(k, m.debut); partir(); }
  function partir() {
    const x = extrait; if (!x || x.parti || !ouvert() || !brancher()) return; const age = x.age + (performance.now() - x.quand) / 1000, g = a.createGain(), t = a.currentTime; g.gain.setValueAtTime(0, t);
    if (x.m.air) { const b = tampon('air', x.m.air).b; if (!b) return; x.parti = true; x.src = a.createBufferSource(); x.src.buffer = b; g.gain.linearRampToValueAtTime(1, t + 0.05); x.src.connect(g).connect(bus.air); x.src.start(t, Math.min(age > 1.2 ? age : 0, b.duration - 1)); x.g = g; return; }
    const p = pistes.get(x.k); if (!p?.el || !p.pret) return; x.parti = true; if (age > 2 && x.m.debut != null) p.el.currentTime = x.m.debut + age; g.gain.linearRampToValueAtTime(x.m.vol || 1, t + 0.15); p.noeud = p.noeud || a.createMediaElementSource(p.el); p.noeud.connect(g).connect(bus.air); x.g = g; x.p = p; p.el.play().catch(() => { x.parti = false; });
  }
  function arreter(d = 1.2) { const x = extrait; extrait = null; if (!x?.parti) return; if (x.p) { const t = a.currentTime; x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, d / 4); sortent.add(x.k); setTimeout(() => { sortent.delete(x.k); if (extrait?.k !== x.k) x.p.el.pause(); x.g.disconnect(); }, d * 1400); } else eteindre(x, d); }
  // pause de l'émission : la musique s'arrête net et reprend au même endroit
  function geler(v) { if (!bus) return; bus.air.gain.setTargetAtTime(v ? 0 : 1, a.currentTime, 0.05); bus.lits.gain.setTargetAtTime(v ? 0.25 : 1, a.currentTime, 0.1); if (extrait?.p) { if (v) extrait.p.el.pause(); else if (extrait.parti) extrait.p.el.play().catch(() => {}); } }

  // ═══ Ce que l'image écoute ═══
  const O = new Uint8Array(512); let n0 = 0; function niveau() { if (!bus) return 0; bus.oreille.getByteFrequencyData(O); let s = 0; for (let i = 2; i < 60; i++) s += O[i]; const v = s / 58 / 255; n0 += (v - n0) * 0.35; return Math.min(1, n0 * 1.7); }
  const bandes = (l) => { const n = l.length; for (let i = 0; i < n; i++) { const d = Math.floor(2 + 190 * ((i / n) ** 1.9)), f = Math.max(d + 1, Math.floor(2 + 190 * (((i + 1) / n) ** 1.9))); let m = 0; for (let j = d; j < f; j++) m = Math.max(m, O[j]); l[i] = Math.min(1, (m / 255) ** 1.5 * (0.85 + (0.5 * i) / n)); } return l; };

  (async () => { son.charger(PUBLIC); for (const c of ['souffle', 'tuile', 'ouvre', 'tic', 'tac', 'recu', 'verrou', 'bon', 'rien', 'non', 'buzz', 'frappe', 'carte', 'point', 'roulement', 'montee', 'joker', 'battement']) { if (fini) return; await tampon('coup', c).p; } for (const l of ['salon', 'generique', 'question', 'scene', 'finale', 'victoire']) { if (fini) return; await tampon('lit', l).p; } })();
  return { lit, suivre, baisser, coup, foule, preparer, jouer, arreter, geler, niveau, bandes, ouvert, joueAir: () => !!extrait?.parti, set fichiers(l) { for (const k of [...pistes.keys()]) if (k.startsWith('local:')) oublier(k); locaux = l; }, get fichiers() { return locaux; }, detruire() { fini = true; voulu = { nom: null }; eteindre(joue, 0.4); arreter(0.3); for (const k of [...pistes.keys()]) setTimeout(() => oublier(k), 600); at.fermer(); setTimeout(() => { if (bus) for (const k of ['lits', 'air', 'coups']) bus[k].disconnect(); }, 900); } };
}

// ═══ « Vos musiques » ═══ titre et artiste lus dans chaque fichier (étiquettes ID3 des MP3, ou des fichiers Apple), sinon dans son nom : « Artiste - Titre »
const texte = (o, c) => { try { return new TextDecoder(c === 1 || c === 2 ? (o[0] === 0xfe && o[1] === 0xff) || c === 2 ? 'utf-16be' : 'utf-16le' : c === 3 ? 'utf-8' : 'windows-1252').decode(o).replace(/^\uFEFF/, '').split('\0')[0].trim(); } catch (e) { return ''; } };
function id3(o) {
  if (o[0] !== 0x49 || o[1] !== 0x44 || o[2] !== 0x33) return null; const v = o[3], synchro = (i) => (o[i] << 21) | (o[i + 1] << 14) | (o[i + 2] << 7) | o[i + 3], fin = Math.min(o.length, 10 + synchro(6)), r = {}, court = v === 2; let i = 10;
  while (i + 10 < fin) { const nom = String.fromCharCode(...o.subarray(i, i + (court ? 3 : 4))); if (!/^[A-Z0-9]{3,4}$/.test(nom)) break; const n = court ? (o[i + 3] << 16) | (o[i + 4] << 8) | o[i + 5] : v === 4 ? synchro(i + 4) : (o[i + 4] << 24) | (o[i + 5] << 16) | (o[i + 6] << 8) | o[i + 7], d = i + (court ? 6 : 10); if (n <= 0 || d + n > o.length) break; const quoi = { TIT2: 'titre', TT2: 'titre', TPE1: 'artiste', TP1: 'artiste' }[nom]; if (quoi) r[quoi] = texte(o.subarray(d + 1, d + n), o[d]); i = d + n; }
  return r.titre ? r : null;
}
function apple(o) { const r = {}; for (const [c, k] of [['nam', 'titre'], ['ART', 'artiste']]) for (let i = 0; i < o.length - 30; i++) if (o[i] === 0xa9 && o[i + 1] === c.charCodeAt(0) && o[i + 2] === c.charCodeAt(1) && o[i + 3] === c.charCodeAt(2) && o[i + 8] === 0x64 && o[i + 9] === 0x61) { const n = (o[i + 4] << 24) | (o[i + 5] << 16) | (o[i + 6] << 8) | o[i + 7]; r[k] = texte(o.subarray(i + 20, i + 4 + n), 3); break; } return r.titre ? r : null; }
export async function lireFichiers(liste) {
  const l = []; for (const f of [...liste].filter((x) => /^audio\//.test(x.type) || /\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(x.name)).slice(0, 400)) {
    let e = null; try { const o = new Uint8Array(await f.slice(0, 300000).arrayBuffer()); e = id3(o) || apple(o); if (!e && /\.(m4a|aac|mp4)$/i.test(f.name) && f.size > 300000) e = apple(new Uint8Array(await f.slice(-400000).arrayBuffer())); } catch (x) { /* fichier illisible : on garde son nom */ }
    const nom = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/^\d{1,3}[\s.\-]+(?=\D)/, '').replace(/\s*[([](official|officiel|clip|audio|lyrics|remaster|video|hd)[^)\]]*[)\]]/gi, '').trim(), [x, ...y] = nom.split(/\s+-\s+/), net = (t) => String(t || '').replace(/\s*[([](official|officiel|clip|audio|lyrics|remaster|video|hd|feat)[^)\]]*[)\]]/gi, '').replace(/\s+-\s+.*remaster.*$/i, '').trim();
    l.push({ f, titre: net(e?.titre) || (y.length ? y.join(' - ') : nom), artiste: net(e?.artiste) || (y.length ? x : '') });
  } return l;
}
export const _test = { id3, apple };
