// Truck dust trails and landing puffs, driven by emitters the plant reports.
import * as THREE from 'three';
import { STUDIO } from './look.js';

const N = 700;

export class Dust {
  constructor(site) {
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(N * 3);
    this.alpha = new Float32Array(N);
    this.size = new Float32Array(N);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uScale: { value: 500 }, uColor: { value: new THREE.Color(STUDIO ? '#ffffff' : '#dcc39c') } },
      vertexShader: /* glsl */ `
        attribute float aAlpha; attribute float aSize; uniform float uScale; varying float vA;
        void main(){
          vA = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA;
        void main(){
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          float a = smoothstep(0.5, 0.1, d) * vA;
          if (a < 0.003) discard;
          gl_FragColor = vec4(uColor, a);
        }`,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    site.add(this.points);
  }

  update(emitters, viewportH, time) {
    this.mat.uniforms.uScale.value = viewportH * 0.9;
    let n = 0;
    const P = this.pos;
    for (const e of emitters) {
      if (n >= N - 12) break;
      if (e.ring) {
        const age = Math.max(0, e.age);
        const k = 1 - age / 1.4;
        if (k <= 0) continue;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + i * 0.3;
          const r = e.r * (0.7 + age * 0.9);
          P[n * 3] = e.x + Math.cos(a) * r;
          P[n * 3 + 1] = 2 + age * 3;
          P[n * 3 + 2] = e.z + Math.sin(a) * r;
          this.alpha[n] = 0.38 * k;
          this.size[n] = 16 + age * 16;
          n++;
        }
      } else {
        for (let i = 0; i < 7; i++) {
          const d = 3 + i * 7.5;
          const j = Math.sin(i * 12.9 + e.k * 3.7 + time * 2.0) * (1.5 + i * 0.8);
          P[n * 3] = e.x + e.dx * d - e.dz * j;
          P[n * 3 + 1] = 2.2 + i * 1.6;
          P[n * 3 + 2] = e.z + e.dz * d + e.dx * j;
          this.alpha[n] = e.s * 0.3 * (1 - i / 7.5);
          this.size[n] = 9 + i * 5.5;
          n++;
        }
      }
    }
    for (let i = n; i < N; i++) this.alpha[i] = 0;
    const g = this.points.geometry;
    g.setDrawRange(0, Math.max(n, 1));
    g.attributes.position.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
  }
}
