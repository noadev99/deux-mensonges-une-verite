# 🚂 Atelier Blender du braquage : modélise la locomotive, les wagons, les coffres et le cheval, puis les range dans un seul fichier de code.
# Lancer : /Applications/Blender.app/Contents/MacOS/Blender --background --python outils/blender/train.py
# Repère du jeu : x vers l'avant du train, y vers le haut, z en travers. Le jeu ne charge aucun modèle : tout est dans public/braquage/modeles.js
import bpy, bmesh, math, random, struct, base64, os
from mathutils import Vector as V, Matrix as M
from mathutils.bvhtree import BVHTree
R = random.Random(4); PIECES = {}                       # pièce → matière → [ (sommets, faces, couleur) ]
NOIR, ACIER, LAITON, PEINT, BOIS, TISSU, VERRE, LAMPE = range(8)
part = ['']
def rgb(h, k=1.0): h = h.lstrip('#'); return tuple(min(1, int(h[i:i+2], 16) / 255 * k) for i in (0, 2, 4))
def poser(bm, mat, coul, m=None, var=0.0, angle=0.72, bloc=False, sans=None):
    if m is not None: bm.transform(m)
    bm.normal_update(); k = 1 + (R.random() - 0.5) * 2 * var; c = rgb(coul, k); out = []
    for f in bm.faces:
        if sans is not None and f.normal.dot(V(sans)) > 0.9: continue                 # face jamais visible
        pts = []
        for l in f.loops:
            n = V((0, 0, 0))
            if bloc: n = max(l.vert.link_faces, key=lambda g: g.calc_area()).normal.copy()   # bord adouci : il prend la lumière de la grande face voisine
            else:
                for g in l.vert.link_faces:
                    if g.normal.dot(f.normal) > angle: n += g.normal * g.calc_area()
            pts.append((l.vert.co.copy(), (n.normalized() if n.length > 0 else f.normal.copy()), c))
        for i in range(1, len(pts) - 1): out.append((pts[0], pts[i], pts[i + 1]))
    PIECES.setdefault(part[0], {}).setdefault(mat, []).extend(out); bm.free()
def T(x=0, y=0, z=0, rx=0, ry=0, rz=0): return M.Translation((x, y, z)) @ M.Rotation(ry, 4, 'Y') @ M.Rotation(rz, 4, 'Z') @ M.Rotation(rx, 4, 'X')
def boite(mat, c, l, h, p, x, y, z, rx=0, ry=0, rz=0, b=0.012, coupes=0, var=0.0, sans=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(M.Diagonal((l, h, p, 1)))
    if b: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(b, l * 0.3, h * 0.3, p * 0.3), segments=1, affect='EDGES')
    if coupes:
        a = 0 if l >= h and l >= p else 1 if h >= p else 2; t = (l, h, p)[a]; n = V((a == 0, a == 1, a == 2))
        for i in range(1, coupes): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * (t * (i / coupes - 0.5)), plane_no=n)
    poser(bm, mat, c, T(x, y, z, rx, ry, rz), var, bloc=b > 0, sans=sans)
def tour(mat, c, prof, x=0, y=0, z=0, rx=0, ry=0, rz=0, n=28, var=0.0, creux=False):          # profil [(rayon, hauteur)] tourné autour de y
    bm = bmesh.new(); an = []
    for r, h in prof: an.append([bm.verts.new((math.cos(i / n * math.tau) * max(r, 1e-4), h, math.sin(i / n * math.tau) * max(r, 1e-4))) for i in range(n)])
    for a, b in zip(an, an[1:]):
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    if prof[0][0] > 0.002 and not creux: bm.faces.new(an[0])
    if prof[-1][0] > 0.002 and not creux: bm.faces.new(an[-1][::-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); poser(bm, mat, c, T(x, y, z, rx, ry, rz), var)
def cyl(mat, c, r, h, x, y, z, axe='y', n=16, b=0.0, var=0.0):
    b = min(b, r * 0.4, h * 0.3); pr = [(r - b, -h / 2), (r, -h / 2 + b), (r, h / 2 - b), (r - b, h / 2)] if b else [(r, -h / 2), (r, h / 2)]
    tour(mat, c, pr, x, y, z, rx=math.pi / 2 if axe == 'z' else 0, rz=-math.pi / 2 if axe == 'x' else 0, n=n, var=var)
def tuyau(mat, c, pts, r, n=8):
    bm = bmesh.new(); an = []; pts = [V(p) for p in pts]
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); u = d.orthogonal().normalized() if i == 0 else (u - d * u.dot(d)).normalized(); w = d.cross(u)
        an.append([bm.verts.new(p + (u * math.cos(k / n * math.tau) + w * math.sin(k / n * math.tau)) * r) for k in range(n)])
    for a, b in zip(an, an[1:]):
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bm.faces.new(an[0]); bm.faces.new(an[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); poser(bm, mat, c)
def rivet(mat, c, x, y, z, axe='y', r=0.018): s = -1 if axe[0] == '-' else 1; a = axe[-1]; tour(mat, c, [(r, 0), (r * 0.75, r * 0.6), (0, r * 0.8)], x, y, z, rx=(math.pi / 2) * s if a == 'z' else 0, rz=(-math.pi / 2) * s if a == 'x' else 0, n=6)
def anneau(mat, c, R1, r, x, y, z, axe='z', n=28, m=8):
    pr = [(R1 + math.cos(k / m * math.tau) * r, math.sin(k / m * math.tau) * r) for k in range(m + 1)]; bm = bmesh.new(); an = [[bm.verts.new((math.cos(i / n * math.tau) * a, h, math.sin(i / n * math.tau) * a)) for i in range(n)] for a, h in pr[:-1]]
    for k in range(m):
        a, b = an[k], an[(k + 1) % m]
        for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); poser(bm, mat, c, T(x, y, z, math.pi / 2 if axe == 'z' else 0, 0, math.pi / 2 if axe == 'x' else 0))
P = math.pi
N1, N2, ROUGE, VERT, OR, FER, RAIL = '#1d2024', '#2b2f35', '#7d1f18', '#1f3a33', '#c9973f', '#6d7177', '#a8acb2'

# ═══ Roues ═══
def roue(nom, r, rayons, contre):
    part[0] = nom; anneau(NOIR, '#33363b', r - 0.09, 0.05, 0, 0, 0, n=36, m=6); tour(ACIER, RAIL, [(r - 0.05, -0.07), (r, -0.07), (r + 0.0, 0.05), (r + 0.045, 0.06), (r + 0.045, 0.085), (r - 0.05, 0.085), (r - 0.05, -0.07)], 0, 0, 0, rx=-P / 2, n=40, creux=True)
    cyl(NOIR, ROUGE, r * 0.2, 0.2, 0, 0, 0, 'z', 18, 0.02); cyl(ACIER, RAIL, r * 0.09, 0.24, 0, 0, 0, 'z', 12, 0.01)
    for i in range(rayons): a = i / rayons * math.tau; boite(NOIR, ROUGE, r * 0.78, 0.075, 0.055, math.cos(a) * r * 0.52, math.sin(a) * r * 0.52, 0, rz=a, b=0.014)
    if contre: 
        for a in (P - 0.35, P, P + 0.35): boite(NOIR, ROUGE, 0.2, r * 0.36, 0.09, math.cos(a) * r * 0.72, math.sin(a) * r * 0.72, 0, rz=a, b=0.02)
        cyl(ACIER, RAIL, 0.085, 0.26, 0.3, 0, 0.1, 'z', 14, 0.015)
roue('roueM', 0.85, 14, True); roue('roueP', 0.42, 9, False)
part[0] = 'bielle'; boite(ACIER, RAIL, 2.7, 0.13, 0.05, 1.35, 0, 0, b=0.02); boite(ACIER, FER, 2.2, 0.05, 0.06, 1.35, 0, 0, b=0.01)
for x in (0, 2.7): cyl(ACIER, RAIL, 0.14, 0.08, x, 0, 0, 'z', 20, 0.015); cyl(LAITON, OR, 0.075, 0.1, x, 0, 0, 'z', 14, 0.01)
part[0] = 'bielleM'; boite(ACIER, RAIL, 2.6, 0.12, 0.055, 1.3, 0, 0, b=0.02); cyl(ACIER, RAIL, 0.15, 0.09, 0, 0, 0, 'z', 20, 0.015); cyl(ACIER, RAIL, 0.1, 0.09, 2.6, 0, 0, 'z', 16, 0.015); cyl(LAITON, OR, 0.08, 0.11, 0, 0, 0, 'z', 14, 0.01)
part[0] = 'piston'; boite(ACIER, FER, 0.24, 0.24, 0.16, 0, 0, 0, b=0.03); cyl(ACIER, '#d5d8dc', 0.035, 1.2, 0.65, 0, 0, 'x', 12)

