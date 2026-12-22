// 通常時の練習シーンの3D版。three.js で夕方のグラウンドと関節のある選手を描き、
// 液晶（2Dキャンバス）へ貼る。WebGL が使えないときは practice.js（2D版）に戻る。
import * as THREE from './vendor/three.module.min.js';

const W = 360, H = 220;           // 液晶の座標（文字などの重ね描き用）
const PX = 720, PY = 440;         // 3Dの描画サイズ
const DRILL_SECONDS = 7;
const NAMES = ['リフティング', 'パス練習', 'シュート練習', 'ダッシュ', 'コーンドリブル'];
const PI = Math.PI;

const scenery = [];   // 練習シーンだけに出す背景（試合では隠す）
const clamp = x => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * clamp(t);
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };

/* ---------- 描画の土台 ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
} catch (e) { renderer = null; }
if (!renderer) throw new Error('WebGL が使えません');
renderer.setPixelRatio(1);
renderer.setSize(PX, PY, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const HORIZON = new THREE.Color('#f0a070');
scene.fog = new THREE.Fog(HORIZON, 28, 95);
const camera = new THREE.PerspectiveCamera(38, PX / PY, .1, 400);

function canvasTexture(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat); }
  return t;
}
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- 空 ---------- */
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(200, 48, 24),
  new THREE.MeshBasicMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false,
    map: canvasTexture(1024, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#1d1f5c'); gr.addColorStop(.25, '#4a3a8a'); gr.addColorStop(.40, '#c1567c');
      gr.addColorStop(.485, '#ff9d62'); gr.addColorStop(.5, '#f0a070'); gr.addColorStop(1, '#8a4a4a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // 夕日（u=.64 付近、地平線のすぐ上）
      const sx = w * .64, sy = h * .455;
      const glow = g.createRadialGradient(sx, sy, 4, sx, sy, 190);
      glow.addColorStop(0, 'rgba(255,240,190,1)'); glow.addColorStop(.12, 'rgba(255,205,130,.8)');
      glow.addColorStop(.4, 'rgba(255,150,100,.3)'); glow.addColorStop(1, 'rgba(255,140,100,0)');
      g.fillStyle = glow; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(sx, sy, 17, 0, 7); g.fill();
      // 雲
      for (let i = 0; i < 22; i++) {
        const cx = rnd(i) * w, cy = h * (.2 + rnd(i + 40) * .24), rw = 50 + rnd(i + 9) * 90;
        g.fillStyle = `rgba(255,${170 + rnd(i) * 40 | 0},${150 + rnd(i + 3) * 50 | 0},${.18 + rnd(i + 5) * .2})`;
        for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(cx + (k - 2) * rw * .22, cy + rnd(i + k) * 6, rw * .22, 7 + rnd(k + i) * 6, 0, 0, 7); g.fill(); }
      }
    }),
  }),
);
scene.add(sky);

/* ---------- 光 ---------- */
const hemi = new THREE.HemisphereLight('#a99bd8', '#3b5a34', 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffb878', 3.1);
sun.position.set(9, 7, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 40 });
sun.shadow.bias = -.0006;
sun.shadow.radius = 3;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#7fa4ff', .9);
rim.position.set(-8, 5, -6);
scene.add(rim);

/* ---------- 地面 ---------- */
const grass = canvasTexture(1024, 1024, (g, w, h) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#3b7a38' : '#438640'; g.fillRect(0, i * h / 8, w, h / 8); }
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = `rgba(${20 + rnd(i) * 40 | 0},${70 + rnd(i + 1) * 70 | 0},${20 + rnd(i + 2) * 30 | 0},.4)`;
    g.fillRect(rnd(i + 7) * w, rnd(i + 11) * h, 1.2, 3 + rnd(i + 3) * 5);
  }
}, { repeat: [26, 26] });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }));
ground.rotation.x = -PI / 2;
ground.receiveShadow = true;
scene.add(ground);
// 白線（幅15cm）
const lines = new THREE.Mesh(new THREE.PlaneGeometry(100, 64), new THREE.MeshBasicMaterial({
  transparent: true, opacity: .8, fog: true,
  map: canvasTexture(2048, 1310, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 4;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.beginPath(); g.moveTo(w / 2, 10); g.lineTo(w / 2, h - 10); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 187, 0, 7); g.stroke();
  }),
}));
lines.rotation.x = -PI / 2; lines.position.y = .02; scene.add(lines);
// 手前の土のライン
const dirt = new THREE.Mesh(new THREE.PlaneGeometry(260, 6), new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 1 }));
dirt.rotation.x = -PI / 2; dirt.position.set(0, .01, -19); dirt.receiveShadow = true;
scene.add(dirt);

/* ---------- 背景の校舎・木・フェンス ---------- */
const windows = (lit) => canvasTexture(512, 128, (g, w, h) => {
  g.fillStyle = lit ? '#000' : '#3a2f66'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 16; c++) {
    g.fillStyle = lit ? (rnd(c * 3 + r * 17) > .2 ? '#ffd98a' : '#000') : '#2a2250';
    g.fillRect(8 + c * 31.5, 14 + r * 58, 20, 34);
  }
});
const school = new THREE.Group();
const wallMat = new THREE.MeshStandardMaterial({ map: windows(false), emissiveMap: windows(true), emissive: '#ffffff', emissiveIntensity: .9, roughness: .9 });
const body = new THREE.Mesh(new THREE.BoxGeometry(52, 10, 7), wallMat); body.position.y = 5;
const tower = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 6), new THREE.MeshStandardMaterial({ color: '#3a2f66', roughness: .9 })); tower.position.set(0, 12.5, 0);
const roof = new THREE.Mesh(new THREE.ConeGeometry(7, 3, 4), new THREE.MeshStandardMaterial({ color: '#2a2250' })); roof.position.set(0, 16.5, 0); roof.rotation.y = PI / 4;
const clock = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshBasicMaterial({ color: '#f5f0e0' })); clock.position.set(0, 12.6, 3.05);
school.add(body, tower, roof, clock);
school.position.set(-4, 0, -38);
scene.add(school);
for (let i = 0; i < 16; i++) {
  const tree = new THREE.Group();
  const k = rnd(i + 20);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.25, .35, 3, 6), new THREE.MeshStandardMaterial({ color: '#3a2a30' })); trunk.position.y = 1.5;
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4 + k * 1.6, 1), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(.33 + k * .06, .35, .16 + k * .06), roughness: 1, flatShading: true }));
  crown.position.y = 4.5 + k;
  tree.add(trunk, crown);
  tree.position.set(-46 + i * 6.2 + rnd(i) * 3, 0, -33 - rnd(i + 3) * 8);
  if (Math.abs(tree.position.x + 4) < 28) tree.position.x += tree.position.x < -4 ? -30 : 30;
  scene.add(tree); scenery.push(tree);
}
const fence = new THREE.Mesh(new THREE.PlaneGeometry(120, 3), new THREE.MeshBasicMaterial({
  transparent: true, alphaTest: .3, side: THREE.DoubleSide,
  map: canvasTexture(512, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#2a2250'; g.lineWidth = 2;
    for (let x = 0; x < w; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 12, h); g.moveTo(x + 12, 0); g.lineTo(x, h); g.stroke(); }
    g.fillStyle = '#2a2250'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 4, w, 4);
  }, { repeat: [8, 1] }),
}));
fence.position.set(0, 1.5, -22); scene.add(fence);

/* ---------- 小物 ---------- */
const std = (color, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .8 }, extra));
const ballTexture = canvasTexture(256, 128, (g, w, h) => {
  g.fillStyle = '#fdfdfd'; g.fillRect(0, 0, w, h); g.fillStyle = '#25252b';
  [[.12, .3], [.37, .7], [.62, .3], [.87, .7], [.5, .1], [0, .8], [.25, .45], [.75, .55]].forEach(([u, v]) => {
    g.beginPath(); for (let i = 0; i < 5; i++) { const a = i * PI * 2 / 5 - PI / 2; g.lineTo(u * w + Math.cos(a) * 15, v * h + Math.sin(a) * 15); } g.fill();
  });
});
function makeBall() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(.11, 20, 14), new THREE.MeshStandardMaterial({ map: ballTexture, roughness: .45 }));
  m.castShadow = true; return m;
}
const ball = makeBall(); scene.add(ball);

function makeCone() {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.ConeGeometry(.17, .42, 14), std('#ff8a1f')); c.position.y = .21; c.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, .08, 14), std('#fff')); band.position.y = .2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(.4, .03, .4), std('#ff8a1f')); base.position.y = .015;
  g.add(c, band, base); return g;
}
const cones = Array.from({ length: 6 }, () => { const c = makeCone(); scene.add(c); return c; });

function makeGoal() {
  const g = new THREE.Group();
  const post = std('#f4f4f8', { roughness: .4 });
  [[-2.2], [2.2]].forEach(([z]) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.3, 10), post); p.position.set(0, 1.15, z); p.castShadow = true; g.add(p); });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4.4, 10), post); bar.rotation.x = PI / 2; bar.position.set(0, 2.3, 0); bar.castShadow = true; g.add(bar);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.3, 22, 11), new THREE.MeshBasicMaterial({
    transparent: true, side: THREE.DoubleSide, opacity: .55,
    map: canvasTexture(128, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 2; for (let x = 0; x <= w; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }),
  }));
  net.rotation.y = PI / 2; net.position.set(1.2, 1.15, 0); net.scale.set(1, 1, 1);
  const back = net.clone(); back.position.set(1.2, 1.15, 0);
  net.name = 'net';
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.3), net.material); sideL.position.set(.6, 1.15, -2.2);
  const sideR = sideL.clone(); sideR.position.z = 2.2;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 4.4), net.material); top.rotation.x = PI / 2; top.position.set(.6, 2.3, 0);
  g.add(net, sideL, sideR, top);
  net.position.x = 1.2;
  return g;
}
const goal = makeGoal(); goal.position.set(8.4, 0, 0); scene.add(goal);

