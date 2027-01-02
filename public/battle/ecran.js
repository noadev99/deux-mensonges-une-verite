// 📺 La télé de La Battle des équipes : relie le plateau 3D, l'écran géant, la régie son et les commandes de l'ordinateur.
// Chargé seulement sur l'écran partagé, au lancement de l'émission (voir brancher() dans public/games/battle.js).
import { creerScene } from './moteur/scene.js';
import { creerAffichage, dessinerBocal, poser } from './affichage.js';
import { dessiner } from './objets.js';
import { creerMusique, lireFichiers } from './musique.js';
import { creerRealisation, VUES_PAGE } from './realisation.js';

let mesMusiques = [];                                                            // les fichiers choisis sur cet ordinateur : gardés tant que la page reste ouverte
const attendre = (ms) => new Promise((r) => setTimeout(r, ms)), borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mel = (a, b, k) => a + (b - a) * k;
const feuille = () => new Promise((ok) => { if (document.getElementById('btl-tele')) return ok(); const l = document.createElement('link'); l.id = 'btl-tele'; l.rel = 'stylesheet'; l.href = `/v/${window.BUILD || 'x'}/battle/tele.css`; l.onload = l.onerror = ok; setTimeout(ok, 5000); document.head.append(l); });
const polices = () => Promise.race([Promise.all(['400 40px "Bagel Fat One"', '600 40px Fredoka', '500 40px Fredoka'].map((f) => document.fonts.load(f, 'Les Équipes 123'))).catch(() => {}), attendre(4500)]);