# ═══ Locomotive (0 = arrière de la cabine, 15 = pointe du chasse-pierres) ═══
part[0] = 'loco'; Y = 2.5
for s in (-1, 1):
    boite(NOIR, N1, 13.0, 0.26, 0.12, 6.9, 1.22, s * 0.5, b=0.02, coupes=9); boite(NOIR, ROUGE, 13.0, 0.05, 0.13, 6.9, 1.37, s * 0.5, b=0.01)
    boite(NOIR, N2, 7.9, 0.06, 0.5, 8.0, 1.98, s * 1.12, b=0.012, coupes=8); boite(LAITON, OR, 7.9, 0.035, 0.02, 8.0, 1.98, s * 1.38, b=0)      # passerelle
    for i in range(9): boite(NOIR, N1, 0.05, 0.05, 0.6, 4.4 + i * 0.93, 1.9, s * 0.95, rx=-s * 0.35, b=0)
    tuyau(LAITON, OR, [(3.5, 3.02, s * 0.86)] + [(4.2 + i, 3.02, s * 0.88) for i in range(9)] + [(12.75, 3.02, s * 0.82)], 0.022)
    for i in range(6): tuyau(ACIER, FER, [(4.6 + i * 1.6, 2.86, s * 0.68), (4.6 + i * 1.6, 3.02, s * 0.88)], 0.014, 6); tour(LAITON, OR, [(0, -0.035), (0.035, 0), (0, 0.035)], 4.6 + i * 1.6, 3.02, s * 0.88, n=8)
    tuyau(LAITON, '#a8662f', [(4.2, 2.1, s * 0.86), (6, 2.1, s * 0.88), (7.6, 2.14, s * 0.88), (8.2, 2.3, s * 0.86), (9.2, 2.42, s * 0.84), (10.6, 2.42, s * 0.84)], 0.03, 8)
    cyl(NOIR, N2, 0.36, 1.25, 11.55, 1.0, s * 1.02, 'x', 28, 0.03); cyl(LAITON, OR, 0.375, 0.07, 10.98, 1.0, s * 1.02, 'x', 28, 0.012); cyl(LAITON, OR, 0.375, 0.07, 12.12, 1.0, s * 1.02, 'x', 28, 0.012); cyl(ACIER, FER, 0.2, 0.1, 12.22, 1.0, s * 1.02, 'x', 20, 0.03)
    for i in range(8): a = i / 8 * math.tau; rivet(ACIER, RAIL, 12.17, 1.0 + math.sin(a) * 0.29, s * 1.02 + math.cos(a) * 0.29, 'x', 0.026)
    boite(NOIR, VERT, 0.95, 0.42, 0.5, 11.55, 1.52, s * 0.95, b=0.03); boite(LAITON, OR, 0.7, 0.24, 0.02, 11.55, 1.54, s * 1.21, b=0.006); tuyau(NOIR, N2, [(11.6, 1.7, s * 0.86), (11.7, 2.0, s * 0.8), (11.9, 2.35, s * 0.7)], 0.12, 12)
    for y in (0.86, 1.13): boite(ACIER, RAIL, 1.75, 0.05, 0.09, 10.05, y, s * 1.02, b=0.008)                                    # glissières
    boite(NOIR, N1, 0.1, 0.55, 0.5, 9.2, 1.15, s * 0.9, b=0.02)
    for x, r in ((5.2, 0.98), (7.9, 0.98)):                                                                                      # garde-boue
        for i in range(9): a = 0.35 + i / 8 * (P - 0.7); boite(NOIR, VERT, 0.32, 0.03, 0.34, x + math.cos(a) * r, 0.92 + math.sin(a) * r, s * 0.86, rz=a + P / 2, b=0.006)
        boite(LAITON, OR, 0.5, 0.06, 0.02, x, 1.93, s * 1.04, b=0.005)
    for i in range(3): boite(NOIR, N2, 0.42, 0.035, 0.24, 3.75, 0.65 + i * 0.42, s * 1.24, b=0.008); 
    for x in (3.55, 3.95): tuyau(ACIER, FER, [(x, 0.6, s * 1.34), (x, 1.9, s * 1.34)], 0.018, 6)
def lat(mat, c, prof, n=40): tour(mat, c, [(r, h) for r, h in prof], 0, Y, 0, rz=-P / 2, n=n)                                  # tour autour de l'axe de la chaudière
lat(NOIR, VERT, [(0.86, 3.4), (0.86, 5.2), (0.79, 6.0)] + [(0.79, 6.0 + i * 0.75) for i in range(1, 8)], 44); lat(NOIR, N1, [(0.83, 11.2), (0.85, 11.24), (0.85, 12.86), (0.8, 12.95), (0.0, 12.95)], 44)
for x, r in ((3.5, 0.875), (5.15, 0.875), (6.1, 0.8), (7.4, 0.8), (8.7, 0.8), (10.0, 0.8), (11.18, 0.86)): lat(LAITON, OR, [(r - 0.02, x - 0.04), (r + 0.008, x - 0.035), (r + 0.008, x + 0.035), (r - 0.02, x + 0.04)], 44)
for x in (11.3, 12.76):
    for i in range(26): a = i / 26 * math.tau; tour(NOIR, N2, [(0.022, 0), (0.015, 0.014), (0, 0.018)], x, Y + math.sin(a) * 0.85, math.cos(a) * 0.85, rx=a * 0 + (P / 2 - a), n=6)
tour(NOIR, N2, [(0.66, 0), (0.66, 0.05), (0.55, 0.12), (0.3, 0.17), (0.0, 0.19)], 12.94, Y, 0, rz=-P / 2, n=40); anneau(ACIER, RAIL, 0.66, 0.022, 12.97, Y, 0, 'x', 40, 6); tour(LAITON, OR, [(0.13, 0.17), (0.13, 0.2), (0.05, 0.23), (0, 0.24)], 12.94, Y, 0, rz=-P / 2, n=20)
boite(ACIER, FER, 0.03, 0.05, 1.0, 13.1, Y + 0.02, 0, b=0.008); boite(ACIER, FER, 0.05, 0.3, 0.05, 13.17, Y - 0.05, 0, rx=0.5, b=0.01)
for i in range(12): a = i / 12 * math.tau; rivet(ACIER, FER, 12.99, Y + math.sin(a) * 0.61, math.cos(a) * 0.61, 'x', 0.028)
for a in (0.35, -0.35): boite(ACIER, FER, 0.05, 0.06, 0.3, 13.03, Y + a, 0.62, b=0.01)
# cheminée évasée, dômes, cloche, sifflet, phare
tour(NOIR, N1, [(0.5, 0), (0.42, 0.06), (0.3, 0.16), (0.27, 0.3), (0.27, 0.72), (0.34, 0.86), (0.62, 1.18), (0.66, 1.28), (0.62, 1.36), (0.46, 1.6), (0.46, 1.66), (0.38, 1.66), (0.34, 1.5), (0.0, 1.42)], 12.05, 3.26, 0, n=36); anneau(LAITON, OR, 0.65, 0.028, 12.05, 4.54, 0, 'y', 36); anneau(LAITON, OR, 0.45, 0.024, 12.05, 4.9, 0, 'y', 30); anneau(LAITON, OR, 0.28, 0.02, 12.05, 3.6, 0, 'y', 26)
for x, k in ((9.55, 1.0), (6.55, 1.12)):
    tour(NOIR, VERT, [(0.5 * k, 0), (0.42 * k, 0.07), (0.36 * k, 0.16), (0.36 * k, 0.5), (0.4 * k, 0.53), (0.4 * k, 0.58), (0.3 * k, 0.72), (0.14 * k, 0.82), (0.0, 0.84)], x, 3.2, 0, n=32); anneau(LAITON, OR, 0.4 * k, 0.03, x, 3.2 + 0.555, 0, 'y', 32); anneau(LAITON, OR, 0.365 * k, 0.02, x, 3.38, 0, 'y', 32); tour(LAITON, OR, [(0.09, 0), (0.05, 0.05), (0.06, 0.1), (0, 0.15)], x, 4.02 if k == 1 else 4.03, 0, n=14)