const bench = new THREE.Group();
const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, .1, .5), std('#8a5a32')); seat.position.y = .5;
[[-1.1], [1.1]].forEach(([x]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.1, .5, .4), std('#5a3a22')); l.position.set(x, .25, 0); bench.add(l); });
bench.add(seat);
[['#4aa3ff', -.9], ['#ffd84d', -.5], ['#ffffff', -.1]].forEach(([c, x]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .26, 10), std(c)); b.position.set(x, .68, 0); b.castShadow = true; bench.add(b); });
bench.position.set(-7.5, 0, -6); bench.rotation.y = .25; bench.traverse(o => { o.castShadow = true; });
scene.add(bench);

const basket = new THREE.Group();
const bm = new THREE.Mesh(new THREE.CylinderGeometry(.55, .45, .7, 14, 1, true), std('#3d6bb5', { side: THREE.DoubleSide })); bm.position.y = .35; basket.add(bm);
for (let i = 0; i < 7; i++) { const b = makeBall(); b.position.set(Math.cos(i * 2.4) * .28, .78 + (i > 3 ? .2 : 0), Math.sin(i * 2.4) * .28); basket.add(b); }
basket.position.set(8.8, 0, -5); scene.add(basket);

/* ---------- 選手 ---------- */
const LOOKS = [
  { skin: '#f2c29b', hair: '#2a1b14', style: 0, num: 10 },
  { skin: '#eab88f', hair: '#3a2a1d', style: 1, num: 7 },
  { skin: '#f4cba8', hair: '#1c1c1f', style: 2, num: 4 },
  { skin: '#e9b48a', hair: '#5a3b24', style: 3, num: 9 },
  { skin: '#f0bd94', hair: '#241812', style: 1, num: 6 },
  { skin: '#f6d0ae', hair: '#6b4a2e', style: 0, num: 11 },
];
const KITS = {
  home: { shirt: '#ff5a36', shorts: '#f4f4f4', socks: '#ff5a36', shoe: '#1b1b1f', trim: '#ffffff' },
  gk: { shirt: '#f4c20d', shorts: '#222222', socks: '#f4c20d', shoe: '#222222', trim: '#222222' },
  coach: { shirt: '#2e3a52', shorts: '#222a3a', socks: '#222a3a', shoe: '#111111', trim: '#2e3a52' },
};
const COACH_LOOK = { skin: '#e8b48c', hair: '#8a8f9c', style: 0, num: 0 };

function capsule(r, total, mat, sx = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(.001, total - 2 * r), 6, 12), mat);
  m.scale.set(sx, 1, sz); m.castShadow = true; m.receiveShadow = true; return m;
}
function numberTexture(n, kit) {
  return canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = kit.shirt; g.fillRect(0, 0, w, h);
    if (n) { g.fillStyle = kit.trim; g.font = '900 78px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), w / 2, h / 2 + 4); }
  });
}

function makePlayer(look, kit, scale = 1) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);               // 腰（高さは立ち方で決める）
  const skin = std(look.skin, { roughness: .7 }), jersey = std(kit.shirt, { roughness: .85 });
  const shorts = std(kit.shorts, { roughness: .9 }), sock = std(kit.socks), shoeM = std(kit.shoe, { roughness: .5 });
  // 腰
  const hip = new THREE.Mesh(new THREE.CylinderGeometry(.2, .21, .2, 16), shorts); hip.scale.z = .78; hip.castShadow = true; body.add(hip);
  // 体幹（前傾の軸は腰）
  const torso = new THREE.Group(); torso.position.y = .08; body.add(torso);
  const chest = capsule(.2, .56, jersey, 1.08, .74); chest.position.y = .27; torso.add(chest);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(.3, .3), new THREE.MeshStandardMaterial({ map: numberTexture(look.num, kit), roughness: .85 }));
  back.position.set(0, .34, -.155); back.rotation.y = PI; torso.add(back);
  // 頭
  const head = new THREE.Group(); head.position.y = .76; torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.2, 24, 18), skin); skull.castShadow = true; head.add(skull);
  const hairM = std(look.hair, { roughness: .9 });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.212, 24, 14, 0, PI * 2, 0, PI * (look.style === 2 ? .5 : .6)), hairM);
  cap.rotation.x = -.18; cap.castShadow = true; head.add(cap);
  if (look.style === 1) for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(.05, .14, 6), hairM); const a = (i - 2) * .42; s.position.set(Math.sin(a) * .17, .18 + Math.cos(a) * .04, .02); s.rotation.z = -a * .8; head.add(s); }
  if (look.style === 3) { const t = capsule(.09, .3, hairM); t.position.set(0, -.02, -.17); head.add(t); }
  [-.075, .075].forEach(x => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.026, 10, 8), std('#1b1410', { roughness: .3 })); eye.position.set(x, .01, .187); head.add(eye);
    const hi = new THREE.Mesh(new THREE.SphereGeometry(.008, 6, 6), new THREE.MeshBasicMaterial({ color: '#fff' })); hi.position.set(x + .008, .02, .209); head.add(hi);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(.06, .012, .01), hairM); brow.position.set(x, .075, .192); brow.rotation.z = x < 0 ? -.12 : .12; head.add(brow);
  });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(.05, .01, .01), std('#8a4a3a')); mouth.position.set(0, -.07, .193); head.add(mouth);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.02, 8, 6), skin); nose.position.set(0, -.02, .2); head.add(nose);
  // 腕
  const arms = [-1, 1].map(side => {
    const sh = new THREE.Group(); sh.position.set(side * .27, .5, 0); torso.add(sh);
    const up = capsule(.06, .3, jersey); up.position.y = -.14; sh.add(up);
    const el = new THREE.Group(); el.position.y = -.28; sh.add(el);
    const fore = capsule(.05, .28, skin); fore.position.y = -.13; el.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), skin); hand.position.y = -.28; hand.castShadow = true; el.add(hand);
    return { sh, el };
  });
  // 脚
  const legs = [-1, 1].map(side => {
    const hp = new THREE.Group(); hp.position.set(side * .11, -.02, 0); body.add(hp);
    const th = capsule(.085, .44, skin); th.position.y = -.2; hp.add(th);
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(.1, .095, .2, 12), shorts); cover.position.y = -.06; cover.castShadow = true; hp.add(cover);
    const kn = new THREE.Group(); kn.position.y = -.42; hp.add(kn);
    const sh = capsule(.07, .42, skin); sh.position.y = -.2; kn.add(sh);
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(.077, .071, .24, 12), sock); sk.position.y = -.27; sk.castShadow = true; kn.add(sk);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 10), shoeM); shoe.scale.set(.85, .58, 1.55); shoe.position.set(0, -.4, .06); shoe.castShadow = true; kn.add(shoe);
    return { hp, kn };
  });
  root.scale.setScalar(scale * .9);
  scene.add(root);
  root.userData = { body, torso, head, arms, legs };
  return root;
}

// pose は 2D版と同じ意味: th/kn = 太もも前振り・膝曲げ、ar/el = 腕、lean 前傾、crouch 腰の沈み
const DEFAULT = { th1: 0, kn1: 0, th2: 0, kn2: 0, ar1: -.1, el1: .3, ar2: .1, el2: .3, lean: 0, crouch: 0, bob: 0, lift: 0, roll: 0, headTurn: 0 };
function applyPose(root, pose) {
  const p = Object.assign({}, DEFAULT, pose), u = root.userData;
  const set = (leg, th, kn) => { leg.hp.rotation.x = -th; leg.kn.rotation.x = kn; };
  set(u.legs[0], p.th1, p.kn1); set(u.legs[1], p.th2, p.kn2);
  u.arms[0].sh.rotation.x = -p.ar1; u.arms[0].el.rotation.x = -p.el1;
  u.arms[1].sh.rotation.x = -p.ar2; u.arms[1].el.rotation.x = -p.el2;
  u.arms[0].sh.rotation.z = .08; u.arms[1].sh.rotation.z = -.08;
  u.torso.rotation.x = -p.lean * 1.1; u.torso.rotation.z = p.roll;
  u.head.rotation.y = p.headTurn;
  // 足の長さから腰の高さを決め、低い方の足が地面につくようにする
  const drop = (th, kn) => .42 * Math.cos(th) + .42 * Math.cos(th - kn);
  const d = Math.max(drop(p.th1, p.kn1), drop(p.th2, p.kn2));
  u.body.position.y = d + .1 - p.crouch * .02 + p.bob * .02;
  root.position.y = p.lift;
}
function place(root, x, z, yaw) { root.rotation.x = 0; root.rotation.z = 0; root.position.x = x; root.position.z = z; root.rotation.y = yaw; root.visible = true; }

function runPose(ph, speed = 1) {
  const th = Math.sin(ph) * .95;
  return { th1: th, kn1: Math.max(0, Math.cos(ph)) * 1.1, th2: -th, kn2: Math.max(0, -Math.cos(ph)) * 1.1, ar1: -th * .9, el1: 1.0, ar2: th * .9, el2: 1.0, lean: .16 * speed, bob: -Math.abs(Math.cos(ph)) * 1.6 };
}
function kickPose(k, base = {}) {
  const wind = ease(k / .45), swing = ease((k - .45) / .25), follow = ease((k - .7) / .3);
  const th = lerp(lerp(0, -.95, wind), 1.15, swing) - follow * .15;
  const kn = lerp(lerp(0, 1.5, wind), .25, swing);
  return Object.assign({ th2: th, kn2: kn, th1: .1, kn1: .15, ar1: lerp(.5, .9, swing), el1: .5, ar2: -.7 * wind, el2: .6, lean: -.06 + swing * .12, crouch: wind * 1.5 }, base);
}
const stand = (i = 0, t = 0) => ({ ar1: -.12, el1: .3, ar2: .12, el2: .3, bob: Math.sin(t * 2 + i) * .5 });

