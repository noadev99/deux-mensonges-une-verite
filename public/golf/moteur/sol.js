// ⛳ Le sol : une seule surface, peinte par un shader d'après les zones du terrain.
import * as THREE from '../vendor/three.js';

// couleurs du sol, dans l'ordre : herbe haute ×3, coupe, fairway ×2, green ×2, sable ×2, bord du bunker, rive
const CAMPAGNE = [[.105, .255, .045], [.20, .37, .075], [.31, .36, .10], [.15, .35, .06], [.17, .42, .075], [.235, .51, .10], [.17, .50, .10], [.215, .58, .125], [.76, .54, .22], [.92, .71, .35], [.13, .27, .05], [.36, .31, .19]];
function palette(S) { if (!S) return CAMPAGNE.map((c) => new THREE.Vector3(...c)); return [...S.rough, S.coupe, ...S.fairway, ...S.green, ...S.sable, S.bord, S.rive].map((h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(1.12); }); }

export function creerSol(terrain, temps) {
  const W = terrain.W || {}, S = W.sol;
  const { nx, nz, x0, z0, H, zones } = terrain;
  const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), ao = new Float32Array(nx * nz).fill(1);
  // occlusion ambiante calculée une fois : le sol s'assombrit au pied des arbres et des rochers
  const assombrir = (x, z, r, f) => {
    for (let j = Math.max(0, Math.floor(z - r - z0)); j <= Math.min(nz - 1, z + r - z0); j++) for (let i = Math.max(0, Math.floor(x - r - x0)); i <= Math.min(nx - 1, x + r - x0); i++) {
      const d = Math.hypot(x0 + i - x, z0 + j - z) / r; if (d < 1) ao[j * nx + i] *= 1 - f * (1 - d * d);
    }
  };
  terrain.arbres.forEach((a) => assombrir(a.x, a.z, a.r * 1.5, 0.42)); terrain.rochers.forEach((r) => assombrir(r.x, r.z, r.r * 1.9, 0.5));
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
    pos[k * 3] = x0 + i; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = z0 + j;
    const a = H[k - (i > 0)], b = H[k + (i < nx - 1)], c = H[j > 0 ? k - nx : k], d = H[j < nz - 1 ? k + nx : k], l = Math.hypot(a - b, 2, c - d);
    nor[k * 3] = (a - b) / l; nor[k * 3 + 1] = 2 / l; nor[k * 3 + 2] = (c - d) / l;
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0, q = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('ombrage', new THREE.BufferAttribute(ao, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const carte = new THREE.DataTexture(zones, nx, nz, THREE.RGBAFormat);
  carte.magFilter = carte.minFilter = THREE.LinearFilter; carte.needsUpdate = true;

  const uni = { zones: { value: carte }, cadre: { value: new THREE.Vector4(x0, z0, nx, nz) }, grille: { value: 0 }, trou: { value: new THREE.Vector3(terrain.trou.x, terrain.trou.y, terrain.trou.z) }, temps, pal: { value: palette(S) }, largeRive: { value: S?.largeRive || 1.9 }, monde: { value: new THREE.Vector4(W.gel ? 1 : 0, S?.neon ? 1 : 0, W.eau?.lave ? 1 : 0, W.creux ? 1 : 0) } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.25 }); mat.userData.matiere = !S || S.matiere === undefined ? { matiere: 'herbe', echelle: 0.6, relief: 0.75, usure: S ? 0.4 : 0.55 } : S.matiere && { matiere: S.matiere, echelle: 1.2, relief: 0.8, usure: 0.5 };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ombrage; varying vec3 vMonde; varying float vOmb, vPlat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMonde = position; vOmb = ombrage; vPlat = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 pal[12]; uniform float largeRive; uniform vec4 monde; varying float vPlat; vec3 lueur = vec3(0.);
      varying vec3 vMonde; varying float vOmb; uniform sampler2D zones; uniform vec4 cadre; uniform float grille; uniform vec3 trou; uniform float temps;
      float ha(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
      float br(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y); }
      float grain(vec2 p){ return br(p)*.5+br(p*2.3)*.3+br(p*5.1)*.2; }
      float rug = 1.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 p = vMonde.xz; float loin = length(vViewPosition);
        vec4 zo = (texture2D(zones, (p - cadre.xy + .5) / cadre.zw) - .5) * 21.25;      // distance (m) à l'intérieur de chaque zone
        float fin = 1. - smoothstep(18., 70., loin), bord = (br(p*1.7)-.5)*.5;
        float av = clamp(loin*.0025, .05, .6);
        float g0 = grain(p*.12), g1 = grain(p*1.3), g2 = br(p*34.)*fin;
        vec3 rough = mix(pal[0], pal[1], g0*.75+g1*.35) * (.86+.28*g2);
        rough = mix(rough, pal[2], smoothstep(.62,.85,grain(p*.045+7.))*.35);
        float bande = smoothstep(-.12,.12,sin(p.x*.785+p.y*.16)) , bande2 = smoothstep(-.12,.12,sin(p.y*.62-p.x*.1));
        vec3 fair = mix(pal[4], pal[5], bande*.6+bande2*.4) * (.92+.12*g1+.09*g2);
        vec3 gre = mix(pal[6], pal[7], step(0.,sin((p.x+p.y)*1.5))*.55) * (.96+.06*g1+.05*g2);
        float ride = sin(p.x*9.+p.y*5.+br(p*1.2)*7.)*.5+.5;
        vec3 sab = mix(pal[8], pal[9], g1*.7+ride*.28*fin) * (.94+.12*g2);
        vec3 c = rough;
        c = mix(c, pal[3]*(.9+.2*g2), smoothstep(-2.2-av,-2.0+av, zo.r+bord)*.75);         // première coupe
        c = mix(c, fair, smoothstep(-av,av, zo.r+bord*.4));
        c = mix(c, fair*1.04, smoothstep(-2.5-av,-2.5+av, zo.g));
        float dg = smoothstep(-av*.6,av*.6, zo.g); c = mix(c, gre, dg);
        float ds = smoothstep(-av*.5,av*.5, zo.b+bord*.35);
        c = mix(c, pal[10], smoothstep(-.35-av*.4,-.1,zo.b+bord*.35)*(1.-ds)*.8); c = mix(c, sab, ds);
        if (monde.w > .5) c = mix(c, mix(pal[0], pal[1], step(.5, fract(vMonde.y*.42+g0*.5)))*mix(.7, 1.1, step(.35, fract(vMonde.y*1.13+g0))), smoothstep(.86, .7, vPlat));
        float ri = smoothstep(-largeRive,-.3, zo.a + (largeRive > 3. ? bord*2. : 0.)); if (monde.x < .5) c = mix(c, pal[11]*(monde.z > .5 ? .12 : .8+.4*g1), ri);
        if (monde.x > .5) { float gl = smoothstep(-.6, .5, zo.a+bord)*(1.-dg); vec2 q = p*.16+vec2(br(p*.3),br(p*.3+9.))*1.6; float fe = 1.-smoothstep(0., .05, abs(br(q)-.5)), f2 = 1.-smoothstep(0., .03, abs(br(q*2.7+5.)-.5)); vec3 gc = mix(vec3(.30,.58,.80), vec3(.56,.80,.93), g0) + fe*.3 + f2*.16; c = mix(c, gc, gl); rug = mix(rug, .12, gl); }
        if (monde.z > .5) { float bv = smoothstep(-3.2, -.2, zo.a)*(1.-dg); lueur += vec3(1., .22, .03)*bv*bv*(.75+.25*sin(temps*1.4+p.x*.2)); float cr = 1.-smoothstep(0., .022, abs(br(p*.13)-.5)); lueur += vec3(1.,.25,.04)*cr*smoothstep(-6., -12., zo.r)*(1.-smoothstep(-9.,-3.,zo.g))*.5; }
        if (monde.y > .5) { vec2 q = abs(fract(p*.25)-.5), w = fwidth(p*.25); float li = max(smoothstep(.5-w.x*1.6-.008, .5-w.x*.3, q.x), smoothstep(.5-w.y*1.6-.008, .5-w.y*.3, q.y)) * (1.-smoothstep(60., 260., loin)); float ho = 1.-smoothstep(-.2, .2, zo.r);
          lueur += li*mix(vec3(.05,.42,.6)*.45, vec3(.62,.08,.75)*.8, ho)*(1.-dg)*(1.-ds);
          float e = max(.11, loin*.0016); lueur += vec3(.05,1.3,1.7)*smoothstep(e, 0., abs(zo.r))*(1.-smoothstep(-3.,-1.,zo.g)) + vec3(.25,1.7,.5)*smoothstep(e, 0., abs(zo.g)) + vec3(1.8,.12,1.)*smoothstep(e, 0., abs(zo.b)); }
        c *= mix(.72, 1., vOmb*vOmb)*mix(.8,1.,vOmb);
        // grille de lecture du green : bleu = plus bas que le trou, orange = plus haut
        if (grille > .01 && dg > .01) {
          vec2 q = abs(fract(p)-.5), w = fwidth(p)*.8; float li = max(smoothstep(.5-w.x-.012,.5-.006,q.x), smoothstep(.5-w.y-.012,.5-.006,q.y));
          float dh = clamp((vMonde.y-trou.y)*3.2,-1.,1.); vec3 cg = mix(vec3(1.), dh>0.?vec3(1.,.55,.15):vec3(.25,.6,1.), abs(dh));
          c = mix(c, cg, li*dg*grille*.34*(1.-smoothstep(25.,45.,loin)));
        }
        diffuseColor.rgb = mix(vec3(dot(c,vec3(.3,.6,.1))), c, 1.12) * .82; rug = min(rug, mix(.96, .82, dg));
      }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rug;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lueur;');
  };
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true;
  return { mesh, uni };
}