for s in (-1, 1): tuyau(LAITON, OR, [(8.05, 3.25, s * 0.26), (8.05, 3.72, s * 0.26), (8.05, 3.86, s * 0.18), (8.05, 3.9, 0)], 0.028, 8)
tour(LAITON, '#d9ac55', [(0.05, 0), (0.1, -0.03), (0.13, -0.14), (0.16, -0.3), (0.22, -0.38), (0.2, -0.38), (0.0, -0.2)], 8.05, 3.88, 0, n=24); tour(LAITON, OR, [(0.03, 0), (0.03, 0.22), (0.055, 0.23), (0.055, 0.42), (0.02, 0.46), (0, 0.47)], 5.6, 3.35, 0.2, n=12); tour(LAITON, OR, [(0.05, 0), (0.05, 0.18), (0.09, 0.2), (0.09, 0.26), (0, 0.3)], 5.35, 3.35, -0.2, n=12)
boite(NOIR, VERT, 0.62, 0.72, 0.62, 13.0, 3.92, 0, b=0.03); boite(NOIR, N1, 0.72, 0.07, 0.72, 13.0, 4.31, 0, b=0.02); tour(NOIR, N1, [(0.12, 0), (0.12, 0.1), (0.17, 0.11), (0, 0.18)], 13.0, 4.34, 0, n=16); boite(NOIR, N2, 0.8, 0.06, 0.7, 12.95, 3.53, 0, b=0.015); anneau(LAITON, OR, 0.27, 0.035, 13.32, 3.92, 0, 'x', 30); tour(LAMPE, '#fff2cf', [(0.26, 0), (0.18, 0.05), (0, 0.07)], 13.3, 3.92, 0, rz=-P / 2, n=24)
for s in (-1, 1): tuyau(NOIR, N1, [(12.7, 3.3, s * 0.25), (13.1, 3.5, s * 0.25)], 0.03, 8)
# avant : traverse rouge, tampons, chasse-pierres
boite(NOIR, ROUGE, 0.26, 0.36, 2.5, 13.45, 1.2, 0, b=0.03, coupes=5); boite(NOIR, N2, 1.6, 0.07, 1.9, 12.75, 1.42, 0, b=0.015, coupes=3)
for i in range(9): rivet(ACIER, RAIL, 13.58, 1.3 - (i % 2) * 0.2, -1.1 + i * 0.275, 'x', 0.026)
for s in (-1, 1): tuyau(ACIER, RAIL, [(13.4, 1.45, s * 1.1), (13.4, 2.0, s * 1.1)], 0.02, 6); tuyau(NOIR, N1, [(13.4, 1.4, s * 0.55), (13.05, 2.1, s * 0.5)], 0.035, 8); cyl(LAITON, OR, 0.09, 0.2, 13.4, 2.1, s * 1.1, 'y', 14, 0.02); tour(LAMPE, '#ffcf8a', [(0.07, 0), (0.05, 0.03), (0, 0.04)], 13.48, 2.1, s * 1.1, rz=-P / 2, n=12)
for i in range(13): k = (i - 6) / 6; tuyau(NOIR, ROUGE, [(13.62, 1.02, k * 1.08), (14.95 - abs(k) * 0.95, 0.24, k * 0.86)], 0.036, 7)
tuyau(NOIR, N2, [(14.0, 0.2, -0.92), (14.95, 0.2, 0), (14.0, 0.2, 0.92)], 0.05, 8); tuyau(NOIR, N2, [(13.62, 1.05, -1.1), (13.62, 1.05, 1.1)], 0.05, 8); boite(ACIER, FER, 0.75, 0.12, 0.16, 14.0, 1.0, 0, rz=-0.12, b=0.03)
boite(NOIR, N1, 2.9, 0.16, 0.12, 11.4, 0.62, 0.42, b=0.02); boite(NOIR, N1, 2.9, 0.16, 0.12, 11.4, 0.62, -0.42, b=0.02); boite(NOIR, N1, 0.5, 0.3, 1.2, 11.4, 0.8, 0, b=0.03)
# cabine
boite(BOIS, '#6b4a2f', 3.5, 0.08, 2.9, 1.72, 1.86, 0, b=0.01, coupes=3); boite(NOIR, N1, 3.6, 0.3, 2.6, 1.7, 1.62, 0, b=0.03, coupes=3); boite(NOIR, VERT, 1.0, 1.35, 1.9, 3.75, 1.5, 0, b=0.03)
for s in (-1, 1):
    boite(PEINT, '#6d2a1e', 3.3, 0.86, 0.06, 1.7, 2.33, s * 1.42, b=0.012, coupes=4); boite(PEINT, '#c49a4a', 2.7, 0.03, 0.075, 1.7, 2.62, s * 1.42, b=0); boite(PEINT, '#c49a4a', 2.7, 0.03, 0.075, 1.7, 2.05, s * 1.42, b=0); boite(BOIS, '#8a5a34', 3.4, 0.07, 0.16, 1.7, 2.79, s * 1.42, b=0.015)
    for x in (0.1, 1.7, 3.3): boite(BOIS, '#7a4c2b', 0.11, 1.5, 0.11, x, 3.5, s * 1.4, b=0.015)
    boite(BOIS, '#7a4c2b', 3.4, 0.12, 0.1, 1.7, 4.2, s * 1.4, b=0.015)
for i in range(14): a = (i - 6.5) / 6.5; boite(NOIR, '#3a2620' if i % 2 else '#35231e', 4.1, 0.05, 0.27, 1.65, 4.42 - a * a * 0.26 + 0.03, a * 1.68, rx=a * 0.32, b=0.01, coupes=2)
for s in (-1, 1): boite(LAITON, OR, 4.1, 0.05, 0.03, 1.65, 4.17, s * 1.8, b=0)
boite(PEINT, '#6d2a1e', 0.06, 0.9, 0.62, 3.35, 2.35, 1.08, b=0.01); boite(PEINT, '#6d2a1e', 0.06, 0.9, 0.62, 3.35, 2.35, -1.08, b=0.01); boite(PEINT, '#6d2a1e', 0.06, 0.55, 2.7, 3.35, 4.05, 0, b=0.01)
tour(NOIR, N1, [(0.84, 0), (0.84, 0.06), (0.7, 0.1), (0, 0.1)], 3.36, Y + 0.05, 0, rz=P / 2, n=36); boite(LAMPE, '#ff9a3c', 0.04, 0.34, 0.46, 3.25, 2.12, 0, b=0.01); boite(NOIR, N2, 0.05, 0.09, 0.62, 3.22, 2.34, 0, b=0.01); boite(NOIR, N2, 0.05, 0.09, 0.62, 3.22, 1.93, 0, b=0.01)
for y, z in ((3.05, 0.0), (2.85, 0.36), (2.85, -0.36), (2.6, 0.5)): cyl(LAITON, OR, 0.12, 0.06, 3.24, y, z, 'x', 20, 0.012); cyl(PEINT, '#efe6d0', 0.095, 0.07, 3.235, y, z, 'x', 18); boite(NOIR, '#111111', 0.075, 0.09, 0.008, 3.23, y + 0.02, z, rx=0.6, b=0)
tuyau(LAITON, OR, [(3.2, 2.6, -0.62), (2.85, 2.95, -0.62), (2.75, 3.1, -0.62)], 0.025, 8); tuyau(ACIER, RAIL, [(2.7, 1.9, -0.95), (2.6, 2.9, -0.95)], 0.028, 8); cyl(LAITON, OR, 0.05, 0.13, 2.59, 2.93, -0.95, 'y', 12, 0.015); anneau(LAITON, OR, 0.16, 0.02, 3.12, 2.7, 0.05, 'x', 20)
boite(BOIS, '#7a4c2b', 0.5, 0.08, 0.45, 0.75, 2.45, -1.05, b=0.02); boite(BOIS, '#5a3820', 0.08, 0.55, 0.08, 0.75, 2.15, -1.05, b=0.01)
boite(NOIR, N1, 0.7, 0.14, 0.2, -0.3, 1.02, 0, b=0.03)

# ═══ Bogie et châssis communs aux wagons ═══
def bogie(x):
    for s in (-1, 1):
        boite(NOIR, '#3a3530', 2.3, 0.16, 0.1, x, 0.62, s * 0.92, b=0.02, coupes=3); boite(NOIR, '#3a3530', 1.0, 0.1, 0.12, x, 0.82, s * 0.92, b=0.02)
        for d in (-0.85, 0.85): boite(NOIR, N2, 0.3, 0.32, 0.18, x + d, 0.45, s * 0.93, b=0.03); cyl(ACIER, FER, 0.08, 0.06, x + d, 0.43, s * 1.04, 'z', 12, 0.015)
        for k in (-0.14, 0, 0.14): tour(ACIER, FER, [(0.06, -0.12), (0.075, -0.07), (0.06, -0.02), (0.075, 0.03), (0.06, 0.08), (0.075, 0.12)], x + k, 0.72, s * 0.92, n=10)
    boite(NOIR, N1, 0.4, 0.2, 1.9, x, 0.8, 0, b=0.03)
