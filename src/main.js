import { world } from "./world.js";
import { fighters } from "./battle.js";
import fairy from "../art/lyra.webp";
const $ = (id) => document.getElementById(id);
let audioCtx = null;
let isMuted = false;

function initAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

function playTone(freq, endFreq, duration, type = "sine", vol = 0.08) {
  if (isMuted || !audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        audioCtx.currentTime + duration,
      );
    }
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioCtx.currentTime + duration,
    );
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

const sfx = {
  attack: () => {
    playTone(540, 210, 0.22, "triangle", 0.1);
    playTone(980, 420, 0.14, "sine", 0.05);
  },
  hitBoss: () => {
    playTone(170, 85, 0.15, "sawtooth", 0.08);
    playTone(620, 880, 0.1, "sine", 0.05);
  },
  dash: () => playTone(320, 820, 0.16, "sine", 0.08),
  fireball: () => playTone(260, 120, 0.2, "sawtooth", 0.06),
  explosion: () => playTone(130, 35, 0.35, "sawtooth", 0.12),
  playerHurt: () => playTone(210, 75, 0.26, "sawtooth", 0.12),
  victory: () => {
    playTone(392, 392, 0.18, "triangle", 0.1);
    setTimeout(() => playTone(523.25, 523.25, 0.2, "triangle", 0.1), 150);
    setTimeout(() => playTone(659.25, 659.25, 0.35, "triangle", 0.12), 320);
  },
};

// Proyección oblicua y utilidades de dibujo a resolución nativa
const { sin, cos, PI, abs, hypot, floor, max, min, atan2, pow } = Math,
  tau = 2 * PI;
const game = $("game"),
  ctx = null,
  Y = 0.53;
let g = ctx,
  seed = 222843,
  t = 0;
