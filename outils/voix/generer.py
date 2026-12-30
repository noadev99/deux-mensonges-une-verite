"""Enregistre la bibliothèque de voix à partir de voix/repliques.json (voir voix/README.md).

1. Casting (une fois par personnage) : la voix est inventée d'après sa description, puis jouée dans chaque émotion ;
   on garde les prises qui ressemblent le plus à la voix de base (voix/references/, à conserver dans le dépôt).
2. Répliques : dites à partir de la référence de l'émotion voulue. Seules les nouvelles ou modifiées sont enregistrées
   (l'empreinte de la voix, de l'émotion et du texte est dans le nom du fichier).
3. Réécoute : chaque prise est transcrite et comparée à la voix de base ; les ratées sont refaites.
Un seul modèle est en mémoire à la fois : 8 Go suffisent.
"""
import difflib, gc, hashlib, json, re, subprocess, sys, time, unicodedata
from pathlib import Path
import numpy as np

R = Path(__file__).resolve().parents[2]
SORTIE, BIB, REFS, BRUTS = R / "public/voix", R / "voix/repliques.json", R / "voix/references", R / ".voix/prises"
CASTING, MODELE, ECOUTE, SR = "mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit", "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit", "mlx-community/whisper-small-mlx", 24000
ESSAIS, PRISES, BON, MEME_VOIX = 3, 6, 0.86, 0.40
bib = json.loads(BIB.read_text())
PERSOS, EMOTIONS = bib["personnages"], bib["emotions"]


def empreinte(perso, texte, emotion):
    return hashlib.sha1("|".join([MODELE, PERSOS[perso]["voix"], EMOTIONS[emotion], texte]).encode()).hexdigest()[:10]


def segment(dossier, evt, n, perso, texte, emotion, k=0):
    rel = f"{dossier}/{perso}/{evt}-{n}{'abcdef'[k] if k else ''}.{empreinte(perso, texte, emotion)}.mp3"
    return {"p": perso, "t": texte, "f": rel, "_e": emotion}


def repliques(dossier, evts, perso):
    """une réplique = [texte, émotion], ou un dialogue = {"dialogue": [[personnage, texte, émotion], …]}"""
    out = {}
    for evt, l in evts.items():
        out[evt] = [[segment(dossier, evt, i + 1, *d, k=k) for k, d in enumerate(r["dialogue"])] if isinstance(r, dict)
                    else [segment(dossier, evt, i + 1, perso, *r)] for i, r in enumerate(l)]
    return out


communs = {p: repliques("commun", x.get("commun", {}), p) for p, x in PERSOS.items()}
jeux = {j: {**communs[x["perso"]], **repliques(j, x["evenements"], x["perso"])} for j, x in bib["jeux"].items()}
if "salon" in jeux:
    jeux["salon"].pop("end", None)
tous = {s["f"]: s for e in jeux.values() for l in e.values() for r in l for s in r}


def duree(f):
    try:
        return round(float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)], capture_output=True, text=True).stdout), 2)
    except ValueError:
        return 0


def catalogue():
    ancien = {}
    try:
        for e in json.loads((SORTIE / "catalogue.json").read_text())["jeux"].values():
            for l in e.values():
                for r in l:
                    for s in r:
                        if s.get("f"):
                            ancien[s["f"]] = s.get("d")
    except Exception:
        pass
    def propre(s):
        o = {"p": s["p"], "t": s["t"]}
        if (SORTIE / s["f"]).exists():
            o.update(f=s["f"], d=ancien.get(s["f"]) or duree(SORTIE / s["f"]))
        return o
    SORTIE.mkdir(parents=True, exist_ok=True)
    (SORTIE / "catalogue.json").write_text(json.dumps({
        "personnages": {p: {k: x[k] for k in ("nom", "role", "couleur")} for p, x in PERSOS.items()},
        "jeux": {j: {e: [[propre(s) for s in r] for r in l] for e, l in ev.items()} for j, ev in jeux.items()},
    }, ensure_ascii=False, separators=(",", ":")))