def chassis(l, coul, plancher=True, balcon=True):
    for s in (-1, 1):
        boite(NOIR, '#2f2a26', l - 0.1, 0.26, 0.12, l / 2, 1.05, s * 1.35, b=0.02, coupes=8); tuyau(ACIER, FER, [(2.4, 0.98, s * 0.9), (l / 2 - 1.6, 0.62, s * 0.9), (l / 2 + 1.6, 0.62, s * 0.9), (l - 2.4, 0.98, s * 0.9)], 0.022, 6)
        for d in (-1.6, 1.6): boite(NOIR, N2, 0.08, 0.35, 0.08, l / 2 + d, 0.78, s * 0.9, b=0.01)
        for x in (0.45, l - 0.45):
            for k in range(3): boite(BOIS, '#6d4c33', 0.55, 0.045, 0.26, x, 0.42 + k * 0.3, s * (1.72 - k * 0.06), b=0.01)
            for d in (-0.27, 0.27): boite(NOIR, N2, 0.03, 0.85, 0.05, x + d, 0.8, s * 1.68, b=0)
    boite(NOIR, N1, l, 0.22, 0.4, l / 2, 1.02, 0, b=0.02, coupes=6); cyl(NOIR, N2, 0.2, 1.3, l / 2, 0.75, -0.55, 'x', 18, 0.04)
    for x in (2.0, l - 2.0): bogie(x)
    for x, s in ((-0.25, 1), (l + 0.25, -1)): boite(NOIR, N2, 0.55, 0.16, 0.22, x, 1.0, 0, b=0.03); boite(NOIR, FER, 0.24, 0.24, 0.3, x - s * 0.18, 1.0, 0, b=0.05)
    if plancher:
        n = int(l / 0.28)
        for i in range(n): boite(BOIS, coul, l / n - 0.012, 0.07, 3.2, (i + 0.5) * l / n, 1.215, 0, b=0.008, coupes=3, var=0.14, sans=(0, -1, 0))
def rambarde(x, sens):
    for s in (-1, 1):
        tuyau(NOIR, '#26282c', [(x, 1.25, s * 1.5), (x, 2.15, s * 1.5), (x, 2.2, s * 1.42), (x, 2.2, s * 0.62), (x, 2.12, s * 0.55), (x, 1.25, s * 0.55)], 0.022, 6)
        for k in (0.75, 0.95, 1.15, 1.32): tuyau(NOIR, '#26282c', [(x, 1.25, s * k), (x, 2.2, s * k)], 0.011, 5)
    tuyau(NOIR, N2, [(x, 1.25, -1.2), (x, 2.55, -1.2)], 0.02, 6); anneau(NOIR, '#4a2018', 0.2, 0.018, x, 2.55, -1.2, 'y', 18, 5)
def echelle(x, z=0.95):
    for d in (-0.2, 0.2): tuyau(ACIER, '#4c4a47', [(x, 1.3, z + d), (x, 4.1, z + d), (x + (0.25 if x < 7 else -0.25), 4.4, z + d), (x + (0.6 if x < 7 else -0.6), 4.18, z + d)], 0.02, 6)
    for i in range(9): tuyau(ACIER, '#5b5853', [(x, 1.55 + i * 0.3, z - 0.2), (x, 1.55 + i * 0.3, z + 0.2)], 0.016, 5)
def toitplat(coul, l=14, acier=False):
    n = 13
    for i in range(n):
        a = (i - 6) / 6; mat = NOIR if acier else BOIS; boite(mat, coul, l - 1.3, 0.06, 3.5 / n - (0 if acier else 0.012), l / 2, 4.115 - a * a * 0.14, a * 1.62, rx=a * 0.17, b=0.008, coupes=5, var=0.02 if acier else 0.16)
    for x in (1.75, 4.4, 9.6, l - 1.75): boite(BOIS if not acier else NOIR, '#5d4630' if not acier else N2, 0.09, 0.05, 3.1, x, 4.12, 0, b=0.01)
    for s in (-1, 1): boite(NOIR, N2, l - 1.2, 0.08, 0.05, l / 2, 3.95, s * 1.74, b=0.01, coupes=6)
def trappe(l=14):
    for s in (-1, 1): boite(NOIR, N2, 0.06, 0.12, 1.0, l / 2 + s * 0.5, 4.17, 0, b=0.01); boite(NOIR, N2, 1.06, 0.12, 0.06, l / 2, 4.17, s * 0.5, b=0.01)
    boite(BOIS, '#2a1c12', 0.94, 0.03, 0.94, l / 2, 4.145, 0, b=0); boite(BOIS, '#7a5a3a', 0.95, 0.05, 0.95, l / 2 - 0.95, 4.2, 0, rz=0.06, b=0.01)
    for d in (-0.2, 0.2): tuyau(ACIER, '#4c4a47', [(l / 2 + d, 1.25, -0.42), (l / 2 + d, 4.1, -0.42)], 0.02, 6)
    for i in range(9): tuyau(ACIER, '#5b5853', [(l / 2 - 0.2, 1.5 + i * 0.29, -0.42), (l / 2 + 0.2, 1.5 + i * 0.29, -0.42)], 0.016, 5)
def bouts(planche, mat=PEINT):
    for x in (1.0, 13.0):
        for s in (-1, 1):
            for i in range(5): boite(mat, planche, 0.09, 2.72, 0.2, x, 2.6, s * (0.66 + i * 0.205), b=0.012, coupes=3, var=0.1)
        boite(mat, planche, 0.09, 0.62, 1.12, x, 3.65, 0, b=0.012); 
        for s in (-1, 1): boite(BOIS, '#4b3322', 0.13, 2.1, 0.08, x, 2.3, s * 0.57, b=0.01)
        boite(BOIS, '#4b3322', 0.13, 0.09, 1.22, x, 3.36, 0, b=0.01)

# ── wagon de marchandises ──
part[0] = 'chassis'; chassis(14, '#8a6a4a')
part[0] = 'acces'; rambarde(0.12, 1); rambarde(13.88, -1); echelle(0.72); echelle(13.28)
part[0] = 'fret_base'; bouts('#743c2b')
def mur_fret(s):
    n = 58
    for i in range(n):
        x = 1.1 + (i + 0.5) * 11.8 / n
        if 5.6 < x < 8.4: continue
        boite(PEINT, '#743c2b', 11.8 / n - 0.01, 2.7, 0.06, x, 2.6, s * 1.6, b=0.008, coupes=4, var=0.13)
    for x in (1.1, 3.35, 5.5, 8.5, 10.65, 12.9): boite(BOIS, '#5a3524', 0.13, 2.75, 0.1, x, 2.6, s * 1.66, b=0.015, coupes=3)
    for y in (1.32, 3.88): boite(BOIS, '#5a3524', 11.9, 0.15, 0.1, 7, y, s * 1.665, b=0.015, coupes=6)
    for a, b in ((1.1, 3.35), (3.35, 5.5), (8.5, 10.65), (10.65, 12.9)): L = math.hypot(b - a, 2.4); boite(BOIS, '#5a3524', L, 0.12, 0.06, (a + b) / 2, 2.6, s * 1.665, rz=math.atan2(2.4, b - a) * (1 if a < 7 else -1), b=0.01, coupes=3)
    for i in range(13): boite(PEINT, '#5f3020', 0.205, 2.5, 0.06, 5.68 + i * 0.22, 2.6, s * 1.69, b=0.008, coupes=3, var=0.1)
    for y in (1.6, 2.6, 3.6): boite(NOIR, N2, 2.8, 0.08, 0.03, 7, y, s * 1.73, b=0.006)
    boite(NOIR, N2, 6.2, 0.06, 0.05, 8.4, 3.93, s * 1.75, b=0.01); boite(NOIR, FER, 0.06, 0.4, 0.05, 8.15, 2.5, s * 1.77, b=0.012); boite(PEINT, '#d8cba8', 1.7, 0.03, 0.02, 3.35, 3.35, s * 1.72, b=0)
part[0] = 'fret_pres'; mur_fret(1); part[0] = 'fret_toit'; toitplat('#77604a'); trappe()
def tonneau(x, y, z, k=1.0, c='#80552f'):
    tour(BOIS, c, [(0.26 * k, 0), (0.31 * k, 0.2 * k), (0.33 * k, 0.42 * k), (0.31 * k, 0.64 * k), (0.26 * k, 0.84 * k), (0.23 * k, 0.84 * k), (0.23 * k, 0.8 * k), (0, 0.8 * k)], x, y, z, n=16, var=0.1)
    for h, r in ((0.1, 0.285), (0.27, 0.322), (0.57, 0.322), (0.74, 0.285)): tour(NOIR, FER, [(r * k, h * k), (r * k + 0.008, h * k), (r * k + 0.008, (h + 0.05) * k), (r * k, (h + 0.05) * k)], x, y, z, n=16)
