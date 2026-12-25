// Prépare les bibliothèques 3D du golf (Three.js, Rapier) pour le navigateur : npm run golf:vendor
// À relancer seulement après une mise à jour de ces bibliothèques. Le site, lui, n'a pas d'étape de compilation.
import { build } from 'esbuild';
const three = `
export * from 'three';
export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
export { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
export { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
export { Sky } from 'three/examples/jsm/objects/Sky.js';
export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
`;
const base = { bundle: true, minify: true, format: 'esm', target: 'es2020', legalComments: 'none', logLevel: 'warning' };
await Promise.all([
  build({ ...base, stdin: { contents: three, resolveDir: process.cwd() }, outfile: 'public/golf/vendor/three.js' }),
  build({ ...base, stdin: { contents: `export { default } from '@dimforge/rapier3d-compat';`, resolveDir: process.cwd() }, outfile: 'public/golf/vendor/rapier.js' }),
]);