export async function creerTele({ boite, equipes, actif, qualite, outils: O, fermer }) {
  await Promise.all([feuille(), polices()]);
  const canvas = boite.querySelector('canvas'), ajouter = (c, ou = boite) => { const d = document.createElement('div'); d.className = c; ou.append(d); return d; }, page = ajouter('btl-page'), hab = ajouter('btl-hab'), reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = creerScene(canvas, equipes, { SIGNES: O.SIGNES, ENCRES: O.ENCRES, qualite }), affiche = creerAffichage(O);
  const musique = creerMusique(window.MANETTE, { ko: (cle) => O.envoyer('mediaKo', cle), pret: (cle) => O.envoyer('mediaPret', cle) }); musique.fichiers = mesMusiques.map((m) => m.f);
  let S = null, G = null, fini = false, raf = 0;

  // ═══ Par-dessus l'image ═══
  const Z = Object.fromEntries(['coeurs', 'nom', 'avis', 'pause', 'son', 'regie', 'menu'].map((k) => [k, ajouter(`h-${k}`, hab)])), remplir = (k, h) => { if (Z[k].vu === h) return; Z[k].vu = h; Z[k].innerHTML = h; Z[k].hidden = !h; }; for (const k of Object.keys(Z)) Z[k].hidden = true; Z.avis.hidden = Z.coeurs.hidden = false; Z.avis.setAttribute('aria-live', 'polite');
  const bandeau = (e, texte) => { Z.nom.vu = null; if (!e) { remplir('nom', ''); return; } Z.nom.style.cssText = O.teinte(e); remplir('nom', `<div>${O.dessin(e.id)}<b>${O.esc(e.nom)}</b>${texte ? `<span>${O.esc(texte)}</span>` : ''}</div>`); };
  const avis = (h, or) => { const d = ajouter(or ? 'or' : '', Z.avis); d.innerHTML = h; while (Z.avis.children.length > 3) Z.avis.firstChild.remove(); setTimeout(() => d.remove(), 4300); };
  const coeurs = (id) => { for (let i = 0; i < 5; i++) { const d = document.createElement('i'); d.innerHTML = O.dessin(id); d.style.cssText = `${O.teinte(G.equipes.find((e) => e.id === id))};left:${8 + Math.random() * 84}%;animation-delay:${i * 90}ms`; Z.coeurs.append(d); setTimeout(() => d.remove(), 3000); } };
  const R = creerRealisation({ scene, musique, outils: O, bandeau, avis, coeurs, reduit });

  // ═══ L'écran géant ═══ un nouvel écran arrive derrière un volet de lumière ; le même écran se complète sur place
  let cle = null, voulu = null, enVolet = false, chrono = null, barres = null, photo = null, vaut = null; const comptes = new Set(), VOLET = 0.72;
  function afficher(g) {
    voulu = affiche.ecran(S, g); page.style.setProperty('--tc', R.couleurs(g)[0]); if (enVolet) return; if (voulu.k === cle) { poser(page, voulu.h, arrives); return; }
    const premier = cle === null; cle = voulu.k; if (premier) { poser(page, voulu.h, arrives); return; }
    enVolet = true; musique.coup('souffle', 0.3); scene.volet(R.couleurs(g)[0], () => { enVolet = false; if (fini) return; cle = voulu.k; page.textContent = ''; poser(page, voulu.h, arrives); }, VOLET);
  }
  function arrives(l) {
    for (const n of l) {
      const dedans = (s) => [...(n.matches(s) ? [n] : []), ...n.querySelectorAll(s)];
      for (const x of dedans('[data-s]')) { const [quoi, ms] = x.dataset.s.split(','); reperes.add(setTimeout(() => { if (x.isConnected && !fini) R.repere(quoi); }, Number(ms))); }
      for (const x of dedans('[data-compte]')) { const [v, ms, an] = x.dataset.compte.split(',').map(Number); if (x.dataset.compte && Number.isFinite(v)) comptes.add({ x, v, an, debut: performance.now() + ms, texte: x.textContent, d: reduit ? 1 : 1150, pas: 0 }); }
      for (const x of dedans('[data-bocal]')) { const [k, graine] = x.dataset.bocal.split(',').map(Number); dessinerBocal(x, k, graine); }
      const [p0] = dedans('[data-vaut]'); if (p0) vaut = p0; const [c] = dedans('.t-chrono'); if (c) { chrono = { el: c, b: c.querySelector('b'), tour: c.querySelector('.tour'), s: -1 }; horloge(); } const [b] = dedans('[data-barres]'); if (b) barres = [...b.querySelectorAll('u')]; const [p] = dedans('[data-photo]'); if (p) { photo = { c: p, k: p.getContext('2d'), cle: '' }; peindrePhoto(); }
    }
  }
  const reperes = new Set(), oublierReperes = () => { for (const t of reperes) clearTimeout(t); reperes.clear(); };
  // un nombre qui défile jusqu'à la bonne valeur
  function compter(now) {
    for (const c of comptes) { if (!c.x.isConnected) { comptes.delete(c); continue; } const k = (now - c.debut) / c.d; if (k < 0) { if (!c.pas) { c.pas = 1; c.x.textContent = ''; } continue; } if (k >= 1) { c.x.textContent = c.texte; comptes.delete(c); R.repere('frappe'); continue; } const d = 1 - (1 - k) ** 3, v = Math.round(c.an ? c.v - 80 * (1 - d) : c.v * d), t = c.an ? String(v) : O.fr(v), n = Math.floor(k * 11); if (c.dernier !== t) { c.dernier = t; c.x.textContent = t; } if (n >= c.pas) { c.pas = n + 1; musique.coup('point', 0.16, 0, 0.8 + k * 0.7); } }
  }

  // ─── Le temps ─── un disque qui se vide, et le tic-tac des cinq dernières secondes
  function horloge() {
    if (!chrono) return; if (!chrono.el.isConnected) { chrono = null; return; } const r = O.reste(), d = O.duree() || 1, s = Math.ceil(r / 1000), pas = Math.round((1 - r / d) * 400) / 4;
    if (s !== chrono.s) { const avant = chrono.s; chrono.s = s; chrono.b.textContent = s; const vite = s <= 5 && d > 7000; chrono.el.classList.toggle('vite', vite); if (vite && avant > s && s > 0 && !O.arrete()) musique.coup(s % 2 ? 'tic' : 'tac', musique.joueAir() ? 0.25 : 0.5); } if (pas !== chrono.pas) { chrono.pas = pas; chrono.tour.style.strokeDashoffset = pas; } if (vaut && vaut.isConnected) { const [a, z] = vaut.dataset.vaut.split(',').map(Number), t = String(Math.round(z + (a - z) * (r / d))); if (vaut.textContent !== t) vaut.textContent = t; }
  }

  // ─── Les barres du blind test ─── elles suivent la vraie musique ; si elle vient d'un autre appareil, elles dansent toutes seules
  const B = new Float32Array(33), ordre = Array.from({ length: 33 }, (_, i) => Math.abs(i - 16));
  function danser(now) {
    if (!barres) return; if (!barres[0].isConnected) { barres = null; return; } const e = G.ep || {}, arret = O.arrete(), vrai = musique.ouvert() && musique.joueAir(); if (vrai) musique.bandes(B);
    barres.forEach((u, i) => { const j = ordre[i], v = arret ? 0.05 : vrai ? 0.05 + 0.95 * B[Math.min(32, j * 2)] : e.etape === 'pose' ? 0.06 + 0.05 * Math.sin(now * 0.004 + i * 0.7) ** 2 : 0.1 + 0.5 * Math.abs(Math.sin(now * 0.006 + j * 1.3) * Math.sin(now * 0.0023 + i * 2.1)); u.style.transform = `scaleY(${v.toFixed(3)})`; });
  }

  // ─── La photo mystère ─── elle recule doucement, se fige quand les réponses sont verrouillées, puis se montre en entier
  const images = new Map(), file = []; let charge = false;
  const adresse = (u) => { const o = u.match(/^objet:(\w+):(#\w+)$/); return o ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(dessiner(o[1], o[2]).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1600" ').replace(/(<svg[^>]*>)/, '$1<rect x="-50" y="-50" width="200" height="200" fill="#cfc8ee"/>'))}` : u; };
  function suivreFile() {
    if (charge || fini) return; const x = file.shift(); if (!x) return; charge = true; const im = new Image(), garde = setTimeout(() => { im.onload = null; im.onerror(); im.src = ''; }, 14000); im.decoding = 'async'; im.onload = async () => { clearTimeout(garde); try { await im.decode(); } catch (e) { /* déjà prête */ } x.im = im; charge = false; if (!fini) O.envoyer('mediaPret', x.url); if (photo) photo.cle = ''; setTimeout(suivreFile, 250); };
    im.onerror = () => { im.onerror = null; clearTimeout(garde); charge = false; if (x.essai++) { x.ko = true; if (!fini) O.envoyer('mediaKo', x.url); suivreFile(); } else { setTimeout(() => { file.unshift(x); suivreFile(); }, 1800); } }; im.src = adresse(x.url);
  }
  function image(url, vite) { let x = images.get(url); if (!x) { x = { url, im: null, essai: 0 }; images.set(url, x); if (vite) file.unshift(x); else file.push(x); suivreFile(); } return x; }
  let fige = 0; function peindrePhoto() {
    if (!photo) return; const { c, k } = photo; if (!c.isConnected) { photo = null; return; } const e = G.ep, m = e?.media; if (!m?.image) return; const { im } = image(m.image, true), l = c.clientWidth, h = c.clientHeight; if (!l || !h) return;
    const q = Math.min(devicePixelRatio || 1, 1600 / l), L = Math.round(l * q), H = Math.round(h * q); if (c.width !== L || c.height !== H) { c.width = L; c.height = H; photo.cle = ''; } if (!im) { k.fillStyle = '#140a33'; k.fillRect(0, 0, L, H); return; }
    const d = O.duree() || 1, p = 1 - O.reste() / d; let f = 0; if (e.etape === 'ouvert') f = fige = borne(p); else if (e.etape === 'verrou') f = fige; else if (e.etape === 'devoile') { const a = reduit ? 1 : borne((p * d) / 1200); f = mel(fige, 1, a * a * (3 - 2 * a)); } else fige = 0;
    const cleP = `${m.image}${f.toFixed(4)}`; if (photo.cle === cleP) return; photo.cle = cleP; const iw = im.naturalWidth, ih = im.naturalHeight, rE = L / H, rI = iw / ih, a = Math.min(1, rE / rI) / m.zoom, z = Math.max(1, rE / rI), w = a * (z / a) ** f, hh = (w * rI) / rE, g = (w - a) / (z - a || 1), centre = (v, t) => (t >= 1 ? 0.5 : borne(mel(v, 0.5, g), t / 2, 1 - t / 2)), e1 = L / (w * iw);
    k.fillStyle = '#140a33'; k.fillRect(0, 0, L, H); k.imageSmoothingQuality = 'high'; k.drawImage(im, L / 2 - centre(m.x, w) * iw * e1, H / 2 - centre(m.y, hh) * ih * e1, iw * e1, ih * e1);
  }
  // les prochaines images et les prochains extraits arrivent pendant qu'on joue
  const IMAGE = /^objet:|\.(jpe?g|png|webp|tiff?)(\?|$)/i; let clePre = ''; function precharger(g) { const l = g.precharge || [], m = g.ep?.media, k = `${l.slice(0, 5).join()}|${m ? JSON.stringify(m).slice(0, 300) : ''}`; if (k === clePre) return; clePre = k; if (m?.image) image(m.image, true); for (const u of l.filter((x) => IMAGE.test(x)).slice(0, 3)) image(u); for (const u of [...images.keys()]) if (images.size > 14 && !l.includes(u) && u !== m?.image) images.delete(u); musique.preparer(l, m); }

  // ═══ Les commandes de l'ordinateur ═══
  const suite = () => { if (G.phase !== 'end') O.envoyer('suite', G.pas); }, ORDRES = {
    lancer: () => O.envoyer('lancer'), suite, pause: () => O.envoyer('pause'), menu: () => { O.ouvrirMenu(); aMusiques = false; peindre(); }, classement: () => O.envoyer('classement'),
    musiques: () => { aMusiques = !aMusiques; O.ouvrirMenu(false); peindre(); }, choisir: () => choisir(), vider: () => { mesMusiques = []; musique.fichiers = []; O.envoyer('musiques', []); aMusiques = false; peindre(); }, fermer: () => { aMusiques = false; O.ouvrirMenu(false); peindre(); },
  };
  let aMusiques = false, choix = null, lecture = false;
  // « Vos musiques » : les fichiers restent sur cet ordinateur, le jeu ne reçoit que les titres
  function choisir() {
    choix = document.createElement('input'); choix.type = 'file'; choix.multiple = true; choix.accept = 'audio/*,.mp3,.m4a,.aac,.ogg,.flac,.wav'; choix.onchange = async () => {
      if (!choix.files.length) return; lecture = true; peindre(); const l = await lireFichiers(choix.files), vus = new Set(); lecture = false; mesMusiques = l.filter((m) => { const k = `${m.titre}|${m.artiste}`.toLowerCase(); if (!m.titre || vus.has(k)) return false; vus.add(k); return true; });
      musique.fichiers = mesMusiques.map((m) => m.f); O.envoyer('musiques', mesMusiques.map(({ titre, artiste }, i) => ({ i, titre, artiste }))); aMusiques = false; peindre(); avis(`<span>${mesMusiques.length ? `${mesMusiques.length} musique${mesMusiques.length > 1 ? 's' : ''} ajoutée${mesMusiques.length > 1 ? 's' : ''} au blind test` : 'Aucune musique reconnue dans ces fichiers'}</span>`);
    }; choix.click();
  }
  const b = (k, t, c = '') => `<button data-ordre="${k}" class="${c}">${t}</button>`;
  function peindre() {
    if (!G) return; const debut = G.phase === 'equipes', joue = !['equipes', 'end'].includes(G.phase), n = mesMusiques.length;
    Z.regie.classList.toggle('reste', G.pause); remplir('regie', joue ? `${b('suite', G.pause ? 'Reprendre' : 'Suite', 'oui')}${G.pause ? '' : b('pause', 'Pause')}${b('menu', 'Menu')}` : '');
    remplir('pause', G.pause && !G.voir ? `<div><h1>${G.seuls ? 'On vous attend' : 'Pause'}</h1><p>${G.seuls ? 'Plus aucun téléphone n\'est relié. L\'émission reprend dès que l\'un d\'eux revient.' : 'Un téléphone perdu ? Visez ce carré avec un autre, et reprenez la place de votre équipe.'}</p></div><div class="t-carre">${affiche.qr(S)}</div>` : '');
    const ouvert = O.cadre() && G.phase !== 'end', h = ouvert ? O.menu(G) : aMusiques && debut ? `<div class="btl-menu h-musiques" role="dialog" aria-label="Vos musiques"><h1>Le blind test avec vos musiques</h1><p class="btl-texte">Choisissez des chansons enregistrées sur cet ordinateur. Elles y restent : le jeu ne reçoit que leurs titres et leurs artistes.</p><button class="btl-b btl-oui" data-ordre="choisir" ${lecture ? 'disabled' : ''}>${lecture ? 'Lecture des titres…' : 'Choisir des fichiers'}</button>${n ? `<button class="btl-b btl-doux" data-ordre="vider">Enlever les ${n} musiques</button>` : ''}<button class="btl-b btl-doux" data-ordre="fermer">Fermer</button></div>` : '';
    if (h !== Z.menu.vu) { const haut = Z.menu.querySelector('.btl-menu-corps')?.scrollTop || 0, la = Z.menu.hidden === false; remplir('menu', h); const c = Z.menu.querySelector('.btl-menu-corps'); if (c && la) c.scrollTop = haut; }
  }
  boite.addEventListener('click', (ev) => { const x = ev.target.closest('[data-ordre]'); if (x && !x.disabled) { const clavier = ev.detail === 0; if (!clavier) x.blur(); ORDRES[x.dataset.ordre]?.(); return; } if (ev.target === Z.menu) ORDRES.fermer(); });
  const TOUCHES = { ' ': suite, ArrowRight: suite, PageDown: suite, Enter: suite, p: ORDRES.pause, m: ORDRES.menu, c: ORDRES.classement };
  function clavier(ev) {
    if (!actif() || !G || ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat || document.querySelector('.cm-voile') || ev.target.matches?.('input, textarea, select')) return; const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (k === 'Escape' && !Z.menu.hidden) { ev.stopImmediatePropagation(); ev.preventDefault(); ORDRES.fermer(); return; } if ((k === 'Enter' || k === ' ') && ev.target.closest?.('button')) return; if (!Z.menu.hidden && k !== 'm') return; const f = TOUCHES[k]; if (f) { ev.preventDefault(); f(); }
  }
  addEventListener('keydown', clavier, true);

  // ═══ L'émission gardée en mémoire ═══ si le serveur redémarre, la télé lui rend les équipes et les points (voir core.js)
  let garde = ''; function garder(g) { const t = g.sauve ? JSON.stringify(g.sauve) : ''; if (t === garde) return; garde = t; try { if (g.sauve) localStorage.setItem('battle', JSON.stringify({ ...g.sauve, code: S.code, quand: Date.now() })); else localStorage.removeItem('battle'); } catch (e) { /* stockage bloqué */ } }

  // ═══ À chaque état reçu du serveur ═══
  let etape = '', gele = false;
  function maj(etat, g) {
    if (fini) return; if (!G) O.envoyer('mediaPret', ''); S = etat; G = g; const e = g.ep || {}, k = `${g.phase}|${g.n}|${e.type}|${e.etape}|${e.i}|${e.k}|${g.voir}`; if (k !== etape) { etape = k; hab.dataset.phase = g.phase; oublierReperes(); }
    if (g.phase === 'equipes' && g.musiques && !mesMusiques.length) O.envoyer('musiques', []);       // page rechargée : ces fichiers ne sont plus là
    if (gele !== g.pause) { gele = g.pause; musique.geler(gele); } precharger(g); R.maj(g); afficher(g); garder(g); peindre();
  }

  // ═══ La boucle ═══
  let avant = performance.now(), images60 = 0, vueAvant = '', dixieme = 0;
  function boucle(now) {
    if (fini) return; if (!actif()) { detruire(); return; } raf = requestAnimationFrame(boucle); const dt = Math.max(0, Math.min(0.25, (now - avant) / 1000)); avant = now; if (!G) return;
    musique.suivre(); const n = musique.niveau(); scene.U.son.value = O.arrete() ? 0 : n; horloge(); danser(now); peindrePhoto(); compter(now); R.tours(now, O.reste(), O.duree(), !!chrono && !O.arrete()); if (now - dixieme > 85) { dixieme = now; if (R.compte || G.phase === 'epreuve') R.facades(); remplir('son', musique.ouvert() ? '' : 'Cliquez n\'importe où pour mettre le son'); }
    scene.dessiner(dt); const v = scene.vue; page.classList.toggle('cache', enVolet || !VUES_PAGE.has(v) || (!VUES_PAGE.has(vueAvant) && scene.trajet < 0.82)); if (scene.trajet >= 0.82) vueAvant = v;
    if (++images60 === 4) boite.querySelector('.btl-charge')?.classList.add('fini'); if (images60 === 60) boite.querySelector('.btl-charge')?.remove(); if (images60 > 90) scene.M.surveiller(dt);
  }
  function detruire() {
    if (fini) return; fini = true; cancelAnimationFrame(raf); removeEventListener('keydown', clavier, true); oublierReperes(); R.annuler(); if (window.UI?.state?.phase === 'lobby') { try { localStorage.removeItem('battle'); } catch (e) { /* stockage bloqué */ } }      // on a quitté l'émission pour de bon
    musique.detruire(); scene.detruire(); boite.remove(); fermer();
  }
  scene.page(page); scene.pupitres.aligner(equipes.map((e) => e.id)); scene.demarrer(); raf = requestAnimationFrame(boucle);
  return { maj, menu: peindre, detruire, scene, musique, R, page };
}