def cageot(x, y, z, l, h, p, ry=0, c='#9a7447'):
    m0 = len(PIECES.setdefault(part[0], {}).get(BOIS, [])); n = 4
    for i in range(n):
        for s in (-1, 1): boite(BOIS, c, l, h / n - 0.012, 0.03, 0, (i + 0.5) * h / n, s * (p / 2 - 0.015), b=0.006, var=0.12)
        for s in (-1, 1): boite(BOIS, c, 0.03, h / n - 0.012, p - 0.06, s * (l / 2 - 0.015), (i + 0.5) * h / n, 0, b=0.006, var=0.12)
    for i in range(4): boite(BOIS, c, l, 0.03, p / 4 - 0.01, 0, h, (i - 1.5) * p / 4, b=0.006, var=0.12)
    for sx in (-1, 1):
        for sz in (-1, 1): boite(BOIS, '#6d4c2c', 0.07, h + 0.02, 0.07, sx * (l / 2 - 0.01), h / 2, sz * (p / 2 - 0.01), b=0.01)
    mt = T(x, y, z, 0, ry); r3 = mt.to_3x3(); L = PIECES[part[0]][BOIS]
    for i in range(m0, len(L)): L[i] = tuple((mt @ a, r3 @ b, k) for a, b, k in L[i])
part[0] = 'fret_dedans'
for x, z, k in ((1.6, 1.25, 1), (2.2, 1.28, 1), (12.4, -1.25, 1), (11.85, -1.27, 1), (6.4, -1.28, 1), (7.8, 1.3, 1)): tonneau(x, 1.25, z, k)
cageot(4.5, 1.25, -1.2, 0.8, 0.7, 0.6, 0.05); cageot(4.6, 1.97, -1.22, 0.6, 0.5, 0.5, -0.1); cageot(9.7, 1.25, 1.22, 0.9, 0.75, 0.6, 0.03); cageot(10.6, 1.25, 1.24, 0.65, 0.55, 0.55, -0.06); cageot(9.8, 1.25, -1.25, 0.7, 0.9, 0.55, 0.04)
for i in range(4): boite(TISSU, '#b7a078', 0.75, 0.24, 0.5, 2.0 + (i % 2) * 0.1, 1.38 + i * 0.22, -1.22, b=0.09, var=0.1)
for x in (4, 10): tuyau(NOIR, N2, [(x, 3.95, 0.7), (x, 3.55, 0.7)], 0.01, 5); cyl(LAITON, OR, 0.09, 0.05, x, 3.53, 0.7, 'y', 14, 0.01); cyl(LAMPE, '#ffcf8a', 0.065, 0.16, x, 3.42, 0.7, 'y', 12, 0.02); cyl(LAITON, OR, 0.1, 0.05, x, 3.31, 0.7, 'y', 14, 0.01)

# ── voiture des voyageurs ──
part[0] = 'voy_base'; bouts('#1f4a3f')
def mur_voy(s):
    VE, CR, BO = '#1f4a3f', '#c9a55a', '#6b3d22'
    boite(PEINT, VE, 12, 0.95, 0.07, 7, 1.75, s * 1.6, b=0.015, coupes=12); boite(PEINT, VE, 12, 0.5, 0.07, 7, 3.72, s * 1.6, b=0.015, coupes=12); boite(PEINT, CR, 11.9, 0.04, 0.085, 7, 2.15, s * 1.6, b=0, coupes=6); boite(PEINT, CR, 11.9, 0.04, 0.085, 7, 1.38, s * 1.6, b=0, coupes=6); boite(PEINT, CR, 11.9, 0.035, 0.085, 7, 3.86, s * 1.6, b=0, coupes=6); boite(BOIS, BO, 12, 0.07, 0.14, 7, 2.27, s * 1.61, b=0.015, coupes=6)
    for i in range(11): boite(PEINT, VE, 0.22 if i else 0.16, 1.25, 0.075, 1.0 + i * 1.2, 2.88, s * 1.6, b=0.012, coupes=2); boite(PEINT, CR, 0.03, 0.9, 0.09, 1.0 + i * 1.2, 2.88, s * 1.6, b=0)
    for i in range(10):
        x = 1.6 + i * 1.2; boite(VERRE, '#9fb8bd', 0.98, 1.14, 0.012, x, 2.88, s * 1.6, b=0); 
        for d in (-0.48, 0.48): boite(BOIS, BO, 0.05, 1.18, 0.1, x + d, 2.88, s * 1.6, b=0.008)
        boite(BOIS, BO, 0.98, 0.05, 0.1, x, 3.45, s * 1.6, b=0.008); boite(BOIS, BO, 0.98, 0.035, 0.08, x, 2.98, s * 1.6, b=0.008)
        for d in (-0.36, 0.36): boite(TISSU, '#7d2230', 0.2, 1.1, 0.05, x + d, 2.88, s * 1.52, b=0.02, coupes=2)
    boite(PEINT, '#e0c27a', 3.2, 0.2, 0.09, 7, 3.7, s * 1.6, b=0.01)
part[0] = 'voy_pres'; mur_voy(1); part[0] = 'voy_toit'; toitplat('#4a4038'); trappe()
for x in (3, 5, 9, 11): tour(NOIR, N2, [(0.09, 0), (0.09, 0.1), (0.15, 0.12), (0.12, 0.18), (0, 0.22)], x, 4.1, -0.9, n=12)
part[0] = 'voy_dedans'
for i in range(6):
    for s in (-1, 1):
        x = 2.0 + i * 1.95
        if abs(x - 7) < 0.8 and False: continue
        boite(TISSU, '#7d2230', 0.62, 0.14, 0.74, x, 1.72, s * 1.16, b=0.05); boite(TISSU, '#7d2230', 0.12, 0.62, 0.74, x - 0.3, 2.06, s * 1.16, rz=0.12, b=0.045); boite(BOIS, '#5a3420', 0.09, 0.95, 0.06, x - 0.31, 1.75, s * 0.77, rz=0.06, b=0.015); boite(BOIS, '#5a3420', 0.55, 0.05, 0.06, x - 0.02, 2.0, s * 0.77, b=0.015); boite(BOIS, '#5a3420', 0.06, 0.45, 0.06, x + 0.24, 1.5, s * 0.77, b=0.012); boite(BOIS, '#5a3420', 0.6, 0.3, 0.68, x, 1.45, s * 1.17, b=0.02)
boite(TISSU, '#8c2f35', 11.6, 0.02, 0.9, 7, 1.26, 0, b=0, coupes=8)
for s in (-1, 1): boite(TISSU, '#c9a55a', 11.6, 0.022, 0.05, 7, 1.261, s * 0.4, b=0, coupes=6); tuyau(LAITON, OR, [(1.4, 3.42, s * 1.15), (12.6, 3.42, s * 1.15)], 0.014, 6)
for x in (3.2, 7.9, 10.8): tuyau(LAITON, OR, [(x, 3.98, 0), (x, 3.62, 0)], 0.014, 6); tour(LAITON, OR, [(0.05, 0), (0.16, 0.03), (0.05, 0.08)], x, 3.52, 0, n=16); tour(LAMPE, '#ffd9a0', [(0.04, -0.2), (0.08, -0.13), (0.075, -0.04), (0.03, 0.02)], x, 3.54, 0, n=14)

# ── wagon blindé ──
part[0] = 'coffre_base'; bouts('#4d5359', NOIR)
def mur_coffre(s):
    for i in range(6):
        if s > 0 and i == 4: boite(NOIR, '#4d5359', 0.35, 2.7, 0.1, 9.17, 2.6, 1.6, b=0.02, coupes=3); boite(NOIR, '#4d5359', 0.6, 2.7, 0.1, 11.0 - 0.1, 2.6, 1.6, b=0.02, coupes=3); boite(NOIR, '#4d5359', 1.4, 0.5, 0.1, 10.0, 3.7, 1.6, b=0.02); continue
        boite(NOIR, '#4d5359', 1.98, 2.7, 0.1, 2.0 + i * 2, 2.6, s * 1.6, b=0.025, coupes=1, var=0.06)
    for i in range(7): boite(NOIR, '#3a3f45', 0.18, 2.75, 0.06, 1.05 + i * 1.985, 2.6, s * 1.67, b=0.015, coupes=3)
    for y in (1.35, 2.6, 3.85):
        if s > 0 and y == 2.6: boite(NOIR, '#3a3f45', 8.2, 0.16, 0.06, 5.2, y, s * 1.67, b=0.015, coupes=5); boite(NOIR, '#3a3f45', 1.9, 0.16, 0.06, 12.0, y, s * 1.67, b=0.015); continue
        boite(NOIR, '#3a3f45', 11.9, 0.16, 0.06, 7, y, s * 1.67, b=0.015, coupes=6)
    for i in range(7):
        for k in range(10): rivet(NOIR, '#6a7078', 1.05 + i * 1.985, 1.45 + k * 0.26, s * 1.7, 'z' if s > 0 else '-z', 0.026)
    for y in (1.35, 3.85):
        for k in range(24): rivet(NOIR, '#6a7078', 1.3 + k * 0.5, y, s * 1.7, 'z' if s > 0 else '-z', 0.026)
    for x in (3.0, 7.0): boite(NOIR, '#17181a', 0.5, 0.16, 0.04, x, 3.2, s * 1.68, b=0.01); boite(ACIER, RAIL, 0.62, 0.05, 0.05, x, 3.31, s * 1.7, b=0.01)
    boite(LAITON, OR, 1.6, 0.34, 0.03, 5.0, 2.1, s * 1.69, b=0.01)