function rnd() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const clamp = (v, a = 0, b = 1) => max(a, min(v, b));
function layer(w, h) {
  let l = document.createElement("canvas");
  l.width = w;
  l.height = h;
  return l;
}
function poly(c, ...p) {
  g.fillStyle = c;
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
}
function line(c, w, ...p) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.stroke();
}
function rect(c, x, y, w, h) {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}
function oval(c, x, y, r, h = r) {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, r, h, 0, 0, tau);
  g.fill();
}
function ring(c, x, y, r, h, w = 1, a = 0, b = tau) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.ellipse(x, y, r, h, 0, a, b);
  g.stroke();
}
function place(x, y, s = 1, z = s) {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(s, z);
}
const end = () => g.restore();
// Combate: unidades del suelo, independientes de la altura visual
let player,
  boss,
  shots,
  marks,
  dust,
  hitText,
  state = "intro",
  shake = 0,
  keys = {},
  joy = [0, 0],
  hold = false;
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
function reset() {
  player = {
    scars: [],
    x: 0,
    y: 63,
    life: 8,
    inv: 0,
    dash: 0,
    cd: 0,
    atk: 0,
    rest: 0,
    dir: 1,
    vx: 0,
    vy: -1,
    walk: false,
  };
  boss = {
    x: 0,
    y: -92,
    hp: 1000,
    wind: 0,
    flash: 0,
    roar: 0,
    clock: 1.75,
    move: 0,
    phase: 1,
  };
  shots = [];
  marks = [];
  dust = [];
  hitText = [];
  shake = 0;
  $("bubble").textContent = "¡Cuidado con sus garras!";
  $("life").style.width = "100%";
  $("life").style.filter = "";
  $("speed").style.width = "100%";
  hp();
}
function hp() {
  $("drops").innerHTML =
    "<b></b>".repeat(player.life) +
    '<b class="off"></b>'.repeat(8 - player.life);
}
function clearInput() {
  keys = {};
  hold = false;
  joy = [0, 0];
  $("knob").style.transform = "";
}
function change(s) {
  state = s;
  clearInput();
  $("panel").hidden = s === "play";
  $("pause").hidden = s !== "play";
  $("stage").className = s === "intro" ? "" : s === "play" ? "play" : "modal";
  $("msg").textContent =
    { pause: "Pausa", win: "Victoria", lose: "Has caído" }[s] || "";
  $("start").textContent =
    s === "pause"
      ? "Continuar"
      : s === "intro"
        ? "Iniciar duelo"
        : "Volver a luchar";
}
function begin() {
  if (state === "play") return;
  initAudio();
  if (state !== "pause") reset();
  change("play");
  $("start").blur();
}
function pause() {
  if (state === "play") change("pause");
  else if (state === "pause") begin();
}
function burst(x, y, c, num = 16) {
  for (let i = 0; i < num; i++) {
    let a = rnd() * tau,
      v = 30 + rnd() * 99;
    dust.push({
      x,
      y,
      vx: cos(a) * v,
      vy: sin(a) * v - 43,
      c,
      age: 0.14 + rnd() * 0.4,
    });
  }
}
function move() {
  let x =
    joy[0] +
    (keys.d || keys.arrowright ? 1 : 0) -
    (keys.a || keys.arrowleft ? 1 : 0);
  let y =
      joy[1] +
      (keys.s || keys.arrowdown ? 1 : 0) -
      (keys.w || keys.arrowup ? 1 : 0),
    l = hypot(x, y);
  return l > 0.18 ? [x / l, y / l] : [0, 0];
}
function dash() {
  let p = player;
  if (state !== "play" || p.cd > 0) return;
  let [x, y] = move();
  if (!x && !y) {
    x = p.vx;
    y = p.vy;
  }
  p.dx = x;
  p.dy = y;
  p.dash = 0.17;
  p.cd = 0.94;
  p.inv = max(p.inv, 0.32);
  sfx.dash();
  burst(p.x, p.y * Y - 10, "#7dfaff");
}
function cut() {
  let p = player;
  if (state !== "play" || p.rest > 0) return;
  p.rest = 0.425;
  p.atk = 0.33;
  p.struck = false;
  sfx.attack();
  burst(p.x, p.y * Y - 10, "#cfffff", 9);
}
function hurt() {
  let p = player;
  if (state !== "play" || p.inv > 0) return;
  shake = 5;
  p.inv = 1.12;
  p.life--;
  hp();
  sfx.playerHurt();
  burst(p.x, p.y * Y - 10, "#ff8150");
  $("bubble").textContent =
    p.life < 3 ? "¡Queda poca vida!" : "¡Esquiva con cuidado!";
  if (!p.life) {
    p.inv = 0;
    change("lose");
  }
}
function fire() {
  let b = boss,
    p = player,
    m = b.phase === 2 ? 3 : 2;
  if (b.move % 2 === 0) {
    let a = atan2(p.y - b.y - 14, p.x - b.x),
      v = m === 3 ? 185 : 148;
    for (let i = -m; i <= m; i++) {
      let k = a + i * 0.345;
      shots.push({ x: b.x, y: b.y + 14, vx: cos(k) * v, vy: sin(k) * v });
    }
    sfx.fireball();
  } else {
    for (let i = 0; i < 2 * m; i++)
      marks.push({
        x: i ? clamp(p.x + sin(t + i * 2.4) * 75, -220, 220) : p.x,
        y: i ? clamp(p.y + cos(t + i * 2.4) * 75, -180, 180) : p.y,
        delay: 0.92 + i * 0.12,
        r: 34,
      });
    sfx.explosion();
  }
  if (b.phase === 2 && b.move % 2) {
    b.wave = 1;
    b.origin = { x: b.x, y: b.y };
    $("bubble").textContent = "¡Esquiva la onda!";
  }
  b.roar = 0.49;
  b.move++;
  b.clock = b.phase === 2 ? 1.54 : 2.16;
}
function tick(dt) {
  let p = player,
    b = boss;
  for (let k of ["inv", "cd", "dash", "atk", "rest"]) p[k] = max(0, p[k] - dt);
  for (let k of ["flash", "roar"]) b[k] = max(0, b[k] - dt);
  shake = max(0, shake - 21 * dt);
  let [x, y] = move();
  p.walk = !!(x || y);
  if (p.walk) {
    p.vx = x;
    p.vy = y;
    if (x) p.dir = Math.sign(x);
  }
  p.x += dt * (p.dash ? p.dx * 528 : x * 151);
  p.y += dt * (p.dash ? p.dy * 528 : y * 151);
  // Deja el borde norte para el jefe, sin ocultar al jugador
  p.y = max(p.y, -72);
  let l = hypot(p.x, p.y);
  if (l > 236) {
    p.x *= 236 / l;
    p.y *= 236 / l;
  }
  $("speed").style.width = (1 - p.cd / 0.94) * 100 + "%";
  if (hold || keys.j || keys.z) cut();
  b.clock -= dt;
  b.wind = b.clock < 0.68 ? 1 : 0;
  if (!b.wind) {
    b.x += clamp(p.x - b.x, -32, 32) * dt;
    b.x = clamp(b.x, -112, 112);
  }
  b.y = -96 + sin(t * 1.3) * 9;
  if (dist(p, b) < 61) {
    let a = atan2(p.y - b.y, p.x - b.x);
    p.x = b.x + 61 * cos(a);
    p.y = b.y + 61 * sin(a);
  }
  if (p.atk > 0.06 && p.atk < 0.298 && !p.struck && dist(p, b) < 129) {
    p.struck = true;
    b.flash = 0.075;
    shake = 2;
    sfx.hitBoss();
    let dmg = 39 + floor(rnd() * 8);
    b.hp = max(0, b.hp - dmg);
    $("life").style.width = b.hp / 10 + "%";
    burst(b.x, b.y * Y - 20, "#9afaff", 22);
    hitText.push({ x: b.x + 24, y: b.y * Y - 49, dmg, age: 0.6 });
    if (b.hp <= 500 && b.phase === 1) {
      b.phase = 2;
      b.roar = 0.9;
      shake = 6;
      $("life").style.filter = "hue-rotate(302deg)";
      $("bubble").textContent = "¡Ha entrado en furia!";
      sfx.explosion();
    }
    if (!b.hp) {
      b.flash = 0;
      p.dash = p.inv = p.atk = 0;
      b.wave = 0;
      marks = [];
      shots = [];
      sfx.victory();
      change("win");
      return;
    }
  }
  if (b.clock < 0.68 && b.clock + dt >= 0.68)
    $("bubble").textContent =
      b.move % 2 ? "¡Sal de los círculos!" : "¡Se acerca el magma!";
  if (b.clock <= 0) fire();
  if (b.wave) {
    b.wave += dt * 129;
    if (abs(dist(p, b.origin) - b.wave) < 8) hurt();
    if (b.wave > 398) b.wave = 0;
  }
  for (let o of shots) {
    o.x += dt * o.vx;
    o.y += dt * o.vy;
    if (dist(p, o) < 16) {
      hurt();
      p.scars.unshift({ x: o.x, y: o.y, life: 1.6 });
      o.dead = true;
    }
  }
  shots = shots.filter((o) => !o.dead && hypot(o.x, o.y) < 279);
  for (let m of marks) {
    m.delay -= dt;
    if (m.delay <= 0 && m.delay + dt > 0) {
      p.scars.unshift({ x: m.x, y: m.y, life: 1.6 });
      burst(m.x, m.y * Y, "#ffb02c", 28);
      sfx.explosion();
      shake = 2;
    }
    if (m.delay < 0 && m.delay > -0.26 && dist(p, m) < m.r + 5) hurt();
  }
  marks = marks.filter((m) => m.delay > -0.44);
  p.scars = p.scars.filter((s) => (s.life -= dt) > 0).slice(0, 10);
  for (let i of dust) {
    i.age -= dt;
    i.x += dt * i.vx;
    i.y += dt * i.vy;
    i.vy += dt * 188;
  }
  dust = dust.filter((i) => i.age > 0);
  for (let i of hitText) {
    i.y -= dt * 48;
    i.age -= dt;
  }
  hitText = hitText.filter((i) => i.age > 0);
}
$("start").onclick = begin;
$("pause").onclick = pause;
$("sound").onclick = () => {
  isMuted = !isMuted;
  $("waves").setAttribute(
    "d",
    isMuted ? "M16 9l6 6m0-6l-6 6" : "M16 8Q20 12 16 16M19 5Q26 12 19 19",
  );
  if (!isMuted) {
    initAudio();
    sfx.dash();
  }
};
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("full").hidden = true;
  }
};
if (!document.fullscreenEnabled) $("full").hidden = true;
window.addEventListener("keydown", (e) => {
  let k = e.key.toLowerCase();
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (k === " " || k.startsWith("arrow")) e.preventDefault();
  if (e.repeat) return;
  if (k === "r" && state === "pause") {
    change("intro");
    begin();
    return;
  }
  if (k === "escape" || k === "p") pause();
  if (k === "m") $("sound").click();
  if (k === "f") $("full").click();
  if (k === "enter" && state !== "play") {
    e.preventDefault();
    begin();
  }
  keys[k] = true;
  if (k === " ") dash();
  if (k === "j" || k === "z") cut();
});
window.onkeyup = (e) => (keys[e.key.toLowerCase()] = false);
window.onblur = () => {
  if (state === "play") change("pause");
  else clearInput();
};
for (let el of [game, $("cut")]) {
  el.onpointerdown = (e) => {
    if (state === "play" && e.button === 0) {
      el.setPointerCapture(e.pointerId);
      hold = true;
      cut();
    }
  };
  el.onlostpointercapture = () => (hold = false);
}
$("roll").onpointerdown = dash;
let pad = $("pad");
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  pad.onpointermove(e);
};
pad.onpointermove = (e) => {
  if (!pad.hasPointerCapture(e.pointerId)) return;
  let b = pad.getBoundingClientRect(),
    x = e.clientX - b.x - b.width / 2,
    y = e.clientY - b.y - b.height / 2,
    r = b.width * 0.35;
  let l = max(r, hypot(x, y));
  joy = [x / l, y / l];
  $("knob").style.transform =
    "translate(" + (x * r) / l + "px," + (y * r) / l + "px)";
};
pad.onlostpointercapture = () => {
  joy = [0, 0];
  $("knob").style.transform = "";
};
function radar() {
  g = $("map").getContext("2d");
  g.clearRect(0, 0, 112, 112);
  ring("#aa795e", 56, 56, 48, 48);
  for (let i = 0; i < 16; i++) {
    let a = (tau * i) / 16,
      r = i % 4 ? 49 : 43;
    line(
      "#ffdf9a",
      1,
      56 + r * cos(a),
      56 + r * sin(a),
      56 + 54 * cos(a),
      56 + 54 * sin(a),
    );
  }
  for (let s of shots) oval("#ffbb53", 56 + s.x * 0.18, 56 + s.y * 0.18, 2);
  if (boss.hp) {
    place(56 + boss.x * 0.18, 56 + boss.y * 0.18);
    poly("#fc4444", 0, -6, 6, 0, 0, 6, -6, 0);
    end();
  }
  place(56 + player.x * 0.18, 56 + player.y * 0.18);
  g.rotate(atan2(player.vy, player.vx));
  poly("#97fff6", 8, 0, -5, 5, -3, 0, -5, -5);
  end();
  g = ctx;
}
async function boot() {
  const w = world(game);
  if (location.search.includes("arena")) {
    document
      .querySelectorAll("main>*:not(#game)")
      .forEach((el) => (el.hidden = true));
    w.update(1.3);
    w.post.draw();
    window.ready = 1;
    return;
  }
  const draw = await fighters(w);
  reset();
  $("face").src = fairy;
  let last = 0;
  const nativeWidth = () =>
    Math.min(
      1920,
      Math.max(640, Math.round(game.clientWidth * devicePixelRatio)),
    );
  let scale = 1,
    frames = 0,
    total = 0;
  function fit() {
    w.resize(Math.round(nativeWidth() * scale));
  }
  window.addEventListener("resize", fit);
  // La interfaz mantiene su resolución aunque la escena reduzca la suya.
  function adapt(ms) {
    if (ms > 0 && ms < 5000) {
      total += ms;
      frames++;
    }
    if (frames >= 18) {
      let before = scale;
      if (total / frames > 37) scale = Math.max(0.56, scale - 0.16);
      else if (total / frames < 17) scale = Math.min(1, scale + 0.04);
      if (before !== scale) fit();
      total = frames = 0;
    }
  }
  const numbers = document.createElement("div");
  numbers.style =
    "position:absolute;inset:0;pointer-events:none;color:#fff4b1;font-size:1.55cqw;text-shadow:0 2px 3px black";
  $("stage").append(numbers);
  function render() {
    w.update(t);
    draw(t, player, boss, shots, marks, dust, state, shake);
    w.post.draw();
    radar();
    numbers.innerHTML = hitText
      .map(
        (h) =>
          '<span style="position:absolute;left:' +
          (50 + h.x * 0.126) +
          "%;top:" +
          (31 - h.age * 15) +
          "%;opacity:" +
          min(1, h.age * 6) +
          '">' +
          h.dmg +
          "</span>",
      )
      .join("");
  }
  function advance(dt) {
    if (["play", "intro"].includes(state)) {
      if (keys.q || keys.e) w.orbit((keys.q ? 1 : -1) * dt * 0.59);
      while (dt > 0.000001) {
        let d = min(dt, 0.016);
        t += d;
        if (state === "play") tick(d);
        dt -= d;
      }
    }
  }
  function frame(now) {
    const dt = min(0.1, (now - last) / 1000);
    if (last) adapt(now - last);
    last = now;
    if (["play", "intro"].includes(state)) {
      advance(dt);
      render();
    }
    requestAnimationFrame(frame);
  }
  game.onwheel = (e) => {
    e.preventDefault();
    w.zoom(-e.deltaY * 0.0004);
  };
  $("start").disabled = false;
  if (location.search.includes("test")) {
    window.test = {
      w,
      render,
      advance,
      begin,
      reset,
      change,
      get info() {
        return [state, player.life, boss.hp];
      },
      keys: () => keys,
      dash,
      sceneOnly() {
        w.update(t);
        w.post.draw();
      },
    };
    window.ready = 1;
    return;
  }
  requestAnimationFrame(frame);
}
$("start").disabled = true;
boot().catch((err) => {
  console.error(err);
  $("msg").textContent = "Se necesita WebGL 2";
  $("start").hidden = true;
});
