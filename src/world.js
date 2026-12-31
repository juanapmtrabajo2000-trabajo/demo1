import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { maps, rand, noise } from "./stone.js";
import { magma } from "./magma.js";
import { compositor } from "./post.js";
const { cos, sin, PI } = Math;
export function world(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 16 / 9, 0.1, 100),
    clock = { value: 0 };
  const post = compositor(renderer, scene, camera, clock);
  let width = Math.min(
    1920,
    Math.max(480, Math.round(canvas.clientWidth * devicePixelRatio)),
  );
  const resize = (w) => post.resize(w, Math.round((w * 9) / 16));
  resize(width);
  scene.background = new T.Color(0x631c0b);
  scene.fog = new T.FogExp2(0x732408, 0.013);
  function add(geo, mat, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geo, mat);
    o.position.set(x, y, z);
    scene.add(o);
    return o;
  }
  function light(hex, w, x, y, z, d = 15) {
    const o = new T.PointLight(hex, w, d, 2);
    o.position.set(x, y, z);
    scene.add(o);
    return o;
  }
  const { field, props } = maps(),
    stone = new T.MeshStandardMaterial({
      ...props,
      normalScale: new T.Vector2(0.49, 0.49),
    });
  const coarse = stone.clone();
  coarse.color.set(0xa197aa);
  coarse.flatShading = true;
  // Plataforma y corteza lateral
  const floor = new T.PlaneGeometry(24, 24, 100, 100);
  floor.rotateX(-PI / 2);
  let p = floor.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      z = p.getZ(i),
      r = Math.hypot(x, z);
    let edge =
      r + noise(x * 0.83, z * 0.83) * 0.57 + noise(x * 2, z * 2) * 0.14;
    let y =
      (noise(x * 0.44, z * 0.44) - 0.5) * 0.11 +
      noise(x * 2, z * 2) * 0.052 +
      rand() * 0.015;
    if (edge > 10) y -= (edge - 10) * 2.65;
    p.setY(i, y);
    floor.attributes.uv.setXY(i, x / 7, -z / 7);
  }
  floor.computeVertexNormals();
  add(floor, stone).receiveShadow = true;
  const rocks = [],
    gems = [];
  // Vetas emisivas discontinuas en la corteza de la arena.
  let cuts = [];
  for (let [x, z] of [
    [-5.8, 2.1],
    [6, 3.8],
    [-4, -3.3],
    [7, -2.5],
    [-3, 7.3],
  ]) {
    let a = rand() * 6;
    for (let i = 0; i < 18; i++) {
      a += rand() * 1.72 - 0.86;
      let d = 0.05 + rand() * 0.28,
        xx = x + Math.sin(a) * d,
        zz = z + Math.cos(a) * d;
      let geo = new T.PlaneGeometry(0.008 + rand() * 0.037, d + 0.019);
      geo.rotateX(-PI / 2);
      geo.rotateY(a);
      geo.translate((x + xx) / 2, 0.083, (z + zz) / 2);
      cuts.push(geo);
      x = xx;
      z = zz;
    }
  }
  add(
    mergeGeometries(cuts),
    new T.MeshBasicMaterial({ color: new T.Color(1.33, 0.027, 0.41) }),
  );
  function rock(x, z, y, w, h, depth = 1, detail = 2) {
    let geo = new T.IcosahedronGeometry(1, detail),
      v = geo.attributes.position;
    let s = rand() * 50;
    for (let i = 0; i < v.count; i++) {
      let a = v.getX(i),
        b = v.getY(i),
        c = v.getZ(i),
        k = noise(a * 3 + b * 2 + s, c * 4 + s) * 0.41 + 0.8;
      v.setXYZ(i, a * k + b * 0.32, b * (0.65 + k * 0.33), c * k);
      geo.attributes.uv.setXY(i, ((a + c * 0.7) * w) / 6, (b * h) / 5);
    }
    geo.scale(w, h, w * depth);
    geo.rotateY(rand() * 6.28);
    geo.translate(x, y, z);
    geo.computeVertexNormals();
    for (let i = 0; i < v.count; i++) {
      let N = geo.attributes.normal;
      let a = Math.abs(N.getX(i)),
        b = Math.abs(N.getY(i)),
        c = Math.abs(N.getZ(i));
      geo.attributes.uv.setXY(
        i,
        (a > c ? v.getZ(i) : v.getX(i)) / 4,
        (b > Math.max(a, c) ? v.getZ(i) : v.getY(i)) / 4,
      );
    }
    rocks.push(geo);
  }
  function crystal(x, z, h) {
    let c = new T.CylinderGeometry(0.008, 0.16 * h, h, 5, 2);
    let a = c.attributes.position;
    for (let j = 0; j < a.count; j++)
      if (Math.abs(a.getY(j)) < 0.01)
        a.setXYZ(j, a.getX(j) * 1.9, h * 0.22, a.getZ(j) * 1.9);
    c.translate(0, h * 0.4, 0);
    c.rotateZ(rand() * 1.25 - 0.625);
    c.rotateY(rand() * 6);
    c.translate(x, 0, z);
    c.computeVertexNormals();
    gems.push(c.toNonIndexed());
  }
  for (let j = 0; j < 90; j++) {
    let a = j * 2.4,
      r = 10.4 + rand() * 0.6;
    rock(
      r * cos(a),
      r * sin(a),
      -0.84,
      0.46 + rand() * 0.69,
      0.45 + rand() * 0.66,
      1,
      1,
    );
  }
  for (let [x, z] of [
    [-8, -4.2],
    [-9.3, 0.4],
    [8.6, -2.8],
    [5, -7.65],
    [-4.8, -7.7],
    [9.1, 2.1],
    [-6.9, 6.1],
    [6, 7.15],
  ]) {
    rock(x, z, 0.1, 0.79, rand() * 1.35 + 0.75);
    for (let j = 0; j < 12; j++)
      rock(
        x + rand() * 2 - 1,
        z + 0.41 * rand(),
        0.04,
        rand() * 0.47,
        0.11 + rand() * 0.33,
        0.8,
        1,
      );
    for (let j = 0; j < 7; j++)
      crystal(
        x * 0.88 + rand() * 0.55 - 0.28,
        z * 0.91 + rand() * 0.56,
        0.22 + rand() * 0.81,
      );
  }
  // Dos paredes irregulares dejan un canal abierto en el fondo
  for (let k of [-1, 1])
    for (let i = 0; i < 102; i++) {
      const z = 8 - rand() * 45,
        x = k * (12.7 + rand() * 4 + Math.min(0, z + 10) * 0.29);
      rock(x, z, -2, 1.3 + rand() * 2, 2.9 + rand() * 11, 1.23, 2);
      rock(x * 0.93, z, -1, 1.1 + rand() * 1.7, 1.1 + rand() * 2.2, 1, 1);
    }
  const cliff = add(mergeGeometries(rocks), coarse);
  cliff.castShadow = cliff.receiveShadow = true;
  let shards = add(
    mergeGeometries(gems),
    new T.MeshStandardMaterial({
      color: 0x8225ff,
      emissive: 0x4c0aa3,
      emissiveIntensity: 0.29,
      roughness: 0.21,
      flatShading: true,
    }),
  );
  shards.castShadow = true;
  let lake = add(
    new T.PlaneGeometry(95, 94),
    magma(field, clock, false),
    0,
    -0.8,
    0,
  );
  lake.rotation.x = -PI / 2;
  function rockFoot(x, z) {
    let geo = new T.DodecahedronGeometry(1, 1);
    geo.scale(1.7, 1.1, 1.2);
    add(geo, coarse, x, -1.47, z + 1.6);
  }
  const falls = [
    [-10.8, -4.2, 0.43],
    [-7.3, -12.8, 0.22],
    [7.9, -12, 0.235],
    [10.25, -6, 0.3],
    [3.5, -21, 0.27],
  ];
  let stream = magma(field, clock, true);
  for (let [x, z, w] of falls) {
    if (z > -16) rockFoot(x, z);
    let tube = new T.CylinderGeometry(w, w * 1.65, 19, 18, 32, true);
    let a = tube.attributes.position;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i);
      a.setXYZ(
        i,
        a.getX(i) + 0.08 * sin(y * 1.7) + y * x * 0.006 + rand() * 0.12,
        y,
        a.getZ(i) + 0.09 * rand(),
      );
    }
    add(tube, stream, x + 0.45 * Math.sign(x), 8.35, z);
  }
  scene.add(new T.HemisphereLight(0xffbeb8, 0x390e3c, 0.32));
  const sun = new T.DirectionalLight(0xffb788, 0.48);
  sun.position.set(-5, 12, -10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 14,
    bottom: -14,
    near: 0.1,
    far: 36,
  });
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  light(0xff4a0a, 120, 0, 4, -13, 28);
  light(0xab89ff, 37, 0, 3.8, 1.1, 11);
  const attack = light(0x56b5ff, 0, 0, 1, 0, 9),
    fire = light(0xff450b, 0, 0, 2, -3, 10);
  const flames = [];
  for (let k of [-1, 1]) {
    light(0xff4808, 61, 10 * k, 2.7, -5, 18);
    light(0x8e24ff, 2, 7.8 * k, 0.9, 2, 6);
    for (let [x, z] of [
      [7.35, -4.8],
      [8.45, 2.7],
    ]) {
      x *= k;
      add(new T.CylinderGeometry(0.09, 0.06, 0.92, 6), coarse, x, 0.46, z);
      add(new T.CylinderGeometry(0.23, 0.12, 0.19, 7), coarse, x, 0.93, z);
      let flame = add(
        new T.IcosahedronGeometry(0.15, 1),
        new T.MeshBasicMaterial({ color: new T.Color(7, 2.4, 0.15) }),
        x,
        1.18,
        z,
      );
      flames.push([flame, light(0xff7822, 12, x, 1.35, z, 5)]);
    }
  }
  const ash = new T.BufferGeometry(),
    pts = new Float32Array(1260);
  ash.setAttribute("position", new T.BufferAttribute(pts, 3));
  let haze = new T.Points(
    ash,
    new T.PointsMaterial({
      color: new T.Color(3, 0.51, 0.04),
      size: 0.085,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(haze);
  haze.frustumCulled = false;
  let angle = 0,
    zoom = 1;
  function cameraAt(x, z, rot, scale) {
    let h = rot - angle;
    camera.position.set(x + sin(h) * 19.8, 11.8, z + cos(h) * 19.8);
    camera.lookAt(x, 1.52, z);
    camera.zoom = scale * zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  cameraAt(0, 0, 0, 1);
  function update(t) {
    clock.value = t;
    for (let [o, l] of flames) {
      o.scale.y = 1.6 + 0.54 * sin(t * 16 + o.position.x);
      o.rotation.z = sin(t * 12) * 0.24;
      l.intensity = 1 + o.scale.y * 1.1;
    }
    for (let i = 0; i < 420; i++) {
      let [x, z] = falls[i % 5],
        v = (t * (0.33 + (i % 7) * 0.06) + i * 0.318) % 1,
        a = i * 142;
      if (i < 195) {
        pts[i * 3] = x + sin(a) * v * 1.9;
        pts[i * 3 + 1] = -0.71 + v * (1 - v) * (4 + (i % 8));
        pts[i * 3 + 2] = z + cos(a) * v * 1.9;
      } else {
        pts[i * 3] = sin(a) * 12 + sin(v * 3 + i);
        pts[i * 3 + 1] = (i * 3.23 + t * 0.85) % 10;
        pts[i * 3 + 2] = cos(i * 32) * 10 - 4;
      }
    }
    ash.attributes.position.needsUpdate = true;
  }
  return {
    post,
    scene,
    camera,
    renderer,
    cameraAt,
    update,
    resize,
    attack,
    fire,
    add,
    light,
    field,
    orbit(v) {
      angle = Math.max(-0.46, Math.min(0.46, angle + v));
    },
    zoom(v) {
      zoom = Math.min(1.13, Math.max(0.83, zoom + v));
    },
  };
}