PHRASES = {   # une phrase qui appelle l'émotion : c'est elle qui donne le jeu de l'acteur
    "neutre": "Bonjour à tous, je serai avec vous pendant toute la partie. Installez-vous, on commence dans un instant.",
    "joie": "Oh, comme je suis content de vous voir ! Quelle belle soirée on va passer ensemble !",
    "enthousiasme": "Allez, tout le monde est prêt ? C'est parti, on y va, faites du bruit !",
    "stress": "Vite, vite, dépêchez-vous ! Il ne reste presque plus de temps, on n'y arrivera jamais !",
    "surprise": "Quoi ? Non, ce n'est pas possible ! Vous avez vu ça ? Je n'en crois pas mes yeux !",
    "colere": "Ah non, ça suffit ! C'est interdit, et vous le savez très bien ! On ne triche pas ici !",
    "suspense": "Chut... Écoutez bien. Quelqu'un, dans cette pièce, cache un terrible secret.",
    "moquerie": "Ah bravo, vraiment, quel talent ! Ma grand-mère aurait fait mieux, et sans ses lunettes.",
    "deception": "Oh non, quel dommage... On y était presque. Ce sera pour la prochaine fois.",
}


def mots(t):
    for a, b in (("40", " quarante "), ("30", " trente "), ("15", " quinze "), ("0", " zéro ")): t = re.sub(rf"(?<!\d){a}(?!\d)", b, t)      # la transcription écrit les scores en chiffres
    t = re.sub(r"\d+", lambda n: {"10": "dix", "30": "trente", "60": "soixante"}.get(n[0], n[0]), t)
    t = unicodedata.normalize("NFD", t.lower().replace("œ", "oe"))
    return re.sub(r"[^a-z0-9]+", " ", "".join(c for c in t if unicodedata.category(c) != "Mn")).strip()


def couper(w):
    e = np.convolve(np.abs(w), np.ones(480) / 480, "same"); ok = np.where(e > e.max() * 0.03)[0]
    return w[max(0, ok[0] - 480): ok[-1] + 2400]


def coder(w, f, debit, filtre="anull"):
    f.parent.mkdir(parents=True, exist_ok=True); tmp = f.with_suffix(".part")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", f"{filtre},aresample=24000", "-c:a", "libmp3lame", "-b:a", debit, "-map_metadata", "-1", "-f", "mp3", str(tmp)], input=np.asarray(w, np.float32).tobytes(), check=True)
    tmp.rename(f)


def lire(f):
    return np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(f), "-f", "f32le", "-ar", str(SR), "-ac", "1", "-"], capture_output=True, check=True).stdout, np.float32)


def ref(p, em):
    return REFS / f"{p}-{em}.{hashlib.sha1((CASTING + PERSOS[p]['voix'] + EMOTIONS[em] + PHRASES[em]).encode()).hexdigest()[:8]}.mp3"


def son(r):
    return couper(np.concatenate([np.array(x.audio, dtype=np.float32) for x in r]))


class Voix:
    """un modèle chargé, libéré en sortant"""
    def __init__(self, nom): self.nom = nom
    def __enter__(self):
        from mlx_audio.tts.utils import load_model
        self.m = load_model(self.nom); return self.m
    def __exit__(self, *_):
        import mlx.core as mx
        del self.m; gc.collect(); mx.clear_cache()


def signature(m, w):
    """empreinte du locuteur, donnée par le modèle lui-même"""
    import mlx.core as mx
    v = np.array(m._signature(mx.array(np.asarray(w, np.float32))).astype(mx.float32)).ravel(); return v / np.linalg.norm(v)


def hauteur(w):
    """hauteur médiane de la voix, en Hz"""
    n = 1024; t = np.lib.stride_tricks.sliding_window_view(w, n)[::256]; e = np.sqrt((t ** 2).mean(1)); t = t[e > e.max() * 0.2] * np.hanning(n)
    ac = np.fft.irfft(np.abs(np.fft.rfft(t, 2 * n)) ** 2)[:, :n]; a, b = SR // 420, SR // 60
    k = ac[:, a:b].argmax(1) + a; v = ac[np.arange(len(k)), k] / (ac[:, 0] + 1e-9) > 0.45
    return float(np.median(SR / k[v])) if v.sum() > 5 else 0.0