const players = LOOKS.map((l, i) => makePlayer(l, KITS.home));
const keeper = makePlayer(Object.assign({}, LOOKS[3], { num: 1 }), KITS.gk);
const coachP = makePlayer(COACH_LOOK, KITS.coach, 1.04);
KITS.away = { shirt: '#2f6bff', shorts: '#f4f4f4', socks: '#2f6bff', shoe: '#1b1b1f', trim: '#ffffff' };
const away = [0, 1, 2, 3, 4].map(i => makePlayer(LOOKS[(i + 2) % 6], KITS.away));

// 砂ぼこり
const dustTex = canvasTexture(64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(225,200,150,.7)'); gr.addColorStop(1, 'rgba(225,200,150,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const dust = Array.from({ length: 36 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return s; });

/* ---------- 向きのヘルパー ---------- */
function toWorld(root, lx, ly, lz) {   // 選手の足元を原点にした座標 → ワールド
  const s = Math.sin(root.rotation.y), c = Math.cos(root.rotation.y), k = root.scale.x;
  return new THREE.Vector3(root.position.x + (lx * c + lz * s) * k, root.position.y + ly * k, root.position.z + (-lx * s + lz * c) * k);
}
const FACE_X = PI / 2, FACE_NX = -PI / 2;   // +x / -x 向き

/* ---------- 練習メニュー ---------- */
let camTarget = new THREE.Vector3(), camPos = new THREE.Vector3();
function camera_(pos, look, t, sway = .25) {
  camPos.set(pos[0] + Math.sin(t * .35) * sway, pos[1] + Math.sin(t * .5) * sway * .3, pos[2]);
  camera.position.copy(camPos);
  camera.lookAt(look[0], look[1], look[2]);
}
function hideAll() {
  if (typeof podium !== 'undefined') podium.visible = trophyGold.visible = trophySilver.visible = false;
  if (typeof tape !== 'undefined') { tape.visible = false; tapePoles.forEach(m => (m.visible = false)); }
  [...players, ...away, ...(typeof whites !== 'undefined' ? whites : []), keeper, coachP].forEach(p => (p.visible = false));
  cones.forEach(c => (c.visible = false)); dust.forEach(d => (d.visible = false));
  goal.visible = false; goal.position.x = 8.4; bench.visible = true; basket.visible = true; ball.visible = true;
}
function setCoach(x, z, yaw, t, pose = {}) { place(coachP, x, z, yaw); applyPose(coachP, Object.assign(stand(0, t), pose)); }

let overlay = [];   // 液晶に重ねる文字 {text, x, y, size, color}
const say = () => {};   // 練習中の文字（回数・掛け声）は出さない

const drills = [
  // 0 リフティング
  function lifting(t, tt) {
    camera_([2.9, 1.5, 4.7], [0, 1.0, 0], t, .15);
    const per = .72, k = tt / per, n = Math.floor(k), u = k - n, right = n % 2 === 0;
    const lift = Math.sin(clamp(u < .2 ? u / .2 : 1 - (u - .2) / .8) * PI / 2);
    const main = players[0], pose = Object.assign(stand(0, t), { ar1: .6, el1: .4, ar2: -.5, el2: .5, lean: -.04 });
    const legPose = { th: 1.0 * lift, kn: 1.15 * lift };
    if (right) { pose.th2 = legPose.th; pose.kn2 = legPose.kn; } else { pose.th1 = legPose.th; pose.kn1 = legPose.kn; }
    place(main, 0, 0, .35); applyPose(main, pose);
    const h = 4 * u * (1 - u) * 1.05;
    ball.position.copy(toWorld(main, right ? .12 : -.12, .5 + h * .9, .6 + lift * .05));
    ball.rotation.x = t * 6; ball.rotation.z = t * 3;
    say(`${n % 40 + 1}回`, 150, 40, 15);
    place(players[3], -3.8, -3.6, .5); applyPose(players[3], Object.assign(stand(1, t), { crouch: 5, lean: .5, ar1: .1, ar2: .35, el1: .2, el2: .4 }));
    place(players[4], 4.2, -2.4, -.7); applyPose(players[4], Object.assign(stand(2, t), { ar2: .9 + Math.sin(t * 3) * .1, el2: 0, ar1: .3, el1: .6 }));
    setCoach(2.6, -1.2, -.9, t);
  },

  // 1 パス練習
  function passing(t, tt) {
    camera_([0, 1.9, 10.5], [0, 1.0, 0], t, .3);
    const per = 1.7, k = tt / per, n = Math.floor(k), u = k - n, fromA = n % 2 === 0;
    const A = players[1], B = players[2];
    const kick = clamp(u / .22), recv = clamp((u - .62) / .38);
    const poseFor = (isKicker, isReceiver) => isKicker ? kickPose(kick, { ar1: .5 })
      : isReceiver ? Object.assign(stand(0, t), { th2: .55 * Math.sin(recv * PI), kn2: .2, lean: .06, ar1: .7, ar2: -.5, el1: .3, el2: .3 }) : stand(1, t);
    place(A, -4.2, 0, FACE_X); applyPose(A, poseFor(fromA && u < .3, !fromA && u > .55));
    place(B, 4.2, 0, FACE_NX); applyPose(B, poseFor(!fromA && u < .3, fromA && u > .55));
    const sx = fromA ? -3.5 : 3.5, ex = fromA ? 3.5 : -3.5, roll = ease((u - .08) / .62);
    ball.position.set(lerp(sx, ex, roll), .11 + Math.abs(Math.sin(roll * PI * 3)) * .22 * (1 - roll * .7), .1);
    ball.rotation.z = -roll * 14 * (fromA ? 1 : -1);
    const c = [[0, -2.2], [-1.6, 1.1], [1.6, 1.1]]; c.forEach(([x, z], i) => { cones[i].position.set(x, 0, z); cones[i].visible = true; });
    const u2 = (t * .55) % 1, from2 = Math.floor(t * .55) % 2 === 0;
    place(players[4], -2.6, -5, FACE_X); applyPose(players[4], from2 && u2 < .2 ? kickPose(u2 / .2) : stand(2, t));
    place(players[5], 2.6, -5, FACE_NX); applyPose(players[5], stand(3, t));
    const b2 = makeBallPool(); b2.position.set(lerp(-2, 2, from2 ? u2 : 1 - u2), .11, -5.1); b2.rotation.z = t * 8;
    setCoach(7, 2, -1.2, t, { ar2: .8 + Math.sin(t * 2) * .15, el2: -.2 });
  },

  // 2 シュート練習
  function shooting(t, tt) {
    goal.visible = true; basket.visible = false;
    camera_([2.4, 2.5, 12.2], [2.6, 1.1, 0], t, .2);
    const run = clamp(tt / 2.3), kk = clamp((tt - 2.3) / .5), fly = clamp((tt - 2.7) / .85);
    const x = lerp(-4.6, 1.2, ease(run) * .6 + run * .4);
    const sh = players[0], phase = tt * 11;
    let pose;
    if (tt < 2.3) pose = runPose(phase, 1);
    else if (tt < 3.1) pose = kickPose(kk);
    else if (tt < 5.2) pose = Object.assign(stand(0, t), { ar1: -.9 - Math.sin(tt * 6) * .1, ar2: .9, el1: -.2, el2: -.3, lean: -.1 });
    else pose = runPose(phase * .5, .3);
    place(sh, x, 0, FACE_X); applyPose(sh, pose);
    const net = goal.getObjectByName('net');
    const shake = tt > 3.45 && tt < 4.5 ? Math.sin(tt * 40) * .15 * (1 - (tt - 3.45) / 1.05) : 0;
    goal.children.forEach(c => { if (c !== net && c.material === net.material) c.position.x += 0; });
    net.position.x = 1.2 + shake;
    if (tt < 2.3) ball.position.set(x + .85, .11 + Math.abs(Math.sin(phase * .5)) * .1, .1);
    else if (tt < 2.7) ball.position.set(x + .7, .11, .1);
    else if (tt < 3.55) { ball.position.set(lerp(x + .7, 9.4, fly), lerp(.11, 1.05, fly) + Math.sin(fly * PI) * .9, lerp(.1, -1.0, fly)); ball.rotation.z = -tt * 18; }
    else if (tt < 5.5) { const rb = clamp((tt - 3.55) / 1.4); ball.position.set(lerp(9.4, 8.9, rb), lerp(1.05, .11, ease(Math.min(1, rb * 1.8))), -1.0); }
    else ball.position.set(x + .7, .11, .1);
    const dive = ease((tt - 2.85) / .55);
    const kp = tt < 2.85 ? Object.assign(stand(0, t), { crouch: 4, ar1: .6, ar2: .6, el1: .5, el2: .5, lean: .15 })
      : Object.assign(stand(0, t), { ar1: 1.6, ar2: 1.7, el1: .1, el2: .1, lean: .3, th1: -.5, th2: .4, roll: dive * .9, lift: dive * .35 });
    place(keeper, 7.6 - dive * .1, dive * 1.0, FACE_NX); applyPose(keeper, kp);
    keeper.rotation.x = 0; keeper.rotation.z = -dive * .9;
    if (tt > 3.5 && tt < 4.7) say('ナイスシュート！', 180, 38, 17);
    [0, 1, 2].forEach(i => { const p = players[i + 3]; place(p, -2.4 - i * 1.3, 4.2 - i * .1, FACE_X); applyPose(p, Object.assign(stand(i, t), { ar1: .15, ar2: -.1 })); });
  },

  // 3 ダッシュ
  function dash(t, tt) {
    const start = .55, whistle = tt < .5;
    const lanes = [-2.4, -1.2, 0, 1.2, 2.4], speeds = [6.4, 6.9, 7.4, 6.6, 7.0];
    let mean = 0;
    lanes.forEach((z, i) => {
      const lt = Math.max(0, tt - start - i * .06), p = players[i];
      const x = -7 + lt * speeds[i] * (1 + Math.min(1, lt / 1.2) * .35);
      const pose = lt > 0 ? runPose(lt * (13 + i * .6), 1.1) : Object.assign(stand(i, t), { crouch: 6, lean: .55, th1: .5, th2: -.45, kn1: .6, kn2: .9, ar1: .9, ar2: -.8, el1: .2, el2: .3 });
      place(p, lt > 0 ? x : -7, z, FACE_X); applyPose(p, pose); mean += lt > 0 ? x : -7;
      if (lt > 0) for (let k = 0; k < 2; k++) {
        const d = dust[i * 7 + k], age = (lt * 5 + k * .5 + i * .13) % 1;
        d.visible = true; d.position.set(x - .5 - age * .9, .15 + age * .5, z + (k - .5) * .2); d.scale.setScalar(.5 + age * 1.4); d.material.opacity = (1 - age) * .8;
      }
    });
    mean /= 5;
    camera_([mean * .55 - 1.5, 2.1, 11.5], [mean * .75 + 1.2, 1.0, 0], t, .12);
    setCoach(3.5, -4.2, -.6, t, whistle ? { ar2: 1.8, el2: 0 } : { ar2: .2 });
    if (whistle) say('ピッ！', 270, 36, 20, '#fff');
  },

  // 4 コーンドリブル
  function coneDrill(t, tt) {
    camera_([0, 2.4, 9.6], [0, .9, 0], t, .25);
    [-4.5, -2.7, -.9, .9, 2.7, 4.5].forEach((x, i) => { cones[i].position.set(x, 0, 0); cones[i].visible = true; });
    const run = clamp((tt - .4) / 5.2), x = lerp(-6.5, 6.5, run), moving = tt > .4 && tt < 5.6;
    const wz = Math.sin(((x + 4.5) / 1.8) * PI) * .8, vz = Math.cos(((x + 4.5) / 1.8) * PI) * .8 * PI / 1.8;
    const yaw = Math.atan2(1, vz), p = players[0], ph = tt * 12;
    const pose = moving ? Object.assign(runPose(ph, .7), { roll: -vz * .08 }) : Object.assign(stand(0, t), { lean: .1 });
    place(p, x, moving ? wz : 0, moving ? yaw : FACE_X); applyPose(p, pose);
    const fwd = new THREE.Vector3(Math.sin(p.rotation.y), 0, Math.cos(p.rotation.y));
    ball.position.set(x + fwd.x * .85 + (moving ? Math.sin(ph * 2) * .1 : 0), .11, (moving ? wz : 0) + fwd.z * .85); ball.rotation.z = -ph * .5;
    place(players[5], -6.2, 2.6, FACE_X); applyPose(players[5], Object.assign(stand(5, t), { crouch: 3, ar1: .1 }));
    place(players[2], -5.2, 3.4, FACE_X); applyPose(players[2], Object.assign(stand(2, t), { crouch: 3, ar1: .1 }));
    setCoach(5.6, -2.4, -.9, t, { ar2: 1.2, el2: -.3 });
    if (tt > 5.7) say('もう一本！', 180, 38, 17, '#fff');
  },
];

let spare = [];
function makeBallPool() { if (!spare[0]) { spare[0] = makeBall(); scene.add(spare[0]); } spare[0].visible = true; return spare[0]; }

/* ---------- 液晶へ描く ---------- */
function text(g, str, x, y, size, color, align = 'center') {
  g.font = `900 ${size}px -apple-system, "Hiragino Sans", sans-serif`; g.textAlign = align; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = Math.max(3, size / 4); g.strokeStyle = 'rgba(0,0,0,.7)';
  g.strokeText(str, x, y); g.fillStyle = color; g.fillText(str, x, y);
}

function draw(g, t, start) {
  t = Math.max(0, t);
  const idx = start % drills.length, tt = t % DRILL_SECONDS;   // レバーを回すまで同じ練習を繰り返す
  setEnv('practice', false); sun.position.set(9, 7, 7); sun.target.position.set(0, 0, 0);
  overlay = []; hideAll(); spare.forEach(b => (b.visible = false));
  drills[idx](t, tt);
  renderer.render(scene, camera);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(renderer.domElement, 0, 0, g.canvas.width, g.canvas.height);
  g.restore();
  // 周辺を少し暗く、夕日側に暖かい光
  const vg = g.createRadialGradient(W / 2, H * .55, H * .35, W / 2, H * .55, W * .62);
  vg.addColorStop(0, 'rgba(10,6,30,0)'); vg.addColorStop(1, 'rgba(10,6,30,.42)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  overlay.forEach(o => text(g, o.text, o.x, o.y, o.size, o.color));
  g.textBaseline = 'alphabetic';
}


/* ================= 試合の攻防（3D） ================= */
// 昼=夕方の都大会、夜=照明つきの全国大会。攻め/守りはユニフォームの色で見せる。
const skyNight = new THREE.Mesh(
  new THREE.SphereGeometry(190, 32, 16),
  new THREE.MeshBasicMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false,
    map: canvasTexture(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#04061c'); gr.addColorStop(.45, '#0c1442'); gr.addColorStop(.5, '#27306a'); gr.addColorStop(1, '#10163a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${.3 + rnd(i) * .6})`; g.fillRect(rnd(i + 2) * w, rnd(i + 5) * h * .44, 1.4, 1.4); }
    }),
  }),
);
skyNight.visible = false; scene.add(skyNight);

