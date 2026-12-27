// Runtime-owned PBR palette (GLB material names are the contract, see
// ../assets/CONTRACT.md) and, on the high tier, the world-space tone and
// roughness variation that keeps large flat faces from looking like plastic.
// Bare steel is smooth instead, and reflects its own, higher-contrast surroundings.
import {Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping} from '../vendor/three.bundle.js';

export const FT = 3.28084; /* model metres to page feet */

/* name: [colour, roughness, metalness] */
const PALETTE = {
  navy: ['#001232', .42, .15],
  blue: ['#1a6fcf', .44, .1],
  blue_deep: ['#123f93', .44, .12],
  red: ['#d8232f', .44, .08],
  wrap: ['#eef1f4', .42, 0], /* satin vinyl; white under the printed image, see get() */
  white: ['#eef1f4', .5, 0],
  white_dark: ['#d3d7de', .54, 0],
  graphite: ['#565c63', .52, .3],
  steel_brushed: ['#bdc5ce', .3, .85], /* galvanised sheet, cool */
  aluminium: ['#cad0d6', .34, .8],
  rubber: ['#303237', .82, 0],
  concrete: ['#d6d8d8', .88, 0],
  aggregate: ['#c9cbcb', .95, 0],
  glass: ['#4a5f74', .14, .3],
  louver: ['#878d95', .5, .45],
  insulator: ['#dedbd3', .28, 0],
  copper: ['#b27a55', .4, .8],
  gold: ['#fdb918', .46, .25],
  rack: ['#3a4048', .5, .35],
  marking: ['#f6f7f8', .7, 0]
};

function noiseTexture() {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  let seed = 9;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lattice = cells => {
    const v = Array.from({length: cells * cells}, random);
    return (x, y) => {
      const gx = x / size * cells, gy = y / size * cells;
      const x0 = Math.floor(gx) % cells, y0 = Math.floor(gy) % cells, x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
      const fx = gx - Math.floor(gx), fy = gy - Math.floor(gy);
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const top = v[y0 * cells + x0] * (1 - sx) + v[y0 * cells + x1] * sx;
      const bottom = v[y1 * cells + x0] * (1 - sx) + v[y1 * cells + x1] * sx;
      return top * (1 - sy) + bottom * sy;
    };
  };
  const coarse = lattice(8), fine = lattice(48);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.round(255 * (coarse(x, y) * .65 + fine(x, y) * .35));
      data[i + 3] = 255;
    }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const BARE_METAL = new Set(['steel_brushed', 'aluminium']);
const uNoise = {value: null};

function addDetail(material) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uNoise = uNoise;
    shader.vertexShader = 'varying vec3 vWorld;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vec4 glWorld = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    glWorld = instanceMatrix * glWorld;
  #endif
  vWorld = (modelMatrix * glWorld).xyz / ${FT}; // metres, as the noise scales expect`);
    shader.fragmentShader = `varying vec3 vWorld;
uniform sampler2D uNoise;
float glNoise(vec3 p) {
  vec3 n = abs(normalize(cross(dFdx(p), dFdy(p))));
  n /= n.x + n.y + n.z;
  return texture2D(uNoise, p.yz).r * n.x + texture2D(uNoise, p.xz).r * n.y + texture2D(uNoise, p.xy).r * n.z;
}
` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float glTone = glNoise(vWorld * 0.11);
  diffuseColor.rgb *= 0.97 + glTone * 0.06;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor + (glNoise(vWorld * 0.37) - 0.5) * 0.22, 0.05, 1.0);`);
  };
  material.customProgramCacheKey = () => 'fleet-detail';
}

export function createMaterials() {
  const cache = new Map();
  let metalEnvironment = null;
  const reflect = material => {
    if (!BARE_METAL.has(material.name)) return;
    material.envMap = metalEnvironment;
    material.needsUpdate = true;
  };
  return {
    /* at start, and again after a lost context */
    setMetalEnvironment(texture) {
      metalEnvironment = texture;
      cache.forEach(reflect);
    },
    dispose() {
      cache.forEach(material => material.dispose());
      cache.clear();
    },
    get(name, ao, detail, wrap) {
      const map = name === 'wrap' ? wrap || null : null;
      const key = `${name}|${ao?.uuid}|${map?.uuid}|${detail}`;
      let material = cache.get(key);
      if (material) return material;
      const [color, roughness, metalness] = PALETTE[name] || PALETTE.white;
      material = new MeshStandardMaterial({name, color: new Color(map ? '#ffffff' : color), map, roughness, metalness, aoMap: ao, aoMapIntensity: .9});
      reflect(material);
      if (detail && !BARE_METAL.has(name)) {
        uNoise.value ||= noiseTexture();
        addDetail(material);
      }
      cache.set(key, material);
      return material;
    }
  };
}
