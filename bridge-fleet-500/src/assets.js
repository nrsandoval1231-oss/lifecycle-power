// Loads the geometry-only, meshopt-compressed GLBs and their same-origin WebP
// maps (see ../assets/CONTRACT.md). Decoding runs in workers and images decode
// to bitmaps, so loading does not hold the main thread.
import {Box3, GLTFLoader, Matrix4, MeshoptDecoder, Texture, Vector3} from '../vendor/three.bundle.js';
import {FT} from './materials.js';

export const PACKAGES = ['m35', 'smt130', 'smt60', 'switchyard', 'pad_tile'];
const BASE = new URL('../models/', import.meta.url).href;

async function get(file) {
  const response = await fetch(BASE + file);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response;
}
async function image(file) {
  const blob = await (await get(file)).blob();
  const texture = new Texture(await createImageBitmap(blob, {premultiplyAlpha: 'none', colorSpaceConversion: 'none'}));
  texture.flipY = false;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createSource() {
  MeshoptDecoder.useWorkers?.(2);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let manifest = null;
  const contacts = new Map();

  async function load(name, low) {
    const main = manifest.assets[name];
    const entry = (low && manifest.assets[name + '_lo']) || main;
    const [gltf, ao] = await Promise.all([
      get(entry.file).then(r => r.arrayBuffer()).then(data => loader.parseAsync(data, BASE)),
      entry.ao ? image(entry.ao.file) : null
    ]);
    gltf.scene.updateMatrixWorld(true);
    const toFeet = new Matrix4().makeScale(FT, FT, FT);
    const parts = [], box = new Box3();
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      const matrix = toFeet.clone().multiply(o.matrixWorld);
      o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox.clone().applyMatrix4(matrix));
      parts.push({geometry: o.geometry, matrix, material: o.material.name});
      o.material.dispose();
    });
    /* contact shadows exist only on the full entry and serve both tiers */
    if (main.contact && !contacts.has(name)) contacts.set(name, image(main.contact.file).then(texture => ({...main.contact, texture})));
    const beacon = Object.values(entry.nodes || {}).concat(Object.values(main.nodes || {})).find(n => n.beacon)?.beacon;
    return {
      parts, ao, box, contact: await contacts.get(name),
      beacon: beacon ? new Vector3().fromArray(beacon).multiplyScalar(FT) : new Vector3(0, box.max.y + 3, 0)
    };
  }
  return {
    async loadAll(low) {
      manifest ||= await (await get('manifest.json')).json();
      const list = await Promise.all(PACKAGES.map(name => load(name, low)));
      return Object.fromEntries(PACKAGES.map((name, i) => [name, list[i]]));
    }
  };
}
