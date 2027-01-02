// 🎼 Lecture des partitions de l'orchestre de la Battle (écriture LilyPond, notation relative) et recherche des accords.
// Utilisé par la télé pour jouer, et par les tests pour vérifier que chaque mesure tombe juste.
(function (racine, fabrique) { const m = fabrique(); if (typeof module === 'object' && module.exports) module.exports = m; else racine.PARTITION = m; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  const DEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, RANG = 'cdefgab', TONS = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  const JETON = /^([a-g]|r)(isis|eses|is|es|s)?('+|,+)?(\d+)?(\.+)?(~)?$/;
  // → [{ t: début, d: durée (en noires), n: note MIDI ou null, m: numéro de mesure }]
  function lire(texte, ref = 'c\'') {
    const r = /^([a-g])('*|,*)$/.exec(ref); let rang = RANG.indexOf(r[1]), oct = 3 + (r[2][0] === ',' ? -r[2].length : r[2].length), duree = 1, t = 0, mesure = 0; const out = [], barres = [0];
    for (const mot of texte.trim().split(/\s+/)) {
      if (mot === '|') { barres.push(t); mesure++; continue; } const k = JETON.exec(mot); if (!k) throw new Error(`Partition : « ${mot} » illisible`); const [, l, alt, marques, v, pts, lie] = k;
      if (v) { duree = 4 / Number(v); if (pts) duree *= pts.length === 1 ? 1.5 : 1.75; }
      let n = null; if (l !== 'r') { const i = RANG.indexOf(l); let e = i - rang; if (e > 3) { oct--; } else if (e < -3) { oct++; } rang = i; if (marques) oct += marques[0] === '\'' ? marques.length : -marques.length; n = 12 * (oct + 1) + DEMI[l] + ({ is: 1, isis: 2, es: -1, s: -1, eses: -2 }[alt] || 0); }
      const avant = out.at(-1); if (avant?.lie && avant.n === n) { avant.d += duree; avant.lie = !!lie; } else out.push({ t, d: duree, n, m: mesure, lie: !!lie }); t += duree;
    }
    if (barres.at(-1) < t) barres.push(t); return { notes: out, fin: t, barres };
  }
  // accords : pour chaque mesure (ou demi-mesure), celui de la tonalité qui colle le mieux aux notes ; l'enchaînement est choisi d'un seul tenant
  const MAJ = [0, 4, 7], MIN = [0, 3, 7], SEPT = [0, 4, 7, 10];
  function accords(p, cle = 'C', mode = 'M', pas = 4, levee = 0) {
    const t0 = TONS[cle], A = mode === 'm' ? [[0, MIN, 0.5], [7, SEPT, 0.34], [5, MIN, 0.16], [8, MAJ, 0.05], [10, MAJ, 0.05], [3, MAJ, 0.08]] : [[0, MAJ, 0.5], [7, SEPT, 0.34], [5, MAJ, 0.24], [9, MIN, 0], [2, MIN, 0.02]], cases = [];
    for (let t = levee; t < p.fin - 1e-6; t += pas) cases.push({ t, d: Math.min(pas, p.fin - t), n: p.notes.filter((x) => x.n !== null && x.t < t + pas - 1e-6 && x.t + x.d > t + 1e-6) });
    const note = (c, [r, f]) => c.n.reduce((s, x) => { const d = Math.min(x.t + x.d, c.t + pas) - Math.max(x.t, c.t), dedans = f.includes((((x.n - t0 - r) % 12) + 12) % 12), fort = Math.abs(x.t - c.t) < 1e-6 ? 1.5 : 1; return s + (dedans ? 1 : -0.9) * d * fort; }, 0);
    let pire = A.map((a, i) => ({ s: note(cases[0], a) + a[2] * 2 + (i === 0 ? 1 : 0), l: [i] }));
    for (let k = 1; k < cases.length; k++) pire = A.map((a, i) => { const b = pire.reduce((m, q) => { const de = q.l.at(-1), s = q.s + (de === i ? 0.3 : 0) + (de === 1 && i === 0 ? 0.35 : 0) + (de === 1 && i === 2 && mode === 'M' ? -0.4 : 0); return s > m.s ? { s, l: q.l } : m; }, { s: -1e9 }); return { s: b.s + note(cases[k], a) + a[2] + (k === cases.length - 1 && i === 0 ? 3 : 0), l: [...b.l, i] }; });
    return pire.sort((a, b) => b.s - a.s)[0].l.map((i, k) => ({ t: cases[k].t, d: cases[k].d, base: (t0 + A[i][0]) % 12, forme: A[i][1], nom: ['I', 'V', 'IV', 'vi', 'ii', 'III'][i] }));
  }
  // accords imposés : « G D7 G:2 D7:1 Am/F » — un par mesure, sauf durée indiquée ; « / » partage la mesure
  function lireAccords(h, mes, levee = 0) {
    let t = levee; const out = []; const un = (nom, d) => { const k = /^([A-G][b#]?)(m7|m|7)?$/.exec(nom); if (!k) throw new Error(`Accord « ${nom} » illisible`); out.push({ t, d, base: TONS[k[1]], forme: { m: MIN, m7: [0, 3, 7, 10], 7: SEPT }[k[2]] || MAJ, nom }); t += d; };
    for (const mot of h.trim().split(/\s+/)) { const [c, d] = mot.split(':'), l = c.split('/'), n = Number(d) || mes; for (const x of l) un(x, n / l.length); } return out;
  }
  // tout ce qu'il faut pour jouer un air : notes, accords, durée, levée (en noires)
  function preparer(a) { const p = lire(a.m, a.ref), b = (p.barres[1] ?? p.fin), levee = a.lev || (a.mes && b < a.mes - 1e-6 ? b : 0); return { ...p, levee, accords: a.h ? lireAccords(a.h, a.mes || 2, levee) : accords(p, a.cle, a.mode, a.mes === 4 ? 2 : a.mes || 2, levee) }; }
  return { lire, accords, lireAccords, preparer, TONS };
});