const crowdTex = canvasTexture(512, 128, (g, w, h) => {
  g.fillStyle = '#1b1a33'; g.fillRect(0, 0, w, h);
  const cols = ['#ff5a36', '#2f6bff', '#ffd84d', '#ffffff', '#58d68d', '#d86ad5'];
  for (let r = 0; r < 12; r++) for (let c = 0; c < 64; c++) {
    const i = r * 64 + c; g.fillStyle = cols[(rnd(i) * cols.length) | 0];
    g.beginPath(); g.arc(c * 8 + 4 + (r % 2) * 3, r * 10 + 8, 3, 0, 7); g.fill();
    g.fillStyle = '#e2b79a'; g.beginPath(); g.arc(c * 8 + 4 + (r % 2) * 3, r * 10 + 3, 2, 0, 7); g.fill();
  }
});
const stand_ = new THREE.Mesh(new THREE.PlaneGeometry(70, 9), new THREE.MeshStandardMaterial({ map: crowdTex, emissiveMap: crowdTex, emissive: '#ffffff', emissiveIntensity: .55, roughness: 1 }));
stand_.position.set(2, 4.2, -14); stand_.rotation.x = -.28; scene.add(stand_);
const wall_ = new THREE.Mesh(new THREE.BoxGeometry(70, 1.1, .3), std('#2a2a46')); wall_.position.set(2, .55, -11.2); scene.add(wall_);
const lamps = [-9, 14].map(x => {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .15, 12, 8), std('#555a70')); pole.position.y = 6;
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, .3), new THREE.MeshBasicMaterial({ color: '#fffbe0', fog: false }));
  head.position.y = 12.4; g.add(pole, head); g.position.set(x, 0, -9.6);
  const pl = new THREE.PointLight('#fff1c8', 0, 40, 1.4); pl.position.set(0, 11, 3); g.add(pl); g.userData.pl = pl;
  scene.add(g); return g;
});
stand_.visible = wall_.visible = false; lamps.forEach(l => (l.visible = false));

function setEnv(mode, night) {
  const prac = mode === 'practice';
  school.visible = fence.visible = prac; scenery.forEach(s => (s.visible = prac));
  stand_.visible = wall_.visible = !prac; lamps.forEach(l => (l.visible = !prac && night));
  sky.visible = !night; skyNight.visible = !!night;
  scene.fog.color.set(night ? '#10163a' : '#f0a070'); scene.fog.near = prac ? 28 : 40; scene.fog.far = prac ? 95 : 120;
  sun.color.set(night ? '#c8d8ff' : '#ffb878'); sun.intensity = night ? 1.5 : 3.1;
  hemi.intensity = night ? .85 : 1.1; hemi.color.set(night ? '#6a78c8' : '#a99bd8');
  lamps.forEach(l => (l.userData.pl.intensity = !prac && night ? 120 : 0));
  renderer.toneMappingExposure = night ? 1.2 : 1.05;
}

