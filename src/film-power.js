import * as THREE from 'three';
import { prog } from './sequence.js';

// Pedagogical single-line overlay, drawn along the site surface. The layout
// does not specify voltage, switch states, protection or actual cable routing.
export function filmPowerRoutes(plan) {
  const L = plan.layout;
  const bus = L.island.switchgear[0];
  const xf = L.island.transformers[0];
  const collector = L.collectorZ;
  const xIn = xf.x;
  const sub = L.custSub;
  const delivery = sub
    ? [[bus.x + 6, bus.z], [sub.x - 36, bus.z], [sub.x - 36, sub.z], [sub.x - 28, sub.z]]
    : [[bus.x + 6, bus.z], [L.load.connect.x, bus.z], [L.load.connect.x, L.load.connect.z]];
  const customer = sub
    ? [[sub.x + 28, sub.z], [L.load.connect.x, sub.z], [L.load.connect.x, L.load.connect.z], [L.load.x0 + 17, L.load.connect.z]]
    : [];
  const taps = L.slots.map((s) => {
    const x = s.frontX + 4 * s.side;
    const z = s.z + s.side * L.trailers[0].z;
    return [[s.frontX, z], [x, z], [x, collector]];
  });
  const xStart = Math.min(...taps.map((line) => line[2][0]));
  const feeder = [[xStart, collector], [xIn, collector], [xIn, xf.z + 9]];
  const transform = [[xf.x + 8, xf.z], [bus.x - 12, xf.z], [bus.x - 12, bus.z], [bus.x - 6, bus.z]];
  const battery = L.bop.bess.length
    ? [[bus.x, bus.z - 17], [bus.x, bus.z - 30], [L.bop.bess[0].x - 8, bus.z - 30],
      [L.bop.bess[0].x - 8, L.bop.bess[0].z], [L.bop.bess[0].x - 4.7, L.bop.bess[0].z]]
    : [];
  return { taps, feeder, transform, delivery, customer, battery };
}

export function buildFilmPower(site, routes) {
  const parts = [];
  const ground = new THREE.Color('#758599');
  const live = new THREE.Color('#0870b2');
  const storage = new THREE.Color('#11878b');
  const group = new THREE.Group();
  const solid = new THREE.BoxGeometry(1, 0.035, 1);
  site.add(group);
  for (const [i, lines] of [[0, [...routes.taps, routes.feeder]], [1, [routes.transform]], [2, [routes.delivery]], [3, [routes.customer]], [4, [routes.battery]]]) {
    const material = new THREE.MeshBasicMaterial({ color: ground, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const layer = new THREE.Group();
    for (const line of lines) for (let s = 1; s < line.length; s++) {
      const [ax, az] = line[s - 1];
      const [bx, bz] = line[s];
      const length = Math.hypot(bx - ax, bz - az);
      if (!length) continue;
      const draw = new THREE.Mesh(solid, material);
      draw.scale.set(length + 0.15, 1, i === 4 ? 0.95 : 1.35);
      draw.rotation.y = Math.atan2(az - bz, bx - ax);
      draw.position.set((ax + bx) / 2, 0.075 + i * 0.016, (az + bz) / 2);
      layer.add(draw);
    }
    group.add(layer);
    parts.push({ layer, material });
  }
  return {
    update(t, cue) {
      const built = t >= cue.connect + 2.2;
      const stage = prog(t, cue.energize, cue.powered);
      for (let i = 0; i < parts.length; i++) {
        const { layer, material } = parts[i];
        layer.visible = built && (t < cue.disconnect || i === 3);
        const glow = i === 4 ? prog(t, cue.battery, cue.battery + 0.45) : prog(stage, i * 0.25, (i + 1) * 0.25);
        const gain = i !== 3 ? glow * (1 - prog(t, cue.unload, cue.shutdown)) : glow;
        material.color.copy(ground).lerp(i === 4 ? storage : live, gain);
      }
    },
  };
}
