import * as T from "three";
let seed = 17327;
export function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const table = Float32Array.from({ length: 65536 }, rand);
export function noise(x, y, mask = 255) {
  const i = Math.floor(x),
    j = Math.floor(y),
    a = i & mask,
    b = (i + 1) & mask,
    c = (j & mask) * 256,
    d = ((j + 1) & mask) * 256;
  let u = x - i,
    v = y - j;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  return (
    (table[c + a] * (1 - u) + table[c + b] * u) * (1 - v) +
    (table[d + a] * (1 - u) + table[d + b] * u) * v
  );
}
// Textura periódica de basalto. Las celdas de fractura se deforman antes de derivar las normales.
export function maps() {
  const S = 512,
    P = S * S,
    H = new Float32Array(P),
    color = new Uint8Array(P * 4),
    normal = color.slice(),
    orm = color.slice(),
    field = color.slice();
  const clip = (x) => Math.min(1, Math.max(0, x));
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const k = j * S + i,
        x = i / S,
        y = j / S;
      function N(m, a = 0) {
        return noise(x * m + a, y * m + a, m - 1);
      }
      const f =
        N(4) * 0.35 +
        N(8) * 0.21 +
        N(16) * 0.16 +
        N(32) * 0.12 +
        N(64) * 0.08 +
        N(128) * 0.05 +
        N(256) * 0.03;
      const u = x * 8 + f * 2 + N(64) * 0.09,
        v = y * 8 + N(16, 7) * 0.34 + N(32) * 0.1 + N(128) * 0.06;
      let A = 10,
        B = 10,
        id;
      for (let a = Math.floor(u) - 1; a <= Math.floor(u) + 1; a++)
        for (let b = Math.floor(v) - 1; b <= Math.floor(v) + 1; b++) {
          let h = noise(a, b, 7),
            dx = a + h - u,
            dy = b + noise(a + 3, b, 7) - v,
            z = dx * dx + dy * dy;
          if (z < A) {
            B = A;
            A = z;
            id = h;
          } else B = Math.min(B, z);
        }
      let edge = clip((Math.sqrt(B) - Math.sqrt(A)) * 11),
        pit = 1 - edge,
        grain = rand();
      H[k] =
        f * 0.75 +
        id * 0.027 -
        0.05 * pit +
        0.011 * grain +
        0.022 * N(128) +
        0.014 * N(256);
      let p = k * 4,
        l = (0.4 + f * 0.85 + grain * 0.14 + id * 0.21) * (1 - 0.59 * pit);
      color.set([95 * l, 77 * l, 81 * l, 255], p);
      orm.set([244 - 115 * pit, 76 + f * 72 + pit * 30, 42, 255], p);
      field.set([f * 255, N(8) * 255, N(64) * 255, 255], p);
    }
  for (let k = 0; k < P; k++) {
    let a =
        (H[(k & ~511) + ((k - 1) & 511)] - H[(k & ~511) + ((k + 1) & 511)]) *
        14,
      b = (H[(k - S + P) % P] - H[(k + S) % P]) * 14;
    let l = 127 / Math.hypot(a, b, 1);
    normal.set([128 + l * a, 128 + l * b, 128 + l, 255], k * 4);
  }
  function tex(data) {
    const t = new T.DataTexture(data, S, S);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipMapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 2;
    t.needsUpdate = true;
    return t;
  }
  let map = tex(color);
  map.colorSpace = T.SRGBColorSpace;
  let packed = tex(orm);
  return {
    field: tex(field),
    props: {
      map,
      normalMap: tex(normal),
      aoMap: packed,
      roughnessMap: packed,
      metalnessMap: packed,
      metalness: 0.8,
      roughness: 1,
    },
  };
}