class Distribution:
    """Ressemblance à un personnage. Les empreintes brutes se ressemblent toutes (0,94 à 0,99 entre deux personnages) :
    on retire d'abord la voix moyenne de la distribution, puis on pénalise un écart de hauteur de plus d'une demi-octave."""
    def __init__(self, m, bases):
        self.m, s = m, {p: signature(m, w) for p, w in bases.items()}; self.moy = np.mean(list(s.values()), 0)
        self.s = {p: self.centre(v) for p, v in s.items()}; self.h = {p: hauteur(w) for p, w in bases.items()}
    def centre(self, v): return (v - self.moy) / np.linalg.norm(v - self.moy)
    def meme(self, w, p):
        h = hauteur(w); return float(self.centre(signature(self.m, w)) @ self.s[p]) - (max(0, abs(np.log2(h / self.h[p])) - 0.5) if h and self.h[p] else 0)


def casting(couples):
    import mlx.core as mx
    couples = [c for c in couples if not ref(*c).exists()]
    if not couples: return
    print(f"Casting : {len(couples)} références à créer", flush=True)
    with Voix(CASTING) as m:
        for p, em in couples:
            for k in range(6 if em == "neutre" and PERSOS[p].get("hauteur") else 1 if em == "neutre" else ESSAIS):
                f = BRUTS / f"{ref(p, em).stem}@{k}.npy"
                if f.exists(): continue
                mx.random.seed(7 + k * 101); np.save(f, son(m.generate_voice_design(text=PHRASES[em], instruct=f'{PERSOS[p]["voix"]} {EMOTIONS[em]}', language="french", max_tokens=200))); mx.clear_cache()
            print("  ", p, em, flush=True)


def preparer(m, couples):
    """garde, pour chaque émotion, la prise la plus proche de la voix de base ; si l'émotion déforme trop la voix, c'est la voix de base qui sert"""
    m._signature = m.extract_speaker_embedding
    prises = lambda f: [np.load(x) for x in sorted(BRUTS.glob(f"{f.stem}@*.npy"))]
    for p in PERSOS:
        f = ref(p, "neutre")
        if not f.exists():
            l = prises(f); but = PERSOS[p].get("hauteur"); h = [hauteur(w) for w in l]
            coder(l[int(np.argmin([abs(x - but) for x in h])) if but else 0], f, "96k"); print(f"   voix de base {p} : {', '.join(f'{x:.0f}' for x in h)} Hz", flush=True)
    dis = Distribution(m, {p: lire(ref(p, "neutre")) for p in PERSOS}); sons = {}
    for p, em in couples:
        f = ref(p, em); neutre = (lire(ref(p, "neutre")), PHRASES["neutre"])
        if em == "neutre": sons[p, em] = neutre; continue
        if not f.exists():
            l = prises(f); coder(max(l, key=lambda w: dis.meme(w, p)), f, "96k")
        w = lire(f); n = dis.meme(w, p); sons[p, em] = (w, PHRASES[em]) if n >= MEME_VOIX else neutre
        print(f"   référence {p} {em} : même voix {n:.2f}{'' if n >= MEME_VOIX else ' → voix de base'}", flush=True)
    return sons, dis


