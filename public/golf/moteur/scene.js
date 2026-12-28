// ⛳ Moteur : rendu, ciel, lumière, ombres, effets d'image et qualité automatique.
import * as THREE from '../vendor/three.js';
import { creerRendu } from '../../moteur/rendu.js';
import { habillerScene, oublierDetails, auto } from '../../moteur/matieres.js';

const NIVEAUX = [{ herbe: 0, ombre: 1024 }, { herbe: 4000 }, { herbe: 8000, ombre: 2048 }, { herbe: 14000 }];
const STYLE = { ton: 'ACESFilmic', contraste: 1.05, saturation: 1.1, vignette: 0.24, halo: 0.35, seuil: 1.5, rayonAo: 0.7, rayons: 0.42, teinteH: [0.012, 0.006, -0.006], teinteO: [-0.004, 0.002, 0.012] };
export function creerScene(canvas) {
  let soleil;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 2500);
  const soleilDir = new THREE.Vector3(0.55, 0.62, 0.42).normalize();

  const R = creerRendu(canvas, { nom: 'golf', style: STYLE, niveaux: NIVEAUX, surNiveau(Q) { if (soleil) if (soleil.shadow.mapSize.x !== Q.ombre && Q.ombre) { soleil.shadow.mapSize.set(Q.ombre, Q.ombre); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } }, surTaille(l, h) { camera.aspect = l / h; camera.updateProjectionMatrix(); } }), { renderer, Q } = R; renderer.toneMappingExposure = 0.62;

  // ciel atmosphérique avec nuages ; il sert aussi d'éclairage ambiant (comme une image HDRI)
  const ciel = new THREE.Sky(); ciel.scale.setScalar(2000);
  const u = ciel.material.uniforms;
  u.rayleigh.value = 1.15; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8; u.sunPosition.value.copy(soleilDir);
  if (u.cloudCoverage) { u.cloudCoverage.value = 0.46; u.cloudDensity.value = 0.55; u.cloudElevation.value = 0.55; u.cloudSpeed.value = 0.00004; }
  const pmrem = new THREE.PMREMGenerator(renderer), sceneCiel = new THREE.Scene();
  if (u.showSunDisc) u.showSunDisc.value = 0;
  sceneCiel.add(ciel);
  const env = pmrem.fromScene(sceneCiel, 0, 1, 3000);
  scene.environment = env.texture; scene.environmentIntensity = 0.3;
  if (u.showSunDisc) u.showSunDisc.value = 1;
  scene.add(ciel);
  scene.fog = new THREE.Fog(0xa9cbe6, 180, 1300);

  soleil = new THREE.DirectionalLight(0xffedcc, 2.7);
  soleil.castShadow = true;
  const oc = soleil.shadow.camera; oc.near = 1; oc.far = 260;
  soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.05;
  scene.add(soleil, soleil.target, new THREE.HemisphereLight(0xcfe8ff, 0x6f9a4a, 0.45));

  // ciel des autres mondes : dégradé, nuages, étoiles, et ce qui n'existe nulle part ailleurs (Terre vue de la Lune, soleil rayé)
  const dU = Object.fromEntries(['haut', 'milieu', 'bas', 'halo'].map((k) => [k, { value: new THREE.Color() }])); Object.assign(dU, { nuage: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, etoiles: { value: 0 }, terre: { value: 0 }, retro: { value: 0 }, nuages: { value: 0 }, temps: { value: 0 } });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1900, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: dU, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 haut, milieu, bas, halo, dir, nuage; uniform float etoiles, terre, retro, nuages, temps;
      float h(vec3 p){ p = fract(p*.1031); p += dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float br(vec3 p){ return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08; }
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.); vec3 c = mix(bas, milieu, smoothstep(0., .24, y)); c = mix(c, haut, smoothstep(.16, .8, y));
        float s = max(dot(v, dir), 0.); c += halo*(pow(s, 7.)*.22 + pow(s, 60.)*.5) * (1.-terre);
        if (retro < .5) c += halo*smoothstep(.99965, .9998, s)*24.;
        if (nuages > 0.) { vec2 q = v.xz/(y+.18); float k = smoothstep(.5, .74, br(vec3(q*1.5+temps*.006, 3.)))*smoothstep(.02, .2, y); c = mix(c, mix(milieu*.75+halo*.3, nuage*1.02, .62+.38*br(vec3(q*4., 9.))), k*nuages); }
        if (etoiles > 0.) { vec3 g = v*170., i = floor(g); float e = h(i); if (e > .985) c += vec3(1., .96, .9)*etoiles*smoothstep(.34, 0., length(fract(g)-.5))*(.5+1.6*h(i+7.))*smoothstep(-.02, .25, v.y); }
        if (retro > .5) { vec3 a = normalize(vec3(0., .17, -1.)); vec2 q = vec2(v.x, v.y-a.y)/.17; float r = length(q); if (v.z < 0.) { float bande = step(.0, sin(q.y*22.+1.) + .55 + q.y*1.4); vec3 so = mix(vec3(1.5,.06,.42), vec3(1.9,.95,.12), smoothstep(-.9,.9,q.y)); c = mix(c, so, smoothstep(1., .985, r)*max(bande, step(.15, q.y))); c += vec3(1.,.2,.6)*.3*exp(-max(r-1.,0.)*3.)*step(1., r); } }
        if (terre > .5) { vec3 o = normalize(vec3(.2, .3, -1.)), X = normalize(cross(vec3(0,1,0), o)), Y = cross(o, X); vec2 q = vec2(dot(v, X), dot(v, Y))/.095; float r = length(q); if (dot(v,o) > 0. && r < 1.12) { vec3 nn = vec3(q, sqrt(max(0., 1.-r*r))); float cont = smoothstep(.5, .56, br(nn*2.3+4.)), nu = smoothstep(.5, .72, br(nn*3.6+vec3(temps*.01,0.,11.))); vec3 t = mix(vec3(.03,.16,.55), mix(vec3(.1,.34,.08), vec3(.5,.38,.18), br(nn*5.)), cont); t = mix(t, vec3(.95), nu*.85) * (.05+1.25*max(0., dot(nn, normalize(vec3(.6,.45,.65))))); c = mix(c + vec3(.12,.35,1.)*.8*smoothstep(1.12, .98, r), t, smoothstep(1., .985, r)); } }
        gl_FragColor = vec4(c*1.35, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); dome.visible = false; dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  const hemi = scene.children.find((o) => o.isHemisphereLight), base = { dir: soleilDir.clone(), brume: scene.fog, env: null }; let monde = null, ambiance = null;
  // change tout ce qui n'est pas le terrain : ciel, soleil, reflets, brume
  function installer(W) {
    if (W === monde) return; monde = W; const C = W.ciel; ciel.visible = !C; dome.visible = !!C; ambiance?.dispose(); ambiance = null;
    if (!C) { soleilDir.copy(base.dir); soleil.color.set(0xffedcc); soleil.intensity = 2.7; hemi.color.set(0xcfe8ff); hemi.groundColor.set(0x6f9a4a); hemi.intensity = 0.45; scene.fog = base.brume; scene.environment = env.texture; scene.environmentIntensity = 0.3; return; }
    for (const k of ['haut', 'milieu', 'bas', 'halo']) dU[k].value.set(C[k]); dU.nuage.value.set(C.nuage || '#ffffff'); dU.etoiles.value = C.etoiles || 0; dU.terre.value = C.terre ? 1 : 0; dU.retro.value = C.retro ? 1 : 0; dU.nuages.value = C.etoiles ? 0 : C.nuages ?? 0.8;
    const S = W.soleil; soleilDir.set(...S.dir).normalize(); dU.dir.value.copy(soleilDir); soleil.color.set(S.couleur); soleil.intensity = S.force; hemi.color.set(W.hemi[0]); hemi.groundColor.set(W.hemi[1]); hemi.intensity = W.hemi[2]; scene.fog = new THREE.Fog(...W.brume);
    const s = new THREE.Scene(), copie = new THREE.Mesh(dome.geometry, dome.material); s.add(copie); ambiance = pmrem.fromScene(s, 0.02, 1, 3000); scene.environment = ambiance.texture; scene.environmentIntensity = 0.4;
  }

  let image = 0, chaud = false; const habiller = () => habillerScene(scene, auto, Q.detail);
  return {
    THREE, renderer, scene, camera, soleilDir, Q, monde: installer,
    moteur: R, get niveau() { return R.niveau; }, regler: R.regler, surveiller: R.surveiller, demarrer: R.demarrer,
    // la zone d'ombre suit l'action : elle reste nette sans couvrir tout le parcours
    ombre(centre, rayon) {
      const t = (rayon * 2) / Q.ombre, x = Math.round(centre.x / t) * t, z = Math.round(centre.z / t) * t;
      soleil.target.position.set(x, centre.y, z);
      soleil.position.copy(soleil.target.position).addScaledVector(soleilDir, 130);
      if (oc.right !== rayon) { oc.left = oc.bottom = -rayon; oc.right = oc.top = rayon; oc.updateProjectionMatrix(); }
    },
    dessiner(t) { if (u.time) u.time.value = t; ciel.position.copy(camera.position); dome.position.copy(camera.position); dU.temps.value = t; if (image++ % 45 === 0) habiller(); if (!chaud) { chaud = true; R.taille(); R.prechauffer(scene, camera); } R.rendre(scene, camera, 0.016, { soleil: soleilDir }); },
    detruire() { env.dispose(); ambiance?.dispose(); dome.geometry.dispose(); dome.material.dispose(); pmrem.dispose(); oublierDetails(); R.detruire(); },
  };
}
