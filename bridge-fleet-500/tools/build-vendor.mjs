// Bundles the parts of three.js the page uses into ../vendor/, so the page runs
// from a plain static host with no build step and no code CDN.
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const names = [
  'BackSide', 'BoxGeometry', 'BufferGeometry', 'Box3', 'Color', 'DataTexture', 'DirectionalLight', 'DynamicDrawUsage',
  'Float32BufferAttribute', 'GridHelper', 'InstancedMesh', 'Fog', 'Line', 'LineBasicMaterial', 'LinearFilter', 'LinearMipmapLinearFilter',
  'Matrix4', 'Mesh', 'MeshBasicMaterial', 'MeshStandardMaterial', 'NeutralToneMapping', 'PCFShadowMap', 'PerspectiveCamera',
  'PlaneGeometry', 'PMREMGenerator', 'Raycaster', 'RepeatWrapping', 'Scene', 'ShaderMaterial', 'ShadowMaterial', 'Texture', 'Vector2',
  'Vector3', 'WebGLRenderer'
];
await build({
  stdin: {
    contents: `export {${names.join(', ')}} from 'three';
export {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
export {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';`,
    resolveDir: here('.'), loader: 'js'
  },
  outfile: here('../vendor/three.bundle.js'),
  bundle: true, format: 'esm', minify: true, target: ['es2020', 'safari15'], legalComments: 'inline',
  banner: {js: '/*! three.js 0.188.0 and meshoptimizer decoder, MIT. See third-party-notices.txt */'}
});

const three = (await readFile(here('node_modules/three/LICENSE'), 'utf8')).trim();
const meshopt = `MIT License

Copyright (c) 2016-2026 Arseny Kapoulkine

(the meshopt decoder shipped in three.js; the permission notice above applies unchanged)`;
await writeFile(here('../vendor/third-party-notices.txt'), `three.js\n\n${three}\n\n\nmeshoptimizer\n\n${meshopt}\n`.replace(/\r\n/g, '\n'));