def main():
    filtre = sys.argv[sys.argv.index("--seulement") + 1] if "--seulement" in sys.argv else ""
    if "--verifier" in sys.argv:          # réécoute les voix déjà enregistrées et retire celles qui ne ressemblent plus à leur personnage
        BRUTS.mkdir(parents=True, exist_ok=True); casting([(p, "neutre") for p in PERSOS])
        with Voix(MODELE) as m:
            _, dis = preparer(m, [(p, "neutre") for p in PERSOS])
            for f, s in tous.items():
                if (SORTIE / f).exists() and (n := dis.meme(lire(SORTIE / f), s["p"])) < MEME_VOIX: print(f"retirée : {f} · même voix {n:.2f}"); (SORTIE / f).unlink()
            m._signature = m.extract_speaker_embedding = dis = None
    a_faire = [s for f, s in tous.items() if not (SORTIE / f).exists() and filtre in f]
    print(f"{len(tous)} enregistrements dans la bibliothèque, {len(a_faire)} à faire", flush=True)
    if "--liste" in sys.argv or not a_faire:
        catalogue(); return
    import mlx.core as mx, mlx_whisper
    from mlx_whisper.transcribe import ModelHolder
    BRUTS.mkdir(parents=True, exist_ok=True)
    couples = sorted({(s["p"], s["_e"]) for s in a_faire} | {(p, "neutre") for p in PERSOS}); casting(couples)
    if "--casting" in sys.argv:
        with Voix(MODELE) as m: preparer(m, couples)
        return
    reste, faible, memes, t0 = a_faire, [], {}, time.time()
    for tour in range(PRISES):
        with Voix(MODELE) as m:
            sons, dis = preparer(m, couples)
            base = {p: m._signature(mx.array(sons[p, "neutre"][0])) for p in PERSOS}
            for i, s in enumerate(reste):
                p, f = s["p"], BRUTS / f"{Path(s['f']).stem}@{tour}.npy"
                if not f.exists():
                    m.extract_speaker_embedding = lambda *_a, p=p, **_k: base[p]      # l'identité vient toujours de la voix de base, le jeu vient de la référence
                    w, dit = sons[p, s["_e"] if tour % 2 == 0 else "neutre"]                     # une prise sur deux repart de la voix de base
                    mx.random.seed(7 + tour * 101)
                    np.save(f, son(m.generate(text=s["t"], ref_audio=mx.array(w), ref_text=dit, lang_code="french", max_tokens=int(60 + len(s["t"]) * 2.2)))); mx.clear_cache()
                memes[f.stem] = dis.meme(np.load(f), p)
                if i % 5 == 4: print(f"tour {tour + 1} · {i + 1}/{len(reste)} · {time.time() - t0:.0f} s", flush=True)
            m._signature = m.extract_speaker_embedding = dis = None
        suite = []
        for s in reste:
            l = []
            for f in sorted(BRUTS.glob(f"{Path(s['f']).stem}@*.npy")):
                if f.stem not in memes: continue
                w = np.load(f); x = np.interp(np.arange(0, len(w), SR / 16000), np.arange(len(w)), w).astype(np.float32)
                dit = mlx_whisper.transcribe(x, path_or_hf_repo=ECOUTE, language="fr", condition_on_previous_text=False, temperature=0.0)["text"].strip()
                fid = difflib.SequenceMatcher(None, mots(s["t"]), mots(dit)).ratio(); long = max(0, len(w) / SR - len(s["t"]) / 7 - 1.5)
                l.append((min(fid, 0.97) * 2 + min(memes[f.stem], 0.6) - long, w, fid, dit, fid >= BON and memes[f.stem] >= MEME_VOIX and not long, memes[f.stem]))
            _, w, fid, dit, bon, meme = max(l, key=lambda x: x[0])
            if bon or tour == PRISES - 1:
                coder(w, SORTIE / s["f"], "56k", "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=9")
                print(f"{s['f']} · {len(w) / SR:.1f} s · texte {fid:.2f} · même voix {meme:.2f}", flush=True)
                if not bon: faible.append(f"{s['f']} · texte {fid:.2f} · même voix {meme:.2f} · attendu : {s['t']} · entendu : {dit}")
            else: suite.append(s)
        ModelHolder.model = None; gc.collect(); mx.clear_cache(); catalogue()
        print(f"— tour {tour + 1} : {len(reste) - len(suite)} validées, {len(suite)} à refaire", flush=True)
        reste = suite
        if not reste: break
    for f in SORTIE.rglob("*.mp3"):       # enregistrements qui ne servent plus (texte ou voix modifiés)
        if str(f.relative_to(SORTIE)) not in tous: f.unlink()
    if not filtre:
        for f in BRUTS.glob("*.npy"): f.unlink()
    catalogue()
    if faible: print("À RÉÉCOUTER :", *faible, sep="\n  ")


main()