const goalWorldX = 14;
function drawMatch(g, t, p) {
  t = Math.max(0, t);
  const night = !!p.night, atk = p.kind === 'attack';
  setEnv('match', night); hideAll(); spare.forEach(b => (b.visible = false));
  bench.visible = basket.visible = false;
  goal.visible = true; goal.position.set(goalWorldX, 0, 0);
  const foeSet = p.foes || away;
  const A = atk ? players : foeSet, D = atk ? foeSet : players;
  const scoreIt = p.scoreIt === true, save = scoreIt ? false : !p.alt;
  const tm = Math.min(t, 1.9);   // 流れが終わったら選手は止まる（動き続けない）
  const ten = p.tension || 0, rt = p.rt === undefined ? t : p.rt, hold = !!p.hold && t >= 1.0 && t < 1.05;   // hold: シュート直前にためる間
  const P0 = [-5, 1.8], P1 = [.5, -2.6], P2 = [7.5, 1.4];
  const runs = [[P0, [P0[0] + 3.5, P0[1] - .6]], [[P1[0] - 4, P1[1]], P1], [[P2[0] - 5, P2[1]], P2]];
  const at = [0, 1, 2].map(i => {
    const k = clamp(tm / 1.0), x = lerp(runs[i][0][0], runs[i][1][0], k) + (tm > 1.0 ? (i === 2 ? clamp((tm - 1.0) / .3) * .8 : (tm - 1.0) * .8) : 0);
    return [x, lerp(runs[i][0][1], runs[i][1][1], k)];
  });
  const kickT = [.05, .5, 1.05];
  [0, 1, 2].forEach(i => {
    const pl = A[i], kt = (t - kickT[i]) / .45;
    if (hold) { place(pl, at[i][0], at[i][1], FACE_X); applyPose(pl, Object.assign(stand(i, rt), { crouch: 2 + Math.sin(rt * 3 + i) * 1.2, lean: .06 })); return; }
    const running = i < 2 ? t < kickT[i] + .45 || t > 3 : t < 1.45;
    const pose = kt >= 0 && kt < 1 ? kickPose(kt) : (i < 2 ? (t < kickT[i] ? runPose(t * 13 + i * 1.7, .9) : Object.assign(stand(i, t), { lean: .05 })) : (running ? runPose(t * 13 + i * 1.7, .9) : Object.assign(stand(i, t), { lean: .05 })));
    place(pl, at[i][0], at[i][1], FACE_X);
    applyPose(pl, scoreIt && t > 1.8 ? Object.assign(stand(i, t), { ar1: 2.7, ar2: 2.7, el1: .2, el2: .2, lift: Math.abs(Math.sin(t * 7 + i * 1.3)) * .3 }) : pose);
  });
  [[2.5, .8], [5.5, -.9]].forEach(([x0, z0], i) => {
    const pl = D[i], x = lerp(x0, x0 - 3.2, clamp(tm / 1.2)), z = z0 + (tm < 1.6 ? Math.sin(tm * 2 + i) * .5 : Math.sin(1.6 * 2 + i) * .5);
    place(pl, x, z, FACE_NX); applyPose(pl, hold ? Object.assign(stand(i, rt), { lean: .2, crouch: 3 + Math.sin(rt * 2.5 + i) * 1.5 }) : t < 1.6 ? runPose(t * 12 + i * 2, .9) : (scoreIt && t > 1.8 ? Object.assign(stand(i, t), { lean: .3, crouch: 4, ar1: .05, ar2: .05 }) : stand(i, t)));
  });
  const dive = ease((t - 1.45) / .35);
  const kpose = t < 1.45 ? Object.assign(stand(0, t), { crouch: 4, ar1: .6, ar2: .6, el1: .5, el2: .5, lean: .15 })
    : Object.assign(stand(0, t), { ar1: 1.6, ar2: 1.7, el1: .1, el2: .1, lean: .3, th1: save ? -.5 : 0, th2: save ? .4 : 0 });
  place(keeper, goalWorldX - .8, dive * (save ? .9 : -1.3) + (dive === 0 ? Math.sin(rt * 2.6) * .55 * ten : 0), FACE_NX); applyPose(keeper, kpose);
  keeper.rotation.z = -dive * .85 * (save ? 1 : -1); keeper.position.y = dive * .3;
  const pa = [at[0][0] + .8, at[0][1]], pb = [at[1][0] + .8, at[1][1]], pc = [at[2][0] + .8, at[2][1]];
  let bp;
  if (t < .12) bp = [pa[0], .11, pa[1]];
  else if (t < .5) { const u = clamp((t - .12) / .38); bp = [lerp(pa[0], pb[0], u), .11 + Math.sin(u * PI) * .15, lerp(pa[1], pb[1], u)]; }
  else if (t < 1.1) { const u = clamp((t - .57) / .43); bp = [lerp(pb[0], pc[0], u), .11 + Math.sin(u * PI) * .12, lerp(pb[1], pc[1], u)]; }
  else if (t < 1.3) bp = [pc[0], .11, pc[1]];
  else if (t < 1.7) {
    const u = (t - 1.3) / .4, tz = save ? .5 : scoreIt ? 1.7 : 2.9, ty = save ? 1.3 : 1.7;
    bp = [lerp(pc[0], goalWorldX - .5, u), lerp(.11, ty, u) + Math.sin(u * PI) * .5, lerp(pc[1], tz, u)];
  } else {
    const u = clamp((t - 1.7) / 1.0);
    bp = save ? [goalWorldX - 1.6 - u * 2.4, Math.max(.11, 1.3 + Math.sin(u * PI) * 1.2 - u * 1.2), .5 + u * 1.2]
      : scoreIt ? [goalWorldX - .1 + u * .5, Math.max(.11, 1.7 - u * 1.6 + Math.sin(u * PI * 3) * (1 - u) * .1), 1.7]
      : [goalWorldX - .5 + u * 4, Math.max(.11, 1.7 - u * 1.6), 2.9 + u * 1.5];
  }
  ball.position.set(bp[0], bp[1], bp[2]); ball.rotation.z = -t * 14;
  const fx = Math.max(-2, Math.min(10.5, bp[0] * .65 + 1.2));
  camera.position.set(fx - 1 + ten * 1.0 + Math.sin(rt * .6) * .15, 3.1 - ten * 1.2 + Math.sin(rt * 13) * .012 * ten, 11.6 - ten * 3.8);
  camera.lookAt(fx + 1.4 + ten * 1.6, .7 + ten * .5, 0);
  sun.position.set(fx + 9, 7, 7); sun.target.position.set(fx, 0, 0);
  renderer.render(scene, camera);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(renderer.domElement, 0, 0, g.canvas.width, g.canvas.height);
  g.restore();
  const vg = g.createRadialGradient(W / 2, H * .55, H * .35, W / 2, H * .55, W * .62);
  vg.addColorStop(0, 'rgba(10,6,30,0)'); vg.addColorStop(1, 'rgba(10,6,30,.42)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  if (t > 1.85 && !p.quiet) text(g, atk ? (save ? 'キーパー弾いた！' : 'おしい！') : (save ? 'ナイスセーブ！' : '体を張って守る！'), W / 2, 52, 22, '#ffd84d');
  g.textBaseline = 'alphabetic';
}

/* ================= ゴール演出（3D） ================= */
function confetti2d(g, t, n) {
  const colors = ['#ff5a36', '#ffd84d', '#fff', '#3ad6ff', '#ff6ad5'];
  for (let i = 0; i < n; i++) {
    const x = (i * 83 + Math.sin(t * 2 + i) * 18) % W, y = (i * 47 + t * (40 + i % 5 * 14)) % H;
    g.save(); g.translate(x, y); g.rotate(t * 3 + i); g.fillStyle = colors[i % 5]; g.fillRect(-3, -2, 6, 4); g.restore();
  }
}
function drawGoal(g, t, p) {
  t = Math.max(0, t);
  const night = !!p.night, us = !!p.us;
  setEnv('match', night); hideAll(); spare.forEach(b => (b.visible = false));
  bench.visible = basket.visible = false;
  goal.visible = true; goal.position.set(goalWorldX, 0, 0);
  const T = us ? players : away, O = us ? away : players;   // T=得点した側
  const hit = .55;
  // シュート役: 助走→キック→喜びのダッシュ
  const sh = T[0], k = clamp(t / .5);
  const sx = lerp(7, 9.2, k), after = clamp((t - hit) / 1.4);
  let pose;
  if (t < .5) pose = kickPose(k);
  else {
    const ph = t * 13;
    pose = Object.assign(runPose(ph, .8), { ar1: 2.7 + Math.sin(ph) * .2, ar2: 2.7 - Math.sin(ph) * .2, el1: .2, el2: .2, lift: 0 });
    if (after > .7) Object.assign(pose, { th1: 0, th2: 0, kn1: 0, kn2: 0, lift: Math.abs(Math.sin(t * 7)) * .25 });
  }
  const shx = t < .5 ? sx : lerp(9.2, 11.4, ease(after * 1.3)), shz = t < .5 ? 0 : lerp(0, 3.2, ease(after * 1.3));
  place(sh, shx, shz, t < .5 ? FACE_X : lerp(FACE_X, .2, ease(after * 1.6))); applyPose(sh, pose);
  // 仲間が駆け寄って喜ぶ
  [1, 2].forEach(i => {
    const u = ease((t - hit - .1 * i) / 1.2), pl = T[i];
    const run = u > 0 && u < 1, ph = t * 12 + i;
    place(pl, lerp(4 + i * 1.5, 10.6 + i * .7, u), lerp(-2.5 + i * 1.5, 2.2 + i * .9, u), lerp(FACE_X, .6, u));
    applyPose(pl, t < hit ? stand(i, t) : run ? Object.assign(runPose(ph, .7), { ar1: 2.6, ar2: 2.6, el1: .2, el2: .2 })
      : Object.assign(stand(i, t), { ar1: 2.7, ar2: 2.7, el1: .2, el2: .2, lift: Math.abs(Math.sin(t * 7 + i * 1.4)) * .3 }));
  });
  // 相手: 肩を落とす
  O.slice(0, 2).forEach((pl, i) => {
    place(pl, 10.5 + i * 1.6, -1.6 + i * 2.8, FACE_X + 2.6 - i);
    applyPose(pl, t < hit ? stand(i, t) : Object.assign(stand(i, t), { lean: .35, crouch: 5, ar1: .05, ar2: .05, el1: .1, el2: .1 }));
  });
  // キーパー: 逆に跳んで届かない
  const dive = ease((t - .45) / .35), lx = us ? -1 : -1;
  place(keeper, goalWorldX - .8, dive * 1.1 * lx, FACE_NX);
  applyPose(keeper, Object.assign(stand(0, t), { ar1: 1.7, ar2: 1.6, el1: .1, el2: .1, lean: .3, th1: -.4, th2: .3 }));
  keeper.rotation.z = -dive * .85 * lx; keeper.position.y = dive * .3 - (t > .9 ? ease((t - .9) / .3) * .25 : 0);
  // ボール: ゴール右上のすみへ。ネットに入ったら落ちる
  const u = clamp((t - .35) / (hit - .35 + .0001));
  let bp;
  if (t < .35) bp = [9.2 + .8, .11, 0];
  else if (t < hit + .1) bp = [lerp(10, goalWorldX + .6, u), lerp(.11, 1.9, u) + Math.sin(u * PI) * .3, lerp(0, 1.5, u)];
  else { const d = clamp((t - hit - .1) / .6); bp = [goalWorldX + .6 + d * .5 - d * d * .2, Math.max(.11, 1.9 - d * 1.8 + Math.sin(d * PI * 3) * (1 - d) * .15), 1.5 + d * .1]; }
  ball.position.set(bp[0], bp[1], bp[2]); ball.rotation.z = -t * 20;
  // ネットの揺れ（衝撃のあと減衰）
  const net = goal.getObjectByName('net');
  net.position.x = 1.2 + (t > hit ? Math.sin((t - hit) * 38) * .22 * Math.max(0, 1 - (t - hit) / 1.1) : 0);
  // カメラ: ゴールへ寄り、得点後に少し引いて喜びを映す
  const zoom = ease(t / hit), back = ease((t - hit) / .9);
  camera.position.set(lerp(lerp(7, 9.4, zoom), 8.2, back), lerp(lerp(2.4, 1.9, zoom), 2.4, back), lerp(lerp(10, 7.2, zoom), 9.6, back));
  camera.position.x += Math.sin(t * .8) * .1;
  camera.lookAt(lerp(12, 12.4, back), 1.1, lerp(.3, 1.2, back));
  const shake = t > hit && t < hit + .4 ? Math.sin(t * 90) * .05 * (1 - (t - hit) / .4) : 0;
  camera.position.y += shake;
  sun.position.set(12 + 9, 7, 7); sun.target.position.set(12, 0, 0);
  renderer.render(scene, camera);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(renderer.domElement, 0, 0, g.canvas.width, g.canvas.height);
  g.restore();
  const vg = g.createRadialGradient(W / 2, H * .55, H * .35, W / 2, H * .55, W * .62);
  vg.addColorStop(0, 'rgba(10,6,30,0)'); vg.addColorStop(1, 'rgba(10,6,30,.42)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  if (t > hit && t < hit + .12) { g.fillStyle = `rgba(255,255,255,${(1 - (t - hit) / .12) * .7})`; g.fillRect(0, 0, W, H); }
  if (t > hit) {
    const s = 34 + Math.sin(clamp((t - hit) * 4) * PI) * 16;
    if (us) { confetti2d(g, t, 45); text(g, p.ace ? 'エースが決めた！！' : 'ゴーーール！！', W / 2, 62, p.ace ? s - 6 : s, '#ffd84d'); }
    else text(g, '失点…', W / 2, 62, 30, '#9fc0ff');
  }
  g.textBaseline = 'alphabetic';
}

/* ================= PK戦（3D） ================= */
// 蹴る人の後ろから見る。phase 'ready'=蹴る前の緊張、'result'=蹴って結果。
function drawPK(g, t, p) {
  t = Math.max(0, t);
  const night = !!p.night, result = p.phase === 'result', scored = !!p.scored;
  setEnv('match', night); hideAll(); spare.forEach(b => (b.visible = false));
  bench.visible = basket.visible = false;
  goal.visible = true; goal.position.set(goalWorldX, 0, 0);
  const spotX = 3, sh = players[0];
  const KT = .25;                                 // 蹴る瞬間
  const kk = clamp((t - KT + .25) / .5);
  // 蹴る人
  let pose, shx = spotX - .75, shz = 0, yaw = FACE_X;
  if (!result) pose = Object.assign(stand(0, t), { ar1: .3, ar2: -.3, el1: .5, el2: .5, lean: .05 + Math.sin(t * 1.5) * .02 });
  else if (t < KT + .3) { shx = lerp(spotX - 1.6, spotX - .5, clamp(t / KT)); pose = kickPose(clamp((t + .2) / .5)); }
  else if (scored) {
    const u = clamp((t - KT - .3) / 1.0);
    shx = lerp(spotX - .5, spotX + 1, ease(u)); shz = lerp(0, -.8, ease(u));
    yaw = lerp(FACE_X, FACE_NX + .5, ease(u * 1.5));
    pose = Object.assign(stand(0, t), { ar1: 2.7, ar2: 2.7, el1: .2, el2: .2, lift: u > .6 ? Math.abs(Math.sin(t * 7)) * .25 : 0 });
  } else { shx = spotX - .5; pose = Object.assign(stand(0, t), { lean: .4, crouch: 5, ar1: .05, ar2: .05, el1: .3, el2: .3 }); }
  place(sh, shx, shz, yaw); applyPose(sh, pose);
  // キーパー
  const dive = result ? ease((t - KT) / .35) : 0, dir = scored ? -1 : 1;
  const sway = result ? 0 : Math.sin(t * 2.2) * .7;
  place(keeper, goalWorldX - .5, result ? dive * 1.4 * dir : sway, FACE_NX);
  applyPose(keeper, result ? Object.assign(stand(0, t), { ar1: 1.7, ar2: 1.7, el1: .1, el2: .1, lean: .25, th1: -.4, th2: .3 }) : Object.assign(stand(0, t), { crouch: 4, ar1: .8, ar2: .8, el1: .5, el2: .5, lean: .15, th1: Math.sin(t * 4) * .15, th2: -Math.sin(t * 4) * .15 }));
  if (result) { keeper.rotation.z = -dive * .9 * dir * -1; keeper.position.y = dive * .35; }
  // ボール
  let bp = [spotX, .11, 0];
  if (result && t >= KT) {
    const u = clamp((t - KT) / .38);
    const tz = scored ? 1.8 : 1.15, ty = scored ? 1.7 : 1.1;
    if (u < 1) bp = [lerp(spotX, goalWorldX - .6, u), lerp(.11, ty, u) + Math.sin(u * PI) * .35, lerp(0, tz, u)];
    else {
      const d = clamp((t - KT - .38) / .6);
      bp = scored ? [goalWorldX - .1 + d * .5, Math.max(.11, ty - d * 1.6 + Math.sin(d * PI * 3) * (1 - d) * .12), tz]
        : [goalWorldX - .6 - d * 3.2, Math.max(.11, ty + Math.sin(d * PI) * 1.1 - d * 1.0), tz - d * 1.5];
    }
  }
  ball.position.set(bp[0], bp[1], bp[2]); ball.rotation.z = -t * 18;
  // ネット
  const net = goal.getObjectByName('net'), tn = t - KT - .38;
  net.position.x = 1.2 + (result && scored && tn > 0 ? Math.sin(tn * 38) * .22 * Math.max(0, 1 - tn / 1.1) : 0);
  // カメラ（蹴る人の後ろ、ゆっくり寄る）。得点で少し寄って揺れる
  const push = result ? .6 + ease(t / 1.2) * .8 : Math.min(.6, t * .08);
  camera.position.set(-4.6 + push, 2.1, .5 + Math.sin(t * .5) * .1);
  camera.lookAt(goalWorldX - .5, 1.15, 0);
  if (result && scored && tn > 0 && tn < .4) camera.position.y += Math.sin(t * 90) * .04 * (1 - tn / .4);
  sun.position.set(12 + 9, 7, 7); sun.target.position.set(12, 0, 0);
  renderer.render(scene, camera);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(renderer.domElement, 0, 0, g.canvas.width, g.canvas.height);
  g.restore();
  const vg = g.createRadialGradient(W / 2, H * .55, H * .35, W / 2, H * .55, W * .62);
  vg.addColorStop(0, 'rgba(10,6,30,0)'); vg.addColorStop(1, 'rgba(10,6,30,.5)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  if (result && t > .7) {
    if (scored) confetti2d(g, t, 30);
    text(g, scored ? 'ゴール！！' : '止められた…', W / 2, 64, 28, scored ? '#ffd84d' : '#9fc0ff');
  }
  if (result && t > 1.4) text(g, `相手のキックは… ${p.theirs ? '決まった' : '外れた！'}`, W / 2, 190, 16, p.theirs ? '#9fc0ff' : '#ffd84d');
  g.textBaseline = 'alphabetic';
}

/* ================= カットイン（3D） ================= */
// エースがこちらへ駆けてきて、顔のアップ。金色の光の筋と文字つき。
function drawCutin(g, t, p) {
  t = Math.max(0, t);
  setEnv('match', true); hideAll(); spare.forEach(b => (b.visible = false));
  bench.visible = basket.visible = false; stand_.visible = wall_.visible = false; lamps.forEach(l => (l.visible = false));
  ball.visible = false;
  const ace = players[0];
  const run = clamp(t / .9), zp = lerp(-7, 1.2, ease(run));
  const pose = run < 1 ? runPose(t * 14, 1) : Object.assign(stand(0, t), { ar1: .3, ar2: .3, el1: .4, el2: .4, lean: -.08 });
  place(ace, 0, zp, 0); applyPose(ace, pose);
  const push = ease((t - .9) / .7);
  camera.position.set(lerp(-.3, 1.0, push), lerp(1.0, 1.6, push), lerp(6.5, 3.6, push));
  camera.lookAt(lerp(0, .75, push), lerp(1.0, 1.5, push), 0);
  sun.color.set('#ffd27a'); sun.intensity = 3.6; sun.position.set(1.5, 1.8, 9); sun.target.position.set(0, 1.2, 0);
  hemi.intensity = 1.1;
  renderer.render(scene, camera);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(renderer.domElement, 0, 0, g.canvas.width, g.canvas.height);
  g.restore();
  // 暗くして、金色の光の筋
  const vg = g.createRadialGradient(W * .3, H * .5, 20, W * .3, H * .5, W * .75);
  vg.addColorStop(0, 'rgba(60,10,70,.05)'); vg.addColorStop(1, 'rgba(14,2,30,.78)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W * .3, H * .5); g.rotate(t * .5); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,200,70,.10)';
  for (let i = 0; i < 14; i++) { g.rotate(PI / 7); g.beginPath(); g.moveTo(0, 0); g.lineTo(380, -22); g.lineTo(380, 22); g.fill(); }
  g.restore();
  // 走ってくる間のスピード線
  if (t < .9) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 14; i++) { const y = (i * 37 + t * 600) % H, x = (i * 91) % W; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 30 + i % 4 * 12); g.stroke(); } }
  if (t > .85 && t < 1.0) { g.fillStyle = `rgba(255,255,255,${(1 - (t - .85) / .15) * .8})`; g.fillRect(0, 0, W, H); }
  // 文字（右から斜めに入る）
  const s = ease((t - .6) / .35);
  if (s > 0) {
    g.save(); g.translate(W - 98 + (1 - s) * 200, 92); g.rotate(-.06); g.globalAlpha = s;
    text(g, p.title, 0, 0, 25, '#ffd84d');
    if (p.sub) text(g, p.sub, 0, 40, 17, '#ffffff');
    g.restore();
  }
  g.textBaseline = 'alphabetic';
}