part[0] = 'coffre_loin'; mur_coffre(-1); part[0] = 'coffre_pres'; mur_coffre(1); part[0] = 'coffre_toit'; toitplat('#50565c', acier=True)
for x in (3.2, 6.4, 9.6):
    for k in range(11): rivet(NOIR, '#767c84', x, 4.12 - ((k - 5) / 5) ** 2 * 0.12, (k - 5) * 0.29, 'y', 0.026)
part[0] = 'coffre_volet'; boite(NOIR, '#565c63', 1.42, 2.1, 0.09, 0, 0, 0, b=0.03, coupes=3)
for y in (-0.8, 0, 0.8): boite(NOIR, '#3a3f45', 1.42, 0.12, 0.05, 0, y, 0.06, b=0.012); [rivet(NOIR, '#767c84', -0.6 + k * 0.3, y, 0.085, 'z', 0.024) for k in range(5)]
part[0] = 'coffre_dedans'
for i in range(5):                                                                                  # râteliers, caisses scellées et banc du garde
    boite(NOIR, '#3a3f45', 0.05, 2.3, 0.05, 1.6 + i * 0.6, 2.4, -1.45, b=0.008)
for y in (1.5, 2.1, 2.7): boite(NOIR, '#3a3f45', 2.5, 0.04, 0.4, 2.8, y, -1.32, b=0.008); [boite(BOIS, '#7a5432', 0.34, 0.24, 0.3, 1.9 + k * 0.45, y + 0.15, -1.32, b=0.012, var=0.12) for k in range(5)]
boite(BOIS, '#6b4a2f', 1.8, 0.07, 0.4, 12.0, 1.7, -1.3, b=0.015); [boite(NOIR, N2, 0.06, 0.42, 0.34, x, 1.46, -1.3, b=0.01) for x in (11.3, 12.7)]
for x in (3.4, 9.2, 12.2): tuyau(NOIR, N2, [(x, 3.95, 0.7), (x, 3.55, 0.7)], 0.01, 5); cyl(LAITON, OR, 0.09, 0.05, x, 3.53, 0.7, 'y', 14, 0.01); cyl(LAMPE, '#ffcf8a', 0.065, 0.16, x, 3.42, 0.7, 'y', 12, 0.02); cyl(LAITON, OR, 0.1, 0.05, x, 3.31, 0.7, 'y', 14, 0.01)
# chambre forte : bâti (origine au sol, dos au mur du fond) et porte ronde
part[0] = 'forte_bati'; W = '#59606a'
boite(NOIR, W, 0.32, 2.3, 0.75, -1.15, 1.15, -0.35, b=0.04, coupes=4); boite(NOIR, W, 0.32, 2.3, 0.75, 1.15, 1.15, -0.35, b=0.04, coupes=4); boite(NOIR, W, 2.6, 0.24, 0.75, 0, 2.2, -0.35, b=0.04, coupes=3); boite(NOIR, W, 2.6, 0.2, 0.75, 0, 0.1, -0.35, b=0.04, coupes=3); boite(NOIR, '#23262a', 2.2, 2.0, 0.06, 0, 1.15, -0.7, b=0)
for sx in (-1, 1):
    for sy in (-1, 1): boite(NOIR, W, 0.5, 0.5, 0.3, sx * 0.85, 1.15 + sy * 0.85, -0.13, rz=P / 4, b=0.03)
anneau(ACIER, RAIL, 0.98, 0.06, 0, 1.15, 0.03, 'z', 48, 10); [rivet(LAITON, OR, math.cos(k / 16 * math.tau) * 1.12, 1.15 + math.sin(k / 16 * math.tau) * 1.12 * 0.98, 0.035, 'z', 0.034) for k in range(16)]
for y in (0.32, 0.75, 1.18, 1.6): boite(ACIER, FER, 1.8, 0.03, 0.4, 0, y, -0.45, b=0.006)
part[0] = 'forte_porte'
tour(ACIER, '#8f959d', [(0.88, -0.22), (0.93, -0.18), (0.93, -0.04), (0.98, 0.0), (0.98, 0.08), (0.92, 0.12), (0.62, 0.12), (0.58, 0.16), (0.3, 0.16), (0.26, 0.2), (0, 0.2)], 0, 0, 0, rx=P / 2, n=56); anneau(LAITON, OR, 0.77, 0.025, 0, 0, 0.125, 'z', 48, 8); anneau(LAITON, OR, 0.44, 0.02, 0, 0, 0.165, 'z', 40, 8)
for k in range(12): a = k / 12 * math.tau; cyl(ACIER, RAIL, 0.045, 0.2, math.cos(a) * 0.9, math.sin(a) * 0.9, -0.1, 'z', 12, 0.01); rivet(LAITON, OR, math.cos(a + 0.26) * 0.86, math.sin(a + 0.26) * 0.86, 0.12, 'z', 0.03)
part[0] = 'forte_volant'; anneau(LAITON, OR, 0.34, 0.028, 0, 0, 0.12, 'z', 36, 8); cyl(LAITON, OR, 0.09, 0.2, 0, 0, 0.06, 'z', 20, 0.02)
for k in range(5): a = k / 5 * math.tau; tuyau(LAITON, OR, [(0, 0, 0.1), (math.cos(a) * 0.46, math.sin(a) * 0.46, 0.13)], 0.022, 8); tour(LAITON, OR, [(0, -0.045), (0.04, 0), (0, 0.045)], math.cos(a) * 0.46, math.sin(a) * 0.46, 0.13, n=10)

# ── wagon plat (départ) et tender ──
part[0] = 'plat_base'
for s in (-1, 1):
    for i in range(8): boite(BOIS, '#6d4c33', 0.1, 0.6, 0.1, 1 + i * 1.71, 1.5, s * 1.56, b=0.015)
    for y in (1.48, 1.7): boite(BOIS, '#7d5b3c', 12.4, 0.14, 0.05, 7, y, s * 1.5, b=0.012, coupes=6, var=0.1)
for x, z, k in ((3.4, -1.05, 1), (4.1, -1.1, 1), (8.2, 1.1, 1), (11.6, 1.08, 1), (12.2, 1.12, 1)): tonneau(x, 1.25, z, k)
cageot(7.4, 1.25, -1.05, 1.0, 0.8, 0.75, 0.06); cageot(7.3, 2.06, -1.05, 0.7, 0.55, 0.6, -0.12); cageot(11.7, 1.25, -1.05, 0.9, 0.7, 0.75, -0.05)
for i in range(3): cyl(BOIS, '#7a5330', 0.17, 3.0, 2.6 + (i % 2) * 0.1, 1.42 + (0.3 if i == 2 else 0), 1.1 - (0.17 if i == 2 else i * 0.36), 'x', 12, 0.02, 0.1)
part[0] = 'tender'; chassis(9, '#4b4d50')
for s in (-1, 1):
    boite(NOIR, VERT, 8.3, 1.6, 0.1, 4.5, 2.05, s * 1.5, b=0.03, coupes=6); tuyau(LAITON, OR, [(0.35, 2.88, s * 1.52), (8.65, 2.88, s * 1.52)], 0.035, 8); boite(LAITON, OR, 7.6, 0.03, 0.02, 4.5, 2.6, s * 1.56, b=0); boite(LAITON, OR, 7.6, 0.03, 0.02, 4.5, 1.5, s * 1.56, b=0)
    for i in range(22): rivet(NOIR, '#46655d', 0.6 + i * 0.37, 2.74, s * 1.55, 'z' if s > 0 else '-z', 0.022); rivet(NOIR, '#46655d', 0.6 + i * 0.37, 1.34, s * 1.55, 'z' if s > 0 else '-z', 0.022)
