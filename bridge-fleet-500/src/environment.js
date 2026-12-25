// A neutral photo studio built in code (large softboxes, grey walls, pale
// floor), pre-filtered into the environment map, and the key light with a
// shadow map fitted to what is in view. All distances are feet.
import {BackSide, BoxGeometry, Color, DirectionalLight, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene} from '../vendor/three.bundle.js';

export function createEnvironment(renderer) {
  const scene = new Scene();
  const room = new Mesh(new BoxGeometry(60, 40, 60), new MeshBasicMaterial({color: new Color(.62, .625, .63), side: BackSide}));
  room.position.y = 16;
  scene.add(room);
  const panel = (color, strength, w, h, x, y, z) => {
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({color: new Color(color).multiplyScalar(strength), side: 2}));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 6, 0);
    scene.add(mesh);
  };
  panel(0xffffff, 2.6, 22, 16, -18, 24, 16); // key softbox
  panel(0xf2f5f7, 1.5, 26, 12, 24, 14, 6); // fill
  panel(0xffffff, 1.8, 34, 6, 0, 30, -18); // rim strip
  panel(0xffffff, 1.15, 40, 40, 0, 35.5, 0); // ceiling diffuser
  panel(0xe4e2dd, .85, 58, 58, 0, -3.6, 0); // floor bounce
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, .035);
  scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  generator.dispose();
  return target;
}

const LENGTH = 1600;
const OFFSET = [-76, 128, 106].map(v => v * LENGTH / Math.hypot(76, 128, 106)); // the light's direction from whatever it lights

export function createKeyLight(size) {
  const light = new DirectionalLight(0xfffaf2, 3);
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  light.shadow.camera.near = 600;
  light.shadow.camera.far = 2800;
  light.shadow.radius = size > 2048 ? 2 : 1.5;
  light.shadow.bias = -.0001;
  fitShadow(light, 0, 0, 450);
  return light;
}

/* Spends the shadow map on what is in view: a square of half-width `reach` about
   (x, z), snapped to steps so shadow edges do not crawl while the camera moves.
   Both biases follow the texel size. Returns true when the map needs drawing again. */
export function fitShadow(light, x, z, reach) {
  const step = 40;
  const half = Math.ceil(Math.min(900, Math.max(160, reach)) / step) * step;
  const cx = Math.round(x / step) * step, cz = Math.round(z / step) * step;
  const key = `${cx}|${cz}|${half}`;
  if (light.userData.fit === key) return false;
  light.userData.fit = key;
  light.target.position.set(cx, 0, cz);
  light.position.set(cx + OFFSET[0], OFFSET[1], cz + OFFSET[2]);
  light.target.updateMatrixWorld();
  const camera = light.shadow.camera;
  camera.left = camera.bottom = -half;
  camera.right = camera.top = half;
  camera.updateProjectionMatrix();
  light.shadow.normalBias = 1.8 * (2 * half / light.shadow.mapSize.x);
  return true;
}