/* ================= REG / BIG の表彰（3D） ================= */
function makeTrophy(color, emissive) {
  const grp = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: .45, metalness: .35, roughness: .28 });
  const pts = [[.0, 0], [.34, 0], [.34, .08], [.2, .14], [.1, .22], [.07, .5], [.12, .56], [.2, .66], [.34, .98], [.4, 1.2], [.38, 1.36], [.0, 1.36]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), m); body.castShadow = true; grp.add(body);
  [-1, 1].forEach(s => { const h = new THREE.Mesh(new THREE.TorusGeometry(.22, .035, 8, 20, PI), m); h.position.set(s * .42, 1.0, 0); h.rotation.z = s > 0 ? -PI / 2 : PI / 2; h.rotation.y = 0; grp.add(h); });
  const ballTop = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 12), new THREE.MeshStandardMaterial({ map: ballTexture, roughness: .45 })); ballTop.position.y = 1.55; grp.add(ballTop);
  scene.add(grp); return grp;
}
const trophyGold = makeTrophy('#ffd23a', '#a06a00'), trophySilver = makeTrophy('#dfe5ee', '#4a5566');
const podium = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 1.6), new THREE.MeshStandardMaterial({ map: canvasTexture(128, 128, (c, w, h) => { c.fillStyle = '#e9e2cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8892a'; c.font = '900 90px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1', w / 2, h / 2 + 4); }), roughness: .6 }));
podium.castShadow = podium.receiveShadow = true; podium.position.set(0, .5, 0); scene.add(podium);
podium.visible = trophyGold.visible = trophySilver.visible = false;

