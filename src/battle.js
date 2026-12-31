import * as T from "three";
import bossUrl from "../art/gorgorath.webp";
import knightUrl from "../art/knight.webp";
const { sin, cos, PI, max, min, atan2 } = Math,
  scale = 0.033;
const cyan = new T.Color(0.35, 2.1, 5),
  hot = new T.Color(5, 0.45, 0.012);
export async function fighters(w) {
  const { scene, camera, add, post } = w;
  const tex = new T.TextureLoader();
  const [beast, hero] = await Promise.all(
    [bossUrl, knightUrl].map((url) => tex.loadAsync(url)),
  );
  const plain = new T.PlaneGeometry(1, 1);
  function actor(map, n) {
    map.colorSpace = T.SRGBColorSpace;
    map.magFilter = map.minFilter = T.NearestFilter;
    map.generateMipmaps = false;
    map.repeat.set(0.993 / n, 0.993 / n);
    const m = new T.MeshBasicMaterial({
      map,
      transparent: true,
      alphaTest: 0.25,
      side: T.DoubleSide,
    });
    const body = add(plain, m);
    const shadow = add(
      plain,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 v;void main(){gl_FragColor=vec4(.008,.002,.013,.88*(1.-smoothstep(.2,.5,distance(v,vec2(.5)))));}",
      }),
    );
    shadow.rotation.x = -PI / 2;
    return (pose, x, z, s, h, face, r, g, b, off = 0) => {
      map.offset.set(
        ((pose % n) + 0.003) / n,
        1 - (Math.floor(pose / n) + 0.997) / n,
      );
      m.color.setRGB(r, g, b);
      body.quaternion.copy(camera.quaternion);
      body.scale.set(s * face, h, 1);
      body.position.set(x, 0.12 + off, z);
      body.translateY(h * 0.435);
      shadow.position.set(x, 0.125, z);
      shadow.scale.set(s * 1.14, s * 0.49, 1);
    };
  }
  const dragon = actor(beast, 2),
    knight = actor(hero, 4);
  // Curved strip meshes with multiple strands and a luminous leading edge.
  const ribbons = [];
  for (let i = 0; i < 5; i++) {
    const geo = new T.PlaneGeometry(1, 1, 72, 1);
    let mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: { power: { value: 1 } },
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 v;uniform float power;
   void main(){float k=abs(v.y-.5);float a=pow(max(1.-k*2.,0.),2.);
   vec3 c=vec3(.09,.63,2.4)*a+vec3(2.,2.,3.)*pow(a,6.);
   c+=vec3(.13,.5,1.25)*(1.-smoothstep(.0,.028,abs(k-.37)));
   gl_FragColor=vec4(c,power*sin(v.x*3.14159)*1.8);}`,
    });
    let mesh = add(geo, mat);
    mesh.frustumCulled = false;
    ribbons.push(mesh);
  }
  const halos = [];
  // Cicatrices temporales con bordes fractales y humo que se disipa.
  const scars = Array.from({ length: 10 }, () => {
    let m = add(
      plain,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { field: { value: w.field }, strength: { value: 0 } },
        vertexShader:
          "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 v;uniform sampler2D field;uniform float strength;
   void main(){
    float d=distance(v,vec2(.5))*2.+texture2D(field,v).x*.48;
    gl_FragColor=vec4(vec3(.021,.004,.001)+vec3(2.,.089,.002)*pow(strength,4.)*smoothstep(.76,.92,d),strength*(1.-smoothstep(.85,1.04,d)));
   }`,
      }),
    );
    m.rotation.x = -PI / 2;
    m.visible = false;
    return m;
  });
  function mark(i, x, z, r, c, o) {
    if (!halos[i]) {
      let m = add(
        new T.RingGeometry(0.92, 1, 64),
        new T.MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      m.rotation.x = -PI / 2;
      halos.push(m);
    }
    let m = halos[i];
    m.visible = true;
    m.position.set(x, 0.15, z);
    m.scale.setScalar(r);
    m.material.color.copy(c);
    m.material.opacity = o;
  }
  let globes = Array.from({ length: 10 }, () =>
    add(
      new T.SphereGeometry(0.18, 10, 7),
      new T.MeshBasicMaterial({ color: new T.Color(6, 2.2, 0.37) }),
    ),
  );
  const trailLights = [0, 1].map(() => w.light(0xff5110, 0, 0, 0, 0, 4));
  // Chispas y plasma con intensidad HDR
  const buf = new T.BufferGeometry(),
    pos = new Float32Array(6000),
    col = pos.slice(),
    rad = new Float32Array(2000);
  buf.setAttribute("position", new T.BufferAttribute(pos, 3));
  buf.setAttribute("tint", new T.BufferAttribute(col, 3));
  buf.setAttribute("radius", new T.BufferAttribute(rad, 1));
  const points = new T.Points(
    buf,
    new T.ShaderMaterial({
      uniforms: { height: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float height;attribute vec3 tint;attribute float radius;varying vec3 c;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;c=tint;gl_PointSize=height*radius/max(1.,-p.z);}`,
      fragmentShader: `varying vec3 c;void main(){float r=distance(gl_PointCoord,vec2(.5))*2.;gl_FragColor=vec4(c,pow(max(0.,1.-r),2.));}`,
    }),
  );
  points.frustumCulled = false;
  scene.add(points);
  let count = 0;
  function spark(x, y, z, s, c, v = 1) {
    let j = count * 3;
    pos[j] = x;
    pos[j + 1] = y;
    pos[j + 2] = z;
    col[j] = c.r * v;
    col[j + 1] = c.g * v;
    col[j + 2] = c.b * v;
    rad[count++] = s;
  }
  return function draw(t, p, b, shots, marks, dust, state, shake) {
    const intro = state === "intro",
      x = p.x * scale,
      z = p.y * scale,
      X = b.x * scale,
      Z = b.y * scale;
    const spin = intro ? 0.54 : 1 - p.atk / 0.33,
      power = intro ? 0.96 : Math.pow(max(0, sin(spin * PI)), 0.65);
    const hit = b.flash * 9,
      rage = b.phase === 2,
      wind = b.wind,
      roar = b.roar,
      breath = sin(t * 3);
    w.cameraAt(
      0.58 * x + shake * 0.014 * sin(114 * t),
      z * 0.49 + shake * 0.013 * cos(88 * t),
      intro ? 0.021 * sin(t * 0.71) : 0,
      1 + power * 0.018 + hit * 0.027,
    );
    const pose = intro
      ? 1
      : !b.hp
        ? 3
        : roar > 0.29
          ? b.move % 2
            ? 2
            : 3
          : roar > 0 || wind
            ? 1
            : 0;
    dragon(
      pose,
      X,
      Z,
      7.88,
      (b.hp ? 6.15 : 4.7) + breath * 0.076 - hit * 0.24,
      1,
      1.04 + hit + (rage ? 0.42 : 0),
      0.9 + hit,
      0.95 + hit + power * 0.25,
      pose === 2 ? 0.12 : -0.24,
    );
    let run = Math.floor(t * 11) % 4,
      back = p.vy < -0.3,
      frame = back ? 4 : 0;
    if (p.walk) frame += [1, 2, 1, 3][run];
    if (intro) frame = 4;
    else if (power > 0.01) frame = 8 + Math.floor(spin * 4);
    if (p.dash) frame = 12;
    else if (p.inv > 0.94) frame = 13;
    if (!p.life) frame = 14;
    else if (!b.hp) frame = 15;
    knight(
      frame,
      x,
      z,
      1.79,
      1.79,
      p.dir,
      1.2 + power,
      0.99 + power * 0.68,
      1 + power,
      0,
    );
    w.attack.position.set(x, 1.25, z - 0.47);
    w.attack.intensity = 2.2 + power * 44;
    w.fire.position.set(X - 1.42, 1.65, Z + 0.57);
    w.fire.intensity = 9 + wind * 39 + roar * 110 + (rage ? 16 : 0);
    post.uni.hurt.value = max(0, p.inv - 0.82) * 4;
    let center = new T.Vector3(x, 0.45, z).project(camera);
    post.uni.warp.value.set(0.5 + 0.5 * center.x, 0.5 + 0.5 * center.y, power);
    count = 0;
    scars.forEach((m, i) => {
      let s = p.scars[i];
      m.visible = !!s;
      if (!s) return;
      m.position.set(s.x * scale, 0.122, s.y * scale);
      m.scale.setScalar(1.7);
      m.material.uniforms.strength.value = s.life / 1.6;
      if (s.life > 1.41)
        for (let k = 0; k < 22; k++) {
          let f = (1.61 - s.life) * 5;
          spark(
            s.x * scale + cos(k) * f,
            0.32 + sin(k * 7) ** 2 * f * 1.6,
            s.y * scale + sin(k) * f,
            0.44,
            hot,
            2 - f,
          );
        }
    });
    for (let i = 0; i < 5; i++) {
      let blade = ribbons[i];
      blade.visible = power > 0.01;
      if (!blade.visible) continue;
      blade.material.uniforms.power.value = power * (i < 3 ? 1 : 0.64);
      const v = blade.geometry.attributes.position;
      for (let j = 0; j <= 72; j++) {
        const u = j / 72,
          a = u * 2.52 + i * 2.21 + (intro ? t * 3.8 : spin * 7);
        let r = (2.3 + sin(i * 4.5) * 0.81) * (0.42 + spin * 1.07) + u * 0.45;
        let h = 0.79 + sin(a + i * 0.66) * 0.64 + u * 0.36,
          hw = (i > 2 ? 0.06 : 0.32) * sin(u * 2.96);
        for (let k = 0; k < 2; k++) {
          let d = r + (k ? hw : -hw);
          v.setXYZ(j + k * 73, x + cos(a) * d, h + k * 0.08, z + sin(a) * d);
        }
        if (j % 2 === 0)
          spark(
            x + cos(a) * (r + 0.23 * sin(j * 77)),
            h + cos(j * 32 + t * 12) * 0.26,
            z + sin(a) * r,
            j % 10 ? 0.095 : 0.21,
            cyan,
            power * 1.6,
          );
      }
      v.needsUpdate = true;
    }
    halos.forEach((m) => (m.visible = false));
    let n = 0;
    if (power > 0.01) {
      for (let j = 0; j < 13; j++) {
        let a = j * 7.7 + spin * 2.6 + (intro ? t : 0),
          len = 1.6 + sin(j * 3.1) * 0.52;
        for (let i = 0; i < 36; i++) {
          let f = i / 36,
            off = sin(i * 1.35 + j + t * 30) * 0.044 + sin(i * 0.28) * 0.1,
            r = 1.45 + f * len;
          spark(
            x + cos(a) * r + off,
            1.04 + sin(j * 14) * 0.45 + f * f * 0.9,
            z + sin(a) * r + off,
            0.11 + f * 0.08,
            cyan,
            power * 1.1 * (1 - f),
          );
        }
      }
    }
    if (b.wave)
      mark(
        n++,
        b.origin.x * scale,
        b.origin.y * scale,
        b.wave * scale,
        hot,
        0.76,
      );
    for (let m of marks) {
      if (m.delay > 0) {
        mark(n++, m.x * scale, m.y * scale, m.r * scale, hot, 0.54);
        mark(
          n++,
          m.x * scale,
          m.y * scale,
          m.r * scale * max(0, 1 - m.delay),
          hot,
          0.8,
        );
      } else
        for (let j = 0; j < 82; j++)
          spark(
            m.x * scale + cos(j) * 0.67,
            0.24 + (1 + m.delay * 2.2) * (0.5 + sin(j * 3 + t * 14) * 0.45) * 3,
            m.y * scale + sin(j) * 0.68,
            0.7,
            hot,
            2,
          );
    }
    if (intro)
      shots = Array.from({ length: 6 }, (_, i) => {
        let a = 0.39 + i * 0.46,
          r = 173 + sin(t * 2 + i) * 18;
        return {
          x: cos(a) * r,
          y: b.y + sin(a) * r,
          vx: cos(a) * 160,
          vy: sin(a) * 160,
        };
      });
    for (let l of trailLights) l.intensity = 0;
    globes.forEach((g, i) => {
      let s = shots[i];
      g.visible = !!s;
      if (!s) return;
      let a = s.x * scale,
        c = s.y * scale;
      g.position.set(a, 0.48, c);
      if (i < 2) {
        trailLights[i].position.copy(g.position);
        trailLights[i].intensity = 6;
      }
      for (let j = 0; j < 49; j++) {
        let f = (j * 0.127 + t * 4) % 1;
        spark(
          a - f * s.vx * 0.008 + sin(j * 42) * 0.12,
          0.5 + f * 0.23 + cos(j * 13) * 0.11,
          c - f * s.vy * 0.008 + sin(j * 15) * 0.09,
          0.53 - f * 0.39,
          hot,
          0.63 - f * 0.58,
        );
      }
    });
    for (let d of dust)
      spark(
        d.x * scale,
        0.85,
        (d.y / 0.53) * scale,
        0.19,
        d.c[1] === "f" ? hot : cyan,
        2,
      );
    if (b.flash > 0)
      for (let i = 0; i < 42; i++)
        spark(
          X + sin(i) * 1.44,
          0.2 + sin(i * 23) ** 2 * 2,
          Z + 1 + cos(i),
          0.55,
          cyan,
          1.4,
        );
    points.material.uniforms.height.value = w.renderer.domElement.height * 1.5;
    for (let a of Object.values(buf.attributes)) a.needsUpdate = true;
    buf.setDrawRange(0, count);
  };
}