boite(NOIR, VERT, 0.1, 1.6, 2.9, 0.35, 2.05, 0, b=0.03, coupes=3); boite(NOIR, VERT, 0.1, 1.3, 2.9, 8.65, 1.9, 0, b=0.03, coupes=3); boite(NOIR, N1, 8.2, 0.12, 2.9, 4.5, 2.62, 0, b=0.01, coupes=5); boite(NOIR, N2, 1.6, 0.14, 2.2, 1.2, 2.7, 0, b=0.03); tour(NOIR, N2, [(0.35, 0), (0.35, 0.12), (0.3, 0.16), (0, 0.18)], 1.2, 2.72, 0.7, n=24)
for i in range(170):                                                                                # charbon
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.13 + R.random() * 0.14)
    for v in bm.verts: v.co *= 0.75 + R.random() * 0.5
    x = 2.2 + R.random() * 6.2; z = (R.random() - 0.5) * 2.7; bm.faces.ensure_lookup_table(); poser(bm, NOIR, '#15161a', T(x, 2.66 + R.random() * 0.06 + max(0, abs(z) - 0.75) * 0.26, z, R.random() * 6, R.random() * 6), 0.35, angle=0.2)

# ═══ Portes, leviers, butin ═══
part[0] = 'porte'
for i in range(5): boite(BOIS, '#7a4f30', 0.05, 2.02, 0.2, 0, 1.01, 0.12 + i * 0.205, b=0.01, coupes=2, var=0.1)
for y in (0.3, 1.0, 1.75): boite(NOIR, N2, 0.075, 0.09, 1.02, 0, y, 0.53, b=0.01); [rivet(ACIER, FER, 0.04, y, 0.12 + k * 0.27, 'x', 0.018) for k in range(4)]
tour(LAITON, OR, [(0.03, 0), (0.03, 0.06), (0.055, 0.08), (0.05, 0.13), (0, 0.15)], 0.03, 1.05, 0.95, rz=-P / 2, n=12); tour(LAITON, OR, [(0.03, 0), (0.03, 0.06), (0.055, 0.08), (0.05, 0.13), (0, 0.15)], -0.03, 1.05, 0.95, rz=P / 2, n=12)
part[0] = 'porteB'
boite(NOIR, '#565c63', 0.08, 2.02, 1.06, 0, 1.01, 0.53, b=0.025, coupes=3)
for y in (0.2, 1.0, 1.8): boite(NOIR, '#3a3f45', 0.12, 0.13, 1.04, 0, y, 0.53, b=0.015); [rivet(LAITON, OR, 0.06, y, 0.1 + k * 0.29, 'x', 0.024) for k in range(4)]; [rivet(LAITON, OR, -0.06, y, 0.1 + k * 0.29, '-x', 0.024) for k in range(4)]
part[0] = 'levier_socle'; boite(NOIR, '#3a3f45', 0.34, 0.5, 0.26, 0, 0.6, 0, b=0.03); boite(NOIR, N2, 0.42, 0.36, 0.32, 0, 0.18, 0, b=0.03); boite(LAITON, OR, 0.36, 0.05, 0.28, 0, 0.86, 0, b=0.01); tour(LAMPE, '#ffffff', [(0.05, 0), (0.05, 0.05), (0.03, 0.08), (0, 0.09)], -0.17, 0.62, 0, rz=P / 2, n=12)
part[0] = 'levier_bras'; tuyau(ACIER, RAIL, [(0, 0, 0), (0, 0.62, 0)], 0.026, 10); cyl(PEINT, '#c23a26', 0.045, 0.24, 0, 0.68, 0, 'y', 14, 0.02)
part[0] = 'caisse'; 
for i in range(3):
    for s in (-1, 1): boite(BOIS, '#a07a48', 0.82, 0.145, 0.03, 0, 0.09 + i * 0.155, s * 0.25, b=0.008, var=0.1); boite(BOIS, '#a07a48', 0.03, 0.145, 0.5, s * 0.4, 0.09 + i * 0.155, 0, b=0.008, var=0.1)
boite(BOIS, '#3a2a1a', 0.78, 0.03, 0.48, 0, 0.04, 0, b=0)
for s in (-1, 1): boite(NOIR, FER, 0.07, 0.5, 0.56, s * 0.3, 0.25, 0, b=0.01) if False else [boite(NOIR, N2, 0.07, 0.49, 0.02, s * 0.3, 0.25, q * 0.272, b=0.006) for q in (-1, 1)]
boite(LAITON, OR, 0.13, 0.15, 0.03, 0, 0.4, 0.275, b=0.012)
part[0] = 'caisse_couv'                                                                             # charnière à l'arrière (z = 0)
for i in range(4): a = (i - 1.5) / 1.5; boite(BOIS, '#a07a48', 0.84, 0.04, 0.142, 0, 0.05 - a * a * 0.045, 0.265 + a * 0.2, rx=a * 0.4, b=0.008, var=0.1)
for s in (-1, 1): boite(NOIR, N2, 0.07, 0.02, 0.5, s * 0.3, 0.078, 0.265, b=0.006)
part[0] = 'valise'; boite(TISSU, '#6d4224', 0.62, 0.2, 0.4, 0, 0.1, 0, b=0.03); [boite(LAITON, OR, 0.07, 0.07, 0.07, sx * 0.29, 0.05, sz * 0.18, b=0.015) for sx in (-1, 1) for sz in (-1, 1)]; [boite(TISSU, '#3f2412', 0.05, 0.21, 0.415, sx * 0.17, 0.1, 0, b=0.008) for sx in (-1, 1)]
part[0] = 'valise_couv'; boite(TISSU, '#774a29', 0.62, 0.1, 0.4, 0, 0.05, 0.2, b=0.03); [boite(TISSU, '#3f2412', 0.05, 0.11, 0.415, sx * 0.17, 0.05, 0.2, b=0.008) for sx in (-1, 1)]; [boite(LAITON, OR, 0.06, 0.05, 0.02, sx * 0.17, 0.02, 0.41, b=0.008) for sx in (-1, 1)]; tuyau(TISSU, '#3f2412', [(-0.09, 0.03, 0.4), (-0.08, 0.04, 0.46), (0.08, 0.04, 0.46), (0.09, 0.03, 0.4)], 0.013, 6)
part[0] = 'coffre'; boite(NOIR, '#23312c', 0.1, 1.3, 0.8, -0.45, 0.68, 0, b=0.03, coupes=2); boite(NOIR, '#23312c', 0.1, 1.3, 0.8, 0.45, 0.68, 0, b=0.03, coupes=2); boite(NOIR, '#23312c', 1.0, 0.1, 0.8, 0, 1.3, 0, b=0.03); boite(NOIR, '#23312c', 1.0, 0.1, 0.8, 0, 0.1, 0, b=0.03); boite(NOIR, '#121715', 0.9, 1.2, 0.05, 0, 0.7, -0.36, b=0); boite(NOIR, FER, 0.85, 0.03, 0.6, 0, 0.7, 0, b=0.005); [cyl(NOIR, N1, 0.06, 0.08, sx * 0.4, 0.03, sz * 0.3, 'z', 12, 0.01) for sx in (-1, 1) for sz in (-1, 1)]
part[0] = 'coffre_couv'; boite(NOIR, '#2a3b35', 0.82, 1.1, 0.1, 0.41, 0, 0, b=0.03, coupes=2); boite(LAITON, OR, 0.7, 0.02, 0.012, 0.41, 0.47, 0.05, b=0); boite(LAITON, OR, 0.7, 0.02, 0.012, 0.41, -0.47, 0.05, b=0); cyl(LAITON, OR, 0.1, 0.05, 0.41, 0.15, 0.07, 'z', 24, 0.012); cyl(ACIER, RAIL, 0.045, 0.09, 0.41, 0.15, 0.08, 'z', 16, 0.01); tuyau(LAITON, OR, [(0.62, -0.1, 0.1), (0.62, 0.06, 0.1)], 0.018, 8); tuyau(LAITON, OR, [(0.54, -0.02, 0.1), (0.7, -0.02, 0.1)], 0.018, 8)
part[0] = 'sac'; tour(TISSU, '#b59a68', [(0.0, 0), (0.17, 0.01), (0.23, 0.08), (0.24, 0.18), (0.19, 0.3), (0.08, 0.38), (0.055, 0.4), (0.09, 0.45), (0.12, 0.49), (0.02, 0.46)], n=18); anneau(TISSU, '#6d4a26', 0.062, 0.016, 0, 0.4, 0, 'y', 16, 6)
part[0] = 'lingot'
for x, z, y in ((-0.13, -0.08, 0), (0.13, -0.08, 0), (-0.13, 0.08, 0), (0.13, 0.08, 0), (0, 0, 0.09), (0, -0.14, 0.09)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: k = 0.8 if v.co.y > 0 else 1.0; v.co = V((v.co.x * 0.24 * k, v.co.y * 0.08, v.co.z * 0.13 * k))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.008, segments=1, affect='EDGES'); poser(bm, LAITON, '#f0bd4a', T(x, y + 0.04, z), 0.03)