function drawAward(g, t, p) {
  t = Math.max(0, t);
  const big = p.kind === 'big';
  setEnv('match', true); hideAll(); spare.forEach(b => (b.visible = false));
  bench.visible = basket.visible = false; ball.visible = false;
  stand_.visible = wall_.visible = true;
  podium.visible = true; trophyGold.visible = big; trophySilver.visible = !big;
  const tr = big ? trophyGold : trophySilver, trS = big ? 1.5 : 1.15;
  const jump = (i, amp = .3) => Math.abs(Math.sin(t * 6.5 + i * 1.3)) * amp;
  // キャプテンが表彰台でトロフィーを掲げる
  const cap = players[0], hoist = ease(t / .8);
  place(cap, 0, 0, 0); applyPose(cap, Object.assign(stand(0, t), { ar1: lerp(.2, 2.7, hoist), ar2: lerp(.2, 2.7, hoist), el1: .25, el2: .25, lift: 1 + (t > .8 ? jump(0, .12) : 0) }));
  tr.scale.setScalar(trS); tr.position.set(0, lerp(1.9, 3.15, hoist) + (t > .8 ? Math.sin(t * 3) * .06 : 0) + jump(0, .1) * (t > .8 ? 1 : 0), .05); tr.rotation.y = t * 1.1;
  // まわりの仲間
  const spots = [[-2.2, .8], [-3.6, 1.6], [2.2, .8], [3.6, 1.6]];
  spots.forEach(([x, z], i) => {
    const pl = players[i + 1], arrive = ease((t - .15 * i) / .7);
    place(pl, lerp(x * 2.2, x, arrive), lerp(z + 4, z, arrive), lerp(x < 0 ? .6 : -.6, 0, arrive) * (x < 0 ? 1 : 1));
    applyPose(pl, arrive < 1 ? runPose(t * 13 + i, .8) : Object.assign(stand(i, t), { ar1: 2.6, ar2: 2.6, el1: .2, el2: .2, lift: jump(i) }));
  });
  // カメラ: 低めからゆっくり回り込みながら寄る
  const push = ease(t / 2.2), sw = Math.sin(t * .6) * (big ? 1.4 : .8);
  camera.position.set(sw, lerp(1.3, 2.0, push), lerp(11, 9.4, push));
  camera.lookAt(0, lerp(2.0, 2.5, push), 0);
  sun.color.set('#ffe0a0'); sun.intensity = 2.4; sun.position.set(4 + sw, 6, 8); sun.target.position.set(0, 1, 0);
  renderer.render(scene, camera);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(renderer.domElement, 0, 0, g.canvas.width, g.canvas.height);
  g.restore();
  // 光の筋・花火・紙吹雪
  g.save(); g.translate(W / 2, 78); g.rotate(t * .5); g.globalCompositeOperation = 'lighter';
  g.fillStyle = big ? 'rgba(255,210,80,.13)' : 'rgba(210,225,255,.09)';
  for (let i = 0; i < 12; i++) { g.rotate(PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(330, -24); g.lineTo(330, 24); g.fill(); }
  g.restore();
  const bursts = big ? 3 : 1;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < bursts; k++) {
    const u = (t * .7 + k / bursts) % 1, cx = [70, 290, 180][k], cy = [60, 66, 34][k], col = ['#ffd84d', '#ff6ad5', '#3ad6ff'][k];
    g.fillStyle = col;
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; g.globalAlpha = 1 - u; g.beginPath(); g.arc(cx + Math.cos(a) * u * 56, cy + Math.sin(a) * u * 56 + u * u * 14, 3 * (1 - u) + .5, 0, 7); g.fill(); }
  }
  g.restore();
  confetti2d(g, t, big ? 90 : 35);
  const vg = g.createRadialGradient(W / 2, H * .55, H * .4, W / 2, H * .55, W * .65);
  vg.addColorStop(0, 'rgba(10,6,30,0)'); vg.addColorStop(1, 'rgba(10,6,30,.4)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const s = big ? 34 : 28, pop = 1 + Math.max(0, .35 - t) * 1.5;
  text(g, big ? '全国優勝！！' : '東京都優勝！', W / 2, 190, s * pop, '#ffd84d');
  g.textBaseline = 'alphabetic';
}

/* ================= 小イベント（3D） ================= */
KITS.white = { shirt: '#f4f4f4', shorts: '#3a3a52', socks: '#f4f4f4', shoe: '#1b1b1f', trim: '#2a2a40' };
const whites = [0, 1, 2].map(i => makePlayer(LOOKS[(i + 3) % 6], KITS.white));
// 結果の表示（場面は切り替えず、山場のあとにその場で成功・失敗の様子が続く）
const EVENT_R = 8.0;   // 結果が出る瞬間（秒）。app.js の EVENT_RESULT_MS と合わせる
function eventBanner(g, t, p) {
  if (t < EVENT_R) return;
  const k = t - EVENT_R;
  if (p.win) {
    g.save(); g.translate(W / 2, H / 2); g.rotate(t * .8); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,216,77,.10)';
    for (let i = 0; i < 12; i++) { g.rotate(PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(320, -30); g.lineTo(320, 30); g.fill(); }
    g.restore();
    if (k < .12) { g.fillStyle = `rgba(255,255,255,${(1 - k / .12) * .7})`; g.fillRect(0, 0, W, H); }
    confetti2d(g, t, 45);
    text(g, '成功！', W / 2, 44, 34 + Math.max(0, .3 - k) * 40, '#ffd84d'); text(g, '都大会予選へ！', W / 2, 188, 20, '#fff');
  } else {
    g.fillStyle = `rgba(0,5,20,${Math.min(.35, k * .8)})`; g.fillRect(0, 0, W, H);
    text(g, 'まだまだ…', W / 2, 44, 28, '#b9c4e8');
  }
}
// 走り込みのゴールテープ
const tapePoles = [-2.9, 2.9].map(z => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.5, 8), std('#f4f4f8')); m.position.set(22, .75, z); m.castShadow = true; scene.add(m); m.visible = false; return m; });
const tape = new THREE.Mesh(new THREE.BoxGeometry(.03, .1, 5.8), new THREE.MeshBasicMaterial({ color: '#ffe14d' })); tape.position.set(22, 1.2, 0); tape.visible = false; scene.add(tape);

