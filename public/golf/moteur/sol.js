// ⛳ Le sol : une seule surface, peinte par un shader d'après les zones du terrain.
import * as THREE from '../vendor/three.js';

export function creerSol(terrain, temps) {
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

  const uni = { zones: { value: carte }, cadre: { value: new THREE.Vector4(x0, z0, nx, nz) }, grille: { value: 0 }, trou: { value: new THREE.Vector3(terrain.trou.x, terrain.trou.y, terrain.trou.z) }, temps };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.25 }); mat.userData.matiere = { matiere: 'herbe', echelle: 0.6, relief: 0.75, usure: 0.55 };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ombrage; varying vec3 vMonde; varying float vOmb;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMonde = position; vOmb = ombrage;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMonde; varying float vOmb; uniform sampler2D zones; uniform vec4 cadre; uniform float grille; uniform vec3 trou; uniform float temps;
      float ha(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
      float br(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y); }
      float grain(vec2 p){ return br(p)*.5+br(p*2.3)*.3+br(p*5.1)*.2; }
      float rug = .95;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 p = vMonde.xz; float loin = length(vViewPosition);
        vec4 zo = (texture2D(zones, (p - cadre.xy + .5) / cadre.zw) - .5) * 21.25;      // distance (m) à l'intérieur de chaque zone
        float fin = 1. - smoothstep(18., 70., loin), bord = (br(p*1.7)-.5)*.5;
        float av = clamp(loin*.0025, .05, .6);
        float g0 = grain(p*.12), g1 = grain(p*1.3), g2 = br(p*34.)*fin;
        vec3 rough = mix(vec3(.105,.255,.045), vec3(.20,.37,.075), g0*.75+g1*.35) * (.86+.28*g2);
        rough = mix(rough, vec3(.31,.36,.10), smoothstep(.62,.85,grain(p*.045+7.))*.35);
        float bande = smoothstep(-.12,.12,sin(p.x*.785+p.y*.16)) , bande2 = smoothstep(-.12,.12,sin(p.y*.62-p.x*.1));
        vec3 fair = mix(vec3(.17,.42,.075), vec3(.235,.51,.10), bande*.6+bande2*.4) * (.92+.12*g1+.09*g2);
        vec3 gre = mix(vec3(.17,.50,.10), vec3(.215,.58,.125), step(0.,sin((p.x+p.y)*1.5))*.55) * (.96+.06*g1+.05*g2);
        float ride = sin(p.x*9.+p.y*5.+br(p*1.2)*7.)*.5+.5;
        vec3 sab = mix(vec3(.76,.54,.22), vec3(.92,.71,.35), g1*.7+ride*.28*fin) * (.94+.12*g2);
        vec3 c = rough;
        c = mix(c, vec3(.15,.35,.06)*(.9+.2*g2), smoothstep(-2.2-av,-2.0+av, zo.r+bord)*.75);         // première coupe
        c = mix(c, fair, smoothstep(-av,av, zo.r+bord*.4));
        c = mix(c, fair*1.04, smoothstep(-2.5-av,-2.5+av, zo.g));
        float dg = smoothstep(-av*.6,av*.6, zo.g); c = mix(c, gre, dg);
        float ds = smoothstep(-av*.5,av*.5, zo.b+bord*.35);
        c = mix(c, vec3(.13,.27,.05), smoothstep(-.35-av*.4,-.1,zo.b+bord*.35)*(1.-ds)*.8); c = mix(c, sab, ds);
        float ri = smoothstep(-1.9,-.3, zo.a); c = mix(c, vec3(.36,.31,.19)*(.8+.4*g1), ri);
        c *= mix(.72, 1., vOmb*vOmb)*mix(.8,1.,vOmb);
        // grille de lecture du green : bleu = plus bas que le trou, orange = plus haut
        if (grille > .01 && dg > .01) {
          vec2 q = abs(fract(p)-.5), w = fwidth(p)*.8; float li = max(smoothstep(.5-w.x-.012,.5-.006,q.x), smoothstep(.5-w.y-.012,.5-.006,q.y));
          float dh = clamp((vMonde.y-trou.y)*3.2,-1.,1.); vec3 cg = mix(vec3(1.), dh>0.?vec3(1.,.55,.15):vec3(.25,.6,1.), abs(dh));
          c = mix(c, cg, li*dg*grille*.34*(1.-smoothstep(25.,45.,loin)));
        }
        diffuseColor.rgb = mix(vec3(dot(c,vec3(.3,.6,.1))), c, 1.12) * .82; rug = mix(.96, .82, dg);
      }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rug;');
  };
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true;
  return { mesh, uni };
}