# ═══ Cheval : formes organiques fondues par Blender, en morceaux articulés ═══
def chair(nom, mat, c, boules, res=0.045, vox=None, teinte=None):
    part[0] = nom; mb = bpy.data.metaballs.new('m'); mb.resolution = res; mb.threshold = 0.6; ob = bpy.data.objects.new('m', mb); bpy.context.scene.collection.objects.link(ob)
    for (x, y, z, rx, ry, rz_, inc) in boules:
        e = mb.elements.new(); e.type = 'ELLIPSOID'; e.co = (x, y, z); m = max(rx, ry, rz_); e.radius = m * 1.45; e.size_x, e.size_y, e.size_z = rx / m, ry / m, rz_ / m; e.rotation = M.Rotation(inc, 4, 'Z').to_quaternion()
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True); poser(bm, mat, c); bpy.data.objects.remove(ob)
CH = '#8a5a36'
chair('ch_corps', TISSU, CH, [(-0.55, 1.32, 0, 0.42, 0.36, 0.33, 0), (-0.1, 1.26, 0, 0.55, 0.33, 0.33, 0), (0.42, 1.3, 0, 0.38, 0.38, 0.31, 0), (0.7, 1.5, 0, 0.32, 0.22, 0.19, 0.9), (0.9, 1.78, 0, 0.32, 0.17, 0.14, 1.0), (1.05, 2.0, 0, 0.2, 0.15, 0.12, 0.7), (-0.75, 1.15, 0.13, 0.2, 0.3, 0.17, 0), (-0.75, 1.15, -0.13, 0.2, 0.3, 0.17, 0), (0.5, 1.12, 0.12, 0.18, 0.28, 0.14, 0), (0.5, 1.12, -0.12, 0.18, 0.28, 0.14, 0)], 0.075)
chair('ch_tete', TISSU, CH, [(0.05, 0.0, 0, 0.2, 0.15, 0.11, -0.6), (0.2, -0.13, 0, 0.24, 0.115, 0.09, -0.75), (0.34, -0.29, 0, 0.13, 0.09, 0.075, -0.75)], 0.045)
part[0] = 'ch_tete'
for s in (-1, 1): tour(TISSU, '#6b4326', [(0.035, 0), (0.045, 0.06), (0.0, 0.17)], -0.02, 0.12, s * 0.065, rz=0.15, rx=s * 0.2, n=8); tour(NOIR, '#0d0a08', [(0, -0.022), (0.024, 0), (0, 0.022)], 0.12, 0.01, s * 0.1, n=10); tuyau(TISSU, '#2a190e', [(0.1, 0.14, s * 0.07), (0.17, -0.02, s * 0.115), (0.25, -0.22, s * 0.09)], 0.011, 5)
tuyau(TISSU, '#2a190e', [(0.29, -0.13, 0.08), (0.34, -0.12, 0), (0.29, -0.13, -0.08)], 0.011, 5)
part[0] = 'ch_corps'
for i in range(16): k = i / 15; boite(TISSU, '#1c120c', 0.06, 0.24 + 0.08 * math.sin(k * 9), 0.09, 0.52 + k * 0.5, 1.66 + k * 0.52, 0.02 * math.sin(i * 2), rz=-0.7 + R.random() * 0.3, b=0.02)
boite(TISSU, '#7c2c22', 0.72, 0.05, 0.66, -0.12, 1.57, 0, b=0.02); [boite(TISSU, '#7c2c22', 0.72, 0.36, 0.04, -0.12, 1.42, s * 0.345, rx=-s * 0.1, b=0.015) for s in (-1, 1)]
boite(TISSU, '#4a2a17', 0.5, 0.1, 0.36, -0.12, 1.63, 0, b=0.045); boite(TISSU, '#4a2a17', 0.1, 0.2, 0.34, -0.36, 1.72, 0, rz=0.3, b=0.045); tour(TISSU, '#3a2010', [(0.03, 0), (0.03, 0.1), (0.055, 0.13), (0, 0.16)], 0.13, 1.66, 0, n=12)
for s in (-1, 1): boite(TISSU, '#4a2a17', 0.34, 0.4, 0.03, -0.08, 1.42, s * 0.37, b=0.012); boite(TISSU, '#2a190e', 0.04, 0.45, 0.02, -0.04, 1.1, s * 0.39, b=0.005); anneau(ACIER, FER, 0.07, 0.013, -0.04, 0.84, s * 0.39, 'x', 14, 5); tuyau(TISSU, '#2a190e', [(1.2, 1.8, s * 0.09), (0.7, 1.72, s * 0.17), (0.2, 1.8, s * 0.04)], 0.01, 5)
part[0] = 'ch_queue'
for i in range(7): boite(TISSU, '#1c120c', 0.1 - i * 0.008, 0.18, 0.13 - i * 0.012, -0.03 - 0.02 * i, -0.06 - i * 0.12, 0, rz=0.1, b=0.03)
def patte(nom, l, r1, r2, sabot): 
    part[0] = nom; tour(TISSU, CH if not sabot else '#5a3822', [(0.02, r1 * 0.7), (r1 * 0.8, r1 * 0.4), (r1, 0), (r1 * 0.85, -l * 0.35), (r2 * 1.05, -l * 0.75), (r2 * 1.2, -l), (r2, -l - 0.03)], n=14)
    if sabot: tour(NOIR, '#1a1512', [(0.045, -l + 0.02), (0.06, -l - 0.05), (0.072, -l - 0.1), (0, -l - 0.1)], 0.02, 0, 0, n=12)
patte('ch_cuisse', 0.5, 0.13, 0.062, False); patte('ch_canon', 0.42, 0.062, 0.042, True)

# ═══ Ombres de contact : 28 rayons par sommet, mélangées à la couleur ═══
DIRS = []
for i in range(28): h = 1 - (i + 0.5) / 28; a = i * 2.39996; DIRS.append(V((math.cos(a) * math.sqrt(1 - h * h), math.sin(a) * math.sqrt(1 - h * h), h)))
GR = {'fret': ['chassis', 'fret_base', 'fret_pres', 'fret_toit', 'fret_dedans'], 'voy': ['chassis', 'voy_base', 'voy_pres', 'voy_toit', 'voy_dedans'], 'coffre_w': ['chassis', 'coffre_base', 'coffre_loin', 'coffre_pres', 'coffre_toit', 'coffre_dedans']}
def famille(n): return GR['fret'] if n == 'chassis' else next((g for g in GR.values() if n in g), [n])
arbres = {}
def arbre(n):
    f = tuple(famille(n))
    if f not in arbres:
        vs, fs = [], []
        for p in f:
            for mat, L in PIECES[p].items():
                if mat in (VERRE,): continue
                for t in L: i = len(vs); vs += [t[0][0], t[1][0], t[2][0]]; fs.append((i, i + 1, i + 2))
        arbres[f] = BVHTree.FromPolygons(vs, fs)
    return arbres[f]
def ao(b, p, n):
    q = n.to_track_quat('Z', 'Y'); o = p + n * 0.012; s = 0
    for d in DIRS:
        h = b.ray_cast(o, q @ d, 0.9)
        if h[0] is not None: s += 1 - (h[3] / 0.9) ** 0.7
    return max(0.22, 1 - s / len(DIRS) * 1.05)
tampon = bytearray(); index = []; tv = tf = 0
for nom, mats in PIECES.items():
    b = arbre(nom); cache = {}
    for mat, L in sorted(mats.items()):
        vs, idx, vu = bytearray(), [], {}
        for t in L:
            for p, n, c in t:
                k = (round(p.x, 3), round(p.y, 3), round(p.z, 3), round(n.x, 1), round(n.y, 1), round(n.z, 1), c)
                if k not in vu:
                    a = k[:6]
                    if a not in cache: cache[a] = 1.0 if mat in (LAMPE, VERRE) else ao(b, p, n)
                    o = cache[a]; vu[k] = len(vu); vs += struct.pack('<3h3b3B', *[max(-32767, min(32767, round(q * 1000))) for q in p], *[max(-127, min(127, round(q * 127))) for q in n], *[max(0, min(255, round(q * o * 255))) for q in c])
                idx.append(vu[k])
        n = len(vu); gros = n > 65535; index.append(f"['{nom}',{mat},{n},{len(idx)}]"); tampon += vs + struct.pack(f"<{len(idx)}{'I' if gros else 'H'}", *idx); tv += n; tf += len(idx) // 3
        if gros: print('TROP GROS', nom, n)
print('MODELES', len(PIECES), 'pièces', tv, 'sommets', tf, 'triangles', len(tampon) // 1024, 'Ko')
ici = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'braquage', 'modeles.js')
open(ici, 'w').write("// Fabriqué par outils/blender/train.py : ne pas modifier à la main.\n// [pièce, matière, sommets, indices] puis, à la suite : position (mm), normale et couleur de chaque sommet, et les triangles.\nexport const PLAN = [" + ','.join(index) + "];\nexport const DONNEES = '" + base64.b64encode(bytes(tampon)).decode() + "';\n")