// どの小イベントも「始まり → 駆け引き → 山場 → 結果」。結果は p.win で決まっていて、山場の最後までどちらか分からないように見せる。
function drawEvent(g, t, p) {
  t = Math.max(0, t);
  const id = p.id, win = !!p.win, R = EVENT_R, after = t - R;
  if (id === 2 || id === 3) {   // 紅白戦・練習試合: じっくりパスを回し、1対1の間をためて、最後のシュート
    const KS = 6.9;   // シュート動作が始まる時刻
    const tau = t < 3.0 ? t / 3.0 : t < KS ? 1.0 + (t - 3.0) / (KS - 3.0) * .04 : t < R ? 1.04 + (t - KS) / (R - KS) * .86 : 1.9 + after;
    const ten = t < 2.0 ? 0 : t < KS ? clamp((t - 2.0) / 2.2) : after < 0 ? 1 - clamp((t - KS) / (R - KS)) * .35 : .65 * (1 - clamp(after / .8));
    drawMatch(g, tau, { kind: 'attack', night: false, quiet: true, scoreIt: win, alt: false, foes: id === 2 ? whites : away, hold: true, tension: ten, rt: t });
    eventBanner(g, t, p); return;
  }
  const night = id === 1 || id === 4;
  setEnv('practice', night); hideAll(); spare.forEach(b => (b.visible = false));
  bench.visible = basket.visible = false; podium.visible = false; ball.visible = false;
  sun.position.set(9, 7, 7); sun.target.position.set(0, 0, 0);
  if (id === 4) { sun.intensity = 1.4; sun.color.set('#ffd9a0'); hemi.intensity = .5; }
  let focus = [0, 1, 0], camp = [0, 2, 9];
  if (id === 0) {   // 走り込み: 先頭が入れ替わる接戦 → ゴールテープをわずかに差し切る／差される
    const fin = -6 + 5.4 * R, lanes = [-2.6, -1.3, 0, 1.3, 2.6], MAIN = 2, RIVAL = 3, D = .5;
    const T = [fin - 3.4, fin - 2.4, win ? fin : fin - .7, win ? fin - .7 : fin, fin - 2.0];
    const xs = lanes.map((z, i) => {
      const v = (T[i] + 6) / R, tau = Math.min(Math.max(after, 0), D);
      const wob = Math.sin(t * 1.5 + i * 1.7) * 1.3 * (1 - ease((t - R * .62) / (R * .34))) * (t < R ? 1 : 0);
      return -6 + v * Math.min(t, R) + (t > R ? v * (tau - tau * tau / (2 * D)) : 0) + wob;
    });
    lanes.forEach((z, i) => {
      const x = xs[i], pl = players[i], running = t < R + .5, f = running ? 1 - clamp(after / .5) : 0;
      let pose = runPose(t * (12 + (T[i] + 6) / R), 1.1 * Math.max(.2, f));
      if (!running) pose = i === MAIN ? (win ? Object.assign(stand(i, t), { ar1: 2.8, ar2: 2.8, el1: .15, el2: .15, lift: Math.abs(Math.sin((after - .5) * 7)) * .25 })
        : Object.assign(stand(i, t), { lean: .75, crouch: 9, ar1: .05, ar2: .05, el1: .1, el2: .1 })) : Object.assign(stand(i, t), { lean: .15, ar1: .1, ar2: .1 });
      place(pl, x, z, FACE_X); applyPose(pl, pose);
      if (running && t > .1) { const d = dust[i * 2], a = (t * 5 + i * .3) % 1; d.visible = true; d.position.set(x - .5 - a * .8, .15 + a * .4, z); d.scale.setScalar(.5 + a * 1.2); d.material.opacity = (1 - a) * .7 * f; }
    });
    tape.position.x = fin; tapePoles.forEach(m => (m.position.x = fin));
    const showTape = t < R - .05; tape.visible = showTape; tapePoles.forEach(m => (m.visible = true));
    const xm = (xs[MAIN] + xs[RIVAL]) / 2, near = ease((t - R * .55) / (R * .4));
    camp = [xm + lerp(-2.2, 1.0, near), lerp(2.0, 1.5, near), lerp(10.5, 6.8, near)]; focus = [xm + lerp(1.2, 1.9, near), 1, .6];
  } else if (id === 1) {   // 居残り練習: 外す → ポストに嫌われる → 大きく外す → 深呼吸 → 最後の1本
    const sh = players[0], KT = [.5, 2.2, 3.9, 6.9], FL = .5, LAST = 3;
    place(sh, 3, 0, FACE_X);
    const tc = KT.map(k => k + .27);
    let pose = Object.assign(stand(0, t), { crouch: 2, ar1: .3, ar2: -.3 });
    KT.forEach((k, i) => {
      const kk = (t - k) / .45;
      if (kk >= 0 && kk < 1) pose = kickPose(kk);
      else if (kk >= 1 && i < LAST && t < k + 1.3) pose = Object.assign(stand(0, t), { ar1: 2.5, ar2: 2.5, el1: 2.3, el2: 2.3, lean: i === 0 ? -.1 : .2, crouch: i === 1 ? 3 : 0 });   // 頭を抱える
    });
    if (t > 5.4 && t < KT[LAST]) pose = Object.assign(stand(0, t), { crouch: 3 + Math.sin(t * 2.2) * 2, lean: .1 + Math.sin(t * 2.2) * .05, ar1: .2, ar2: -.2 });   // 深呼吸
    if (after > 0) pose = win ? Object.assign(stand(0, t), { ar1: 2.8, ar2: 2.8, el1: .15, el2: .15, lift: Math.abs(Math.sin(after * 7)) * .25 })
      : Object.assign(stand(0, t), { ar1: 2.5, ar2: 2.5, el1: 2.3, el2: 2.3, lean: -.1 });
    applyPose(sh, pose);
    goal.visible = true; goal.position.x = 8.4; ball.visible = true;
    const tg = [[8.2, .9, 4.2], [8.4, 1.3, 2.2], [8.4, 3.4, 1.0], win ? [8.9, 1.5, 1.4] : [8.4, 2.3, .8]];
    let bp = [3.9, .11, .1], used = -1;
    tc.forEach((c, i) => { if (t >= c) used = i; });
    if (used >= 0) {
      const d0 = t - tc[used], u = clamp(d0 / FL), tgt = tg[used], from = [3.9, .11, .1];
      if (u < 1) bp = [lerp(from[0], tgt[0], u), lerp(from[1], tgt[1], u) + Math.sin(u * PI) * .6, lerp(from[2], tgt[2], u)];
      else {
        const d = d0 - FL;
        if (used === 0) bp = [tgt[0] + d * 3, Math.max(.11, tgt[1] - d * 1.2), tgt[2] + d * 2];
        else if (used === 1) bp = [tgt[0] - d * 3.2, Math.max(.11, tgt[1] + d * 1.6 - 5 * d * d), tgt[2] - d * 1.2];
        else if (used === 2) bp = [tgt[0] + d * 4, tgt[1] + d * 2 - 4 * d * d, tgt[2] + d];
        else if (win) bp = [tgt[0] + clamp(d / .6) * .4, Math.max(.11, tgt[1] - clamp(d / .6) * 1.4), tgt[2]];
        else bp = [tgt[0] - d * 3, Math.max(.11, tgt[1] + d * 2 - 5 * d * d), tgt[2] + d * .8];
      }
      if (used < LAST && t > KT[used] + 1.3) bp = [3.9, .11, .1];   // 拾いなおしてスポットへ
    }
    ball.position.set(bp[0], Math.max(.11, bp[1]), bp[2]); ball.rotation.z = -t * 18;
    const net = goal.getObjectByName('net'), tn = t - tc[LAST] - FL;
    net.position.x = 1.2 + (win && tn > 0 ? Math.sin(tn * 38) * .2 * Math.max(0, 1 - tn / 1.1) : 0);
    const push = ease((t - 5.0) / 1.8);
    camp = [4.8 + push * .4 + clamp(after / 1.4) * .4, lerp(1.9, 1.6, push), lerp(9.2, 6.6, push)]; focus = [lerp(5.3, 5.8, push), 1, 0];
  } else {   // 監督の呼び出し: 沈黙 → 背を向けて窓を見る → ゆっくり振り返る → 歩み寄る → 告げる（動きは5秒基準を8秒に引き伸ばす）
    const T5 = EVENT_R, tOrig = t, R = 5;
    t = tOrig < T5 ? tOrig * 5 / T5 : 5 + (tOrig - T5);
    const after = t - R;
    const me = players[0], ph = t * 5;
    const turn = ease((t - 1.4) / .9) - ease((t - 3.3) / .9);                // 0=向き合う 1=背を向ける
    const yaw = lerp(FACE_NX, -PI, turn);
    const cx = 1.2 - ease((t - 4.0) / 1.0) * .7;
    place(me, -1.2, 0, FACE_X); place(coachP, cx, 0, yaw);
    const sway = Math.sin(t * 2.4);
    let mp = Object.assign(stand(0, t), { lean: .14 + sway * .03, crouch: 2 + sway, ar1: .05 + Math.sin(t * 3.1) * .08, ar2: .05, el1: .3, el2: .2, headTurn: t > 1.5 && t < 3.8 ? Math.sin((t - 1.5) * 1.6) * .5 : 0 });
    let cp = t < 1.4 ? Object.assign(stand(0, t), { ar1: .6 + Math.sin(ph) * .2, el1: .8, ar2: .1, el2: .4, lean: .04 })
      : Object.assign(stand(0, t), { ar1: .3, ar2: .3, el1: 1.4, el2: 1.4, lean: .02 });   // 腕組み
    if (t > 4.0 && t < R) cp = Object.assign(stand(0, t), { ar1: .3 + ease((t - 4.0) / 1.0) * .5, el1: 1.2 - ease((t - 4.0) / 1.0) * .8, ar2: .3, el2: 1.4 });
    coachP.userData.head.rotation.y = 0;
    if (after > 0) {
      if (win) {
        cp = Object.assign(stand(0, t), { ar1: 1.45, el1: 0, ar2: .1, el2: .4, lean: .06 + Math.sin(after * 8) * .05 });
        if (after > .35) mp = Object.assign(stand(0, t), { ar1: 2.8, ar2: 2.8, el1: .15, el2: .15, lift: Math.abs(Math.sin((after - .35) * 7)) * .3 });
        else mp = Object.assign(mp, { lean: -.15, ar1: .5 });
      } else {
        cp = Object.assign(stand(0, t), { ar1: .4, ar2: .4, el1: 1.5, el2: 1.5 });
        coachP.userData.head.rotation.y = Math.sin(after * 9) * .6 * clamp(1 - after / 1.2);
        mp = Object.assign(stand(0, t), { lean: .5, crouch: 7, ar1: .05, ar2: .05 });
      }
    }
    applyPose(me, mp); applyPose(coachP, cp);
    const push = ease((t - 3.2) / 1.8);
    camp = [lerp(0, .3, push), lerp(1.75, 1.65, push), lerp(5.4, 3.8, push)]; focus = [lerp(0, .1, push), lerp(1.25, 1.35, push), 0];
    t = tOrig;
  }
  camera.position.set(camp[0], camp[1] + Math.sin(t * 13) * .008 * clamp((t - 3) / 1.5) * (t < R ? 1 : 0), camp[2]); camera.lookAt(focus[0], focus[1], focus[2]);
  renderer.render(scene, camera);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(renderer.domElement, 0, 0, g.canvas.width, g.canvas.height);
  g.restore();
  const tens = t < R ? clamp((t - 2.5) / 2.5) * .3 : 0;   // 山場に向けて周りを暗くして緊張感を出す
  const vg = g.createRadialGradient(W / 2, H * .55, H * .3, W / 2, H * .55, W * .6);
  vg.addColorStop(0, 'rgba(10,6,30,0)'); vg.addColorStop(1, `rgba(10,6,30,${.42 + tens})`);
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  if (id === 4 && t < R) text(g, ['…', '……', '………'][Math.floor(t * 1.2) % 3], W / 2, 52, 24, '#fff');
  eventBanner(g, t, p);
  g.textBaseline = 'alphabetic';
}

window.Practice3D = { draw, DRILLS: NAMES.length, drawMatch, drawGoal, drawPK, drawCutin, drawAward, drawEvent };
