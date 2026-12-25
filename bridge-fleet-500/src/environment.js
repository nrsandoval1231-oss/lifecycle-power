// A neutral photo studio built in code (large softboxes, grey walls, pale
// floor), pre-filtered into the environment map, and the key light with a
// shadow map fitted to what is in view. All distances are feet.
import {BackSide, BoxGeometry, Color, DirectionalLight, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene, ShaderMaterial} from '../vendor/three.bundle.js';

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

/* What the bare steel reflects, and only that: an open sky with far more contrast
   than the studio, so that sheet metal changes from light to dark with the way it
   faces. Cool sky overhead, a bright band above the horizon, darker ground, and a
   brighter side towards the key light. */
export function createMetalEnvironment(renderer) {
  const scene = new Scene();
  scene.add(new Mesh(new BoxGeometry(60, 60, 60), new ShaderMaterial({
    side: BackSide,
    vertexShader: `varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec3 sky = mix(vec3(1.34, 1.42, 1.50), vec3(0.42, 0.50, 0.64), smoothstep(0.05, 0.75, d.y));
  vec3 ground = mix(vec3(0.34, 0.36, 0.40), vec3(0.10, 0.11, 0.13), smoothstep(0.0, 0.6, -d.y));
  vec3 colour = mix(ground, sky, smoothstep(-0.12, 0.08, d.y));
  float side = dot(normalize(d.xz + vec2(1e-5)), vec2(-0.58, 0.81));
  colour *= 1.0 + 0.65 * side * (1.0 - abs(d.y));
  colour += vec3(1.6, 1.7, 1.8) * pow(max(dot(d, normalize(vec3(0.75, 0.3, -0.6))), 0.0), 12.0);
  gl_FragColor = vec4(colour, 1.0);
}`
  })));
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, .02);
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
